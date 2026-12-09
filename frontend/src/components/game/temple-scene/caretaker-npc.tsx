/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/caretaker-npc.tsx
 * @description Old caretaker ("cụ từ") NPC standing just inside the gate — the shared chibi
 *              character as an elder in a dark áo dài, khăn đóng and cane, breathing gently and
 *              now and then greeting visitors with a respectful bow (khoanh tay cúi chào).
 *              v2.1.0: answers the player's wave / greet / vái / quỳ lạy (turns to the player,
 *              greets back with a small "Chào cháu!" bubble, then turns back to the gate).
 * @version 2.1.0
 * @updated 2026-12-09
 */
'use client';

import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { AGE_PROPORTIONS, type CharacterConfig, type PlayerAction } from '../character-config';
import { CharacterModel } from '../character-model';
import { EMOTE_DURATION } from '../character/character-actions';
import { NPC_POS } from './layout-data';
import { damp, shortestAngle } from './ambient/ambient-shared';
import {
  createNpcReply,
  planReply,
  replyActive,
  replyHolding,
  replyLine,
  replyPose,
  stepReply,
  usePlayerEmotes,
} from './ambient/npc-replies';
import { SpeechBubble, createSpeechState, say } from './ambient/speech-bubble';

const CARETAKER: CharacterConfig = {
  gender: 'male',
  age: 'elder',
  outfit: 'aodai',
  top: 'ao-dai',
  topColor: '#2c2c34',
  bottom: 'quan-au',
  bottomColor: '#eeeef0',
  hair: 'hoi-dinh',
  hairColor: 'trang',
  headwear: 'khan-dong',
  accessories: ['gay'],
};

/** Seconds between two greetings */
const GREET_EVERY = 9;
/** Resting heading: faces the gate (+Z), slightly turned. */
const REST_HEADING = 0.3;
const TURN_RATE = 4;

export function CaretakerNpc() {
  const group = useRef<THREE.Group>(null);
  const timer = useRef(GREET_EVERY * 0.5);
  const heading = useRef(REST_HEADING);
  const reply = useRef(createNpcReply());
  const speech = useRef(createSpeechState());
  const shown = useRef<PlayerAction>('none');
  const [action, setAction] = useState<PlayerAction>('none');
  const getSpeech = useCallback(() => speech.current, []);

  usePlayerEmotes((ev) => {
    planReply(reply.current, ev, NPC_POS[0], NPC_POS[1], false);
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const r = reply.current;
    stepReply(r, dt);
    if (r.startedNow) {
      const line = replyLine('elder', r.action);
      if (line) say(speech.current, line);
    }
    let next: PlayerAction;
    let want = REST_HEADING;
    if (replyHolding(r)) {
      want = Math.atan2(r.faceX - NPC_POS[0], r.faceZ - NPC_POS[1]);
      next = replyPose(r);
    } else {
      // the periodic greeting waits while a reply is pending
      if (!replyActive(r)) timer.current = (timer.current + dt) % GREET_EVERY;
      next = timer.current < EMOTE_DURATION ? 'greet' : 'none';
    }
    heading.current += shortestAngle(heading.current, want) * damp(TURN_RATE, dt);
    if (group.current) group.current.rotation.y = heading.current;
    if (next !== shown.current) {
      shown.current = next;
      setAction(next);
    }
  });
  return (
    <group ref={group} position={[NPC_POS[0], 0, NPC_POS[1]]} rotation={[0, REST_HEADING, 0]}>
      <CharacterModel config={CARETAKER} moving={false} action={action} />
      <SpeechBubble get={getSpeech} height={AGE_PROPORTIONS.elder.height + 0.22} />
    </group>
  );
}
