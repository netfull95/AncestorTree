/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/villagers.tsx
 * @description Ambient villagers (elder in áo dài + khăn đóng + kính + gậy, woman in áo bà ba +
 *              nón lá, child in áo phông + quần jean) walking slow waypoint loops, pausing to look
 *              around, sitting on a bench or greeting the caretaker. Movement is imperative in
 *              useFrame; React state only changes on walk/pose transitions.
 *              v1.2.0: answer the player's emotes (stop, turn to the player, wave / greet back
 *              with a tiny bubble, then resume the loop) — see npc-replies.ts.
 * @version 1.2.0
 * @updated 2026-12-09
 */
'use client';

import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { AGE_PROPORTIONS, type CharacterConfig, type PlayerAction } from '../../character-config';
import { CharacterModel } from '../../character-model';
import { VILLAGERS, type VillagerDef } from './ambient-paths';
import { damp, randRange, shortestAngle } from './ambient-shared';
import {
  createNpcReply,
  planReply,
  replyHolding,
  replyLine,
  replyPose,
  stepReply,
  usePlayerEmotes,
  type NpcReply,
  type ReplyVoice,
} from './npc-replies';
import { SpeechBubble, createSpeechState, say, type SpeechState } from './speech-bubble';

const TURN_RATE = 5;

/** Vietnamese wardrobe per villager (layered over the base config in ambient-paths). */
const VILLAGER_LOOKS: Record<string, Partial<CharacterConfig>> = {
  elder: {
    top: 'ao-dai',
    topColor: '#6e4a34',
    bottom: 'quan-au',
    bottomColor: '#eeeef0',
    hair: 'hoi-dinh',
    hairColor: 'trang',
    headwear: 'khan-dong',
    accessories: ['kinh', 'gay'],
  },
  woman: {
    top: 'ao-ba-ba',
    topColor: '#a6d4a0',
    bottom: 'quan-lua',
    bottomColor: '#2a2a34',
    hair: 'buoi',
    hairColor: 'den',
    headwear: 'non-la',
    accessories: ['tui'],
  },
  child: {
    top: 'ao-phong',
    topColor: '#ecbe3c',
    bottom: 'quan-jean',
    bottomColor: '#465a82',
    hair: 'ngan',
    hairColor: 'den',
    headwear: 'none',
    accessories: [],
  },
};

/** Stable per-villager configs (created once, so the model is built once). */
const VILLAGER_CONFIGS = new Map<string, CharacterConfig>(
  VILLAGERS.map((def) => [def.id, { ...def.config, ...VILLAGER_LOOKS[def.id] }]),
);

/** Reply voice ("Chào cháu!" / "Chào bạn!" / "Chào ạ!") from the villager's age. */
function voiceOf(def: VillagerDef): ReplyVoice {
  return def.config.age === 'elder' ? 'elder' : def.config.age === 'child' ? 'child' : 'adult';
}

interface WalkerState {
  idx: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** Remaining pause time (s); 0 while walking */
  pause: number;
  /** Remaining time of the current action (s) */
  actionLeft: number;
  /** Feet height at the start of the current segment */
  fromY: number;
  segLen: number;
  reply: NpcReply;
  speech: SpeechState;
}

function createWalker(def: VillagerDef, startIdx: number): WalkerState {
  const p = def.path[startIdx];
  const next = def.path[(startIdx + 1) % def.path.length];
  return {
    idx: (startIdx + 1) % def.path.length,
    x: p.x,
    y: p.y ?? 0,
    z: p.z,
    heading: Math.atan2(next.x - p.x, next.z - p.z),
    pause: randRange(0.5, 2),
    actionLeft: 0,
    fromY: p.y ?? 0,
    segLen: Math.hypot(next.x - p.x, next.z - p.z),
    reply: createNpcReply(),
    speech: createSpeechState(),
  };
}

function Villager({ def, startIdx }: { def: VillagerDef; startIdx: number }) {
  const group = useRef<THREE.Group>(null);
  const state = useRef<WalkerState | null>(null);
  const shown = useRef<{ moving: boolean; action: PlayerAction }>({ moving: false, action: 'none' });
  const [moving, setMoving] = useState(false);
  const [action, setAction] = useState<PlayerAction>('none');
  const getSpeech = useCallback(() => state.current?.speech, []);
  const voice = voiceOf(def);

  usePlayerEmotes((ev) => {
    const s = state.current;
    if (!s) return;
    // sitting on a bench = busy (standing up for a wave would look odd)
    const here = def.path[(s.idx - 1 + def.path.length) % def.path.length];
    const sitting = s.pause > 0 && s.actionLeft > 0 && here.action === 'sit';
    planReply(s.reply, ev, s.x, s.z, sitting);
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (!state.current) state.current = createWalker(def, startIdx);
    const s = state.current;
    const path = def.path;
    let isMoving = false;
    let act: PlayerAction = 'none';
    let wantHeading = s.heading;

    // answering the player's emote: stop, turn to the player, reply, then resume the loop
    stepReply(s.reply, dt);
    if (s.reply.startedNow) {
      const line = replyLine(voice, s.reply.action);
      if (line) say(s.speech, line);
    }
    if (replyHolding(s.reply)) {
      wantHeading = Math.atan2(s.reply.faceX - s.x, s.reply.faceZ - s.z);
      act = replyPose(s.reply);
    } else if (s.pause > 0) {
      s.pause -= dt;
      s.actionLeft -= dt;
      const here = path[(s.idx - 1 + path.length) % path.length];
      if (here.face !== undefined) wantHeading = here.face;
      if (s.actionLeft > 0 && here.action) act = here.action;
      if (s.pause <= 0) {
        s.pause = 0;
        s.fromY = s.y;
        const t = path[s.idx];
        s.segLen = Math.max(0.01, Math.hypot(t.x - s.x, t.z - s.z));
      }
    } else {
      const t = path[s.idx];
      const dx = t.x - s.x;
      const dz = t.z - s.z;
      const dist = Math.hypot(dx, dz);
      const step = def.walkSpeed * dt;
      if (dist <= step) {
        s.x = t.x;
        s.z = t.z;
        s.y = t.y ?? 0;
        s.idx = (s.idx + 1) % path.length;
        if (t.pause) {
          s.pause = t.pause * randRange(0.75, 1.3);
          s.actionLeft = t.action ? Math.min(t.actionTime ?? s.pause, s.pause) : 0;
        } else if (Math.random() < 0.12) {
          s.pause = randRange(1.2, 3); // short look-around stop
        }
        if (!s.pause) {
          const n = path[s.idx];
          s.fromY = s.y;
          s.segLen = Math.max(0.01, Math.hypot(n.x - s.x, n.z - s.z));
        }
      } else {
        s.x += (dx / dist) * step;
        s.z += (dz / dist) * step;
        const k = 1 - dist / s.segLen;
        s.y = s.fromY + ((t.y ?? 0) - s.fromY) * Math.min(1, Math.max(0, k));
        wantHeading = Math.atan2(dx, dz);
        isMoving = true;
      }
    }
    s.heading += shortestAngle(s.heading, wantHeading) * damp(TURN_RATE, dt);

    if (group.current) {
      group.current.position.set(s.x, s.y, s.z);
      group.current.rotation.y = s.heading;
    }
    const sh = shown.current;
    if (sh.moving !== isMoving) {
      sh.moving = isMoving;
      setMoving(isMoving);
    }
    if (sh.action !== act) {
      sh.action = act;
      setAction(act);
    }
  });

  return (
    <group ref={group}>
      <CharacterModel config={VILLAGER_CONFIGS.get(def.id) ?? def.config} moving={moving} speed={def.animSpeed} action={action} />
      <SpeechBubble get={getSpeech} height={AGE_PROPORTIONS[def.config.age].height + 0.22} />
    </group>
  );
}

export function Villagers() {
  return (
    <>
      {VILLAGERS.map((def, i) => (
        <Villager key={def.id} def={def} startIdx={(i * 3) % def.path.length} />
      ))}
    </>
  );
}
