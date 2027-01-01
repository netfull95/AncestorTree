/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/ritual-rules.ts
 * @description Which player actions are allowed where. Inside the worship hall (gian thờ) the
 *              player keeps a respectful manner: no jumping, waving or sitting — thắp hương, vái
 *              and quỳ lạy are offered instead. Outside the existing actions stay, plus vái (e.g. at
 *              the gate / furnace); quỳ lạy only inside. Also names the current step of a ritual and
 *              picks the place to perform it. Pure functions (unit-testable).
 * @version 1.1.0
 * @updated 2027-01-01
 */

import type { PlayerAction } from '../../character-config';
import {
  INCENSE_BOWS_START,
  INCENSE_BOW_PERIOD,
  INCENSE_LIT_AT,
  INCENSE_PLANTED_AT,
  QUY_LAY_BOWS_START,
  QUY_LAY_BOW_PERIOD,
  VAI_BOWS_START,
  VAI_BOW_PERIOD,
  type RitualAction,
} from '../../character/character-actions';
import { segmentClear } from '../ambient/ambient-shared';
import { ALTARS, TEMPLE_INNER, WORSHIP_SPOTS, primaryWorshipSpot, type AltarId, type WorshipSpot } from '../layout-data';

export type ActionId = Exclude<PlayerAction, 'none'>;

const INSIDE: ReadonlySet<ActionId> = new Set<ActionId>(['incense', 'vai', 'quy-lay']);
const OUTSIDE: ReadonlySet<ActionId> = new Set<ActionId>(['jump', 'wave', 'greet', 'sit', 'vai']);

export function isActionAllowed(action: ActionId, inTemple: boolean): boolean {
  return (inTemple ? INSIDE : OUTSIDE).has(action);
}

/** Short Vietnamese hint for a refused action (null = no hint needed). */
export function refusedActionHint(action: ActionId, inTemple: boolean): string | null {
  if (inTemple) return 'Trong gian thờ xin giữ trang nghiêm — hãy thắp hương, vái hoặc quỳ lạy.';
  if (action === 'incense') return 'Hãy vào gian thờ để thắp hương.';
  if (action === 'quy-lay') return 'Hãy vào gian thờ để quỳ lạy.';
  return null;
}

const VAI_STEPS = ['Vái 1/3', 'Vái 2/3', 'Vái 3/3'];
const LAY_STEPS = ['Lạy 1/3', 'Lạy 2/3', 'Lạy 3/3'];

/** Name of the ritual step at `t` seconds, following the pose timeline (ritualPoseAt). */
export function ritualStepAt(action: RitualAction, t: number): string {
  if (action === 'vai') {
    return VAI_STEPS[Math.floor((t - VAI_BOWS_START) / VAI_BOW_PERIOD)] ?? (t < VAI_BOWS_START ? 'Chắp tay' : 'Hạ tay');
  }
  if (action === 'quy-lay') {
    return LAY_STEPS[Math.floor((t - QUY_LAY_BOWS_START) / QUY_LAY_BOW_PERIOD)] ?? (t < QUY_LAY_BOWS_START ? 'Quỳ xuống' : 'Đứng dậy');
  }
  const bow = VAI_STEPS[Math.floor((t - INCENSE_BOWS_START) / INCENSE_BOW_PERIOD)];
  if (bow) return bow;
  if (t < INCENSE_BOWS_START) return t < INCENSE_LIT_AT ? 'Châm hương' : 'Nâng hương';
  return t < INCENSE_PLANTED_AT ? 'Dâng hương' : 'Hạ tay';
}

export interface RitualPlace {
  x: number;
  z: number;
  /** Heading facing the altar */
  rotY: number;
  /** Walk here first: a column stands in the direct way */
  via?: { x: number; z: number };
}

/** vái / quỳ lạy: how far the player walks to a worship spot; farther away it bows from where it stands. */
const BOW_REACH = 2;
/** Someone this close to a spot occupies it (m). */
const SPOT_TAKEN = 0.6;
/** Slightly under the player radius: standing right against a wall is not "blocked". */
const WALK_RADIUS = 0.29;

export function nearestAltar(x: number, z: number): AltarId {
  let best: AltarId = 'center';
  let bestD = Infinity;
  for (const id of Object.keys(ALTARS) as AltarId[]) {
    const s = primaryWorshipSpot(id);
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

/** Shortest way around a column: one intermediate point with a clear walk on both sides, or null. */
function detour(x: number, z: number, to: { x: number; z: number }): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null;
  let bestD = Infinity;
  for (let vx = TEMPLE_INNER.minX + 0.5; vx < TEMPLE_INNER.maxX; vx += 0.75) {
    for (let vz = TEMPLE_INNER.minZ + 0.5; vz < TEMPLE_INNER.maxZ; vz += 0.75) {
      const d = Math.hypot(vx - x, vz - z) + Math.hypot(to.x - vx, to.z - vz);
      if (d >= bestD || !segmentClear(x, z, vx, vz, WALK_RADIUS) || !segmentClear(vx, vz, to.x, to.z, WALK_RADIUS)) continue;
      bestD = d;
      best = { x: vx, z: vz };
    }
  }
  return best;
}

/**
 * Where a ritual started at (x, z) inside the hall is performed: the mat of the nearest altar, a spot
 * in the second row when someone (`others`) is already there, otherwise on the spot, facing the altar.
 * Incense has to reach the bát hương, so it is worth a walk from anywhere, around a column if needed.
 */
export function ritualPlace(action: RitualAction, x: number, z: number, others: readonly { x: number; z: number }[]): RitualPlace {
  const altar = ALTARS[nearestAltar(x, z)];
  const distance = (s: WorshipSpot) => Math.hypot(s.x - x, s.z - z);
  const reach = action === 'incense' ? Infinity : BOW_REACH;
  const free = WORSHIP_SPOTS
    .filter((s) => s.altar === altar.id && distance(s) <= reach && !others.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < SPOT_TAKEN))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || distance(a) - distance(b));
  const direct = free.find((s) => segmentClear(x, z, s.x, s.z, WALK_RADIUS));
  if (direct) return direct;
  const via = action === 'incense' && free.length > 0 ? detour(x, z, free[0]) : null;
  if (via) return { ...free[0], via };
  return { x, z, rotY: Math.atan2(altar.frontX - 1 - x, altar.z - z) };
}
