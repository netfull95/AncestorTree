/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/npc-replies.ts
 * @description NPCs answering the local player's emotes ('player-emote' on the game event bus):
 *              an NPC within REPLY_RANGE, inside the player's ~70° view cone and not busy (mid
 *              ritual, sitting) waits 0.2–0.6 s, turns to the player and replies — wave → wave,
 *              greet → greet, vái → vái inside the hall / greet outside, quỳ lạy → greet (a
 *              respectful nod). Inside the hall a wave is answered with greet (no waving there).
 *              Pure mutable state helpers + a subscription hook; no per-frame React state.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useRef } from 'react';
import type { PlayerAction } from '../../character-config';
import { EMOTE_DURATION, VAI_DURATION } from '../../character/character-actions';
import { onGameEvent, type GameEventMap } from '../game-events';
import { isInsideTemple } from '../layout-data';

export type PlayerEmote = GameEventMap['player-emote'];
export type ReplyAction = Extract<PlayerAction, 'wave' | 'greet' | 'vai'>;

/** Max distance (m) between the player and an NPC that answers. */
export const REPLY_RANGE = 3.5;
/** Half angle of the player's view cone (rad) — ~70° cone. */
const HALF_CONE = (35 * Math.PI) / 180;
/** Seconds spent turning to the player before the reply pose starts. */
const TURN_TIME = 0.3;

export interface NpcReply {
  stage: 'idle' | 'delay' | 'turn' | 'act';
  /** seconds left in the current stage */
  t: number;
  action: ReplyAction;
  /** where to look (the player's position at the emote) */
  faceX: number;
  faceZ: number;
  /** true on the frame the reply pose starts (show a bubble then) */
  startedNow: boolean;
}

export function createNpcReply(): NpcReply {
  return { stage: 'idle', t: 0, action: 'greet', faceX: 0, faceZ: 0, startedNow: false };
}

export function replyActive(r: NpcReply): boolean {
  return r.stage !== 'idle';
}

/** true while the NPC should stop and look at the player (turn + reply pose). */
export function replyHolding(r: NpcReply): boolean {
  return r.stage === 'turn' || r.stage === 'act';
}

/** Pose to show for the reply this frame ('none' while waiting / turning). */
export function replyPose(r: NpcReply): PlayerAction {
  return r.stage === 'act' ? r.action : 'none';
}

/** Does an NPC at (x, z) see / get addressed by this emote? */
export function addressedBy(ev: PlayerEmote, x: number, z: number): boolean {
  const dx = x - ev.x;
  const dz = z - ev.z;
  const d = Math.hypot(dx, dz);
  if (d > REPLY_RANGE || d < 0.05) return false;
  const fx = Math.sin(ev.rotY);
  const fz = Math.cos(ev.rotY);
  const cos = (fx * dx + fz * dz) / d;
  return cos >= Math.cos(HALF_CONE);
}

/** Reply to an emote for an NPC at (x, z) (inside the hall or not). */
export function replyActionFor(emote: PlayerEmote['action'], npcInHall: boolean): ReplyAction {
  switch (emote) {
    case 'wave':
      return npcInHall ? 'greet' : 'wave';
    case 'vai':
      return npcInHall ? 'vai' : 'greet';
    default:
      return 'greet'; // greet → greet, quỳ lạy → a respectful greeting bow
  }
}

/**
 * Start a reply when the NPC at (x, z) is addressed and free. Returns true when a reply was
 * scheduled. `busy` = mid ritual / sitting; replies already in progress are not restarted.
 */
export function planReply(r: NpcReply, ev: PlayerEmote, x: number, z: number, busy: boolean): boolean {
  if (busy || replyActive(r) || !addressedBy(ev, x, z)) return false;
  r.stage = 'delay';
  r.t = 0.2 + Math.random() * 0.4;
  r.action = replyActionFor(ev.action, isInsideTemple(x, z));
  r.faceX = ev.x;
  r.faceZ = ev.z;
  r.startedNow = false;
  return true;
}

/** Advance the reply timeline by dt seconds. */
export function stepReply(r: NpcReply, dt: number): void {
  r.startedNow = false;
  if (r.stage === 'idle') return;
  r.t -= dt;
  if (r.t > 0) return;
  if (r.stage === 'delay') {
    r.stage = 'turn';
    r.t = TURN_TIME;
  } else if (r.stage === 'turn') {
    r.stage = 'act';
    r.t = r.action === 'vai' ? VAI_DURATION : EMOTE_DURATION;
    r.startedNow = true;
  } else {
    r.stage = 'idle';
    r.t = 0;
  }
}

/** Cancel a pending / running reply (e.g. a ritual starts). */
export function cancelReply(r: NpcReply): void {
  r.stage = 'idle';
  r.t = 0;
  r.startedNow = false;
}

/** Subscribe to the local player's emotes for the lifetime of the component. */
export function usePlayerEmotes(handler: (ev: PlayerEmote) => void): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  }, [handler]);
  useEffect(() => onGameEvent('player-emote', (ev) => ref.current(ev)), []);
}

// ─── Greeting lines (subtle bubble for wave / greet replies) ────────────────
export type ReplyVoice = 'elder' | 'adult' | 'child';

const LINES: Record<ReplyVoice, { wave: readonly string[]; greet: readonly string[] }> = {
  elder: { wave: ['Chào cháu!', 'Cháu đến chơi à?'], greet: ['Chào cháu!', 'Ừ, chào cháu.'] },
  adult: { wave: ['Chào bạn!', 'Xin chào!'], greet: ['Chào bạn!', 'Chào anh chị!'] },
  child: { wave: ['Chào ạ!', 'Hi hi!'], greet: ['Cháu chào ạ!', 'Chào ạ!'] },
};

/** Short bubble text for a reply (null for vái — prayers stay silent). */
export function replyLine(voice: ReplyVoice, action: ReplyAction): string | null {
  if (action === 'vai') return null;
  const list = LINES[voice][action];
  return list[Math.floor(Math.random() * list.length)];
}
