/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/player-state.ts
 * @description Mutable snapshot of the local player, written by <Player> every frame and read by
 *              multiplayer sync (kept in a ref — no React re-renders per frame). Includes the
 *              prayer line (index into PRAYER_LINES) of the current vái / quỳ lạy and a ritual
 *              sequence number so remotes can show the same prayer bubble.
 * @version 1.2.0
 * @updated 2026-12-09
 */

import type { PlayerAction } from '../character-config';

export interface LocalPlayerState {
  x: number;
  /**
   * Height (m) of the model origin — feet height while standing / jumping; while sitting
   * it is the bench seat height (the 'sit' pose puts the hips at the model origin).
   */
  y: number;
  z: number;
  /** Heading around Y (radians); model faces +Z at 0 */
  rotY: number;
  moving: boolean;
  speed: number;
  action: PlayerAction;
  /** PRAYER_LINES index shown for the current ritual (null when not in a ritual) */
  prayer: number | null;
  /** increments every time a ritual (vái / quỳ lạy) starts */
  ritualSeq: number;
}

export function createLocalPlayerState(x = 0, z = 0): LocalPlayerState {
  return { x, y: 0, z, rotY: Math.PI, moving: false, speed: 1, action: 'none', prayer: null, ritualSeq: 0 };
}

/**
 * Copy the latest frame values into the shared snapshot (called from <Player>'s frame loop).
 * `action` is optional for backward compatibility; <Player> always passes it.
 */
export function writeLocalPlayerState(
  target: LocalPlayerState,
  next: Omit<LocalPlayerState, 'action' | 'prayer' | 'ritualSeq'> & {
    action?: PlayerAction;
    prayer?: number | null;
    ritualSeq?: number;
  },
): void {
  target.x = next.x;
  target.y = next.y;
  target.z = next.z;
  target.rotY = next.rotY;
  target.moving = next.moving;
  target.speed = next.speed;
  if (next.action !== undefined) target.action = next.action;
  if (next.prayer !== undefined) target.prayer = next.prayer;
  if (next.ritualSeq !== undefined) target.ritualSeq = next.ritualSeq;
}
