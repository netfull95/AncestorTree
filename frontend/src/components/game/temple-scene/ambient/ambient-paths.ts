/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/ambient-paths.ts
 * @description Waypoint loops for the ambient villagers and resting spots for the cat /
 *              landing spots for the pigeons. Hand-placed in open yard areas (checked against
 *              layout-data colliders by segmentClear) so nobody walks through buildings.
 * @version 1.0.0
 * @updated 2026-12-03
 */

import type { CharacterConfig, PlayerAction } from '../../character-config';
import { BENCH_SEAT_HEIGHT } from '../../character/character-actions';
import { BENCH_XS, BENCH_Z, NPC_POS } from '../layout-data';

export interface Waypoint {
  x: number;
  z: number;
  /** Feet height at this point (bench seat when sitting); default 0 */
  y?: number;
  /** Seconds to stay here before walking on */
  pause?: number;
  /** Heading (rad, 0 = +Z) to turn to while pausing */
  face?: number;
  /** Pose / emote while pausing */
  action?: PlayerAction;
  /** Seconds the action lasts (rest of the pause is idle); default = whole pause */
  actionTime?: number;
}

export interface VillagerDef {
  id: string;
  config: CharacterConfig;
  /** Walk speed (m/s) */
  walkSpeed: number;
  /** Walk-cycle multiplier passed to CharacterModel */
  animSpeed: number;
  path: Waypoint[];
}

const SEAT_Z = BENCH_Z + 0.2;
const benchCentre = (i: number) => BENCH_XS[i] + 0.65;
/** Heading that faces from (x, z) towards (tx, tz). */
const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

export const VILLAGERS: VillagerDef[] = [
  {
    // Elderly man in a dark áo dài — slow loop around the east yard, stops to watch the koi.
    id: 'elder',
    config: { gender: 'male', age: 'elder', outfit: 'aodai', topColor: '#28326e', bottomColor: '#ecece8' },
    walkSpeed: 0.45,
    animSpeed: 0.6,
    path: [
      { x: 7.0, z: -8.6, pause: 4, face: Math.PI / 2 },
      { x: 8.3, z: -6.2 },
      // watches the koi from the basin's north-west corner (clear of the visitor's feeding spot)
      { x: 9.3, z: -4.4, pause: 7, face: faceTo(9.3, -4.4, 11, -1.75) },
      { x: 8.0, z: -4.0 },
      { x: 7.6, z: 1.2 },
      { x: 7.0, z: 3.6, pause: 3, face: -Math.PI / 2 },
      { x: 6.6, z: 0.4 },
      { x: 6.6, z: -4.0 },
    ],
  },
  {
    // Woman — front yard loop: rests on a stone bench, then chats with the caretaker.
    id: 'woman',
    config: { gender: 'female', age: 'adult', outfit: 'casual', topColor: '#46965a', bottomColor: '#2a2a34' },
    walkSpeed: 0.75,
    animSpeed: 0.85,
    path: [
      { x: -7.2, z: 9.3 },
      { x: benchCentre(2), z: 9.0 },
      { x: benchCentre(2), z: SEAT_Z, y: BENCH_SEAT_HEIGHT, pause: 10, face: 0, action: 'sit' },
      { x: benchCentre(2), z: 9.0 },
      { x: -1.0, z: 9.4 },
      { x: 4.6, z: 10.0 },
      {
        x: 5.3,
        z: 12.7,
        pause: 8,
        face: faceTo(5.3, 12.7, NPC_POS[0], NPC_POS[1]),
        action: 'greet',
        actionTime: 2,
      },
      { x: 4.4, z: 10.9 },
      { x: 0.4, z: 11.0 },
      { x: -1.6, z: 11.7, pause: 2.5, face: Math.PI },
      { x: -6.6, z: 11.7 },
    ],
  },
  {
    // Child — quicker loop through the south-east yard and around the bonsai near the gate, waves at visitors.
    id: 'child',
    config: { gender: 'male', age: 'child', outfit: 'casual', topColor: '#ecbe3c', bottomColor: '#465a82' },
    walkSpeed: 1.0,
    animSpeed: 1.1,
    path: [
      { x: 6.0, z: 9.4 },
      { x: 5.6, z: 6.7, pause: 2 },
      { x: 7.2, z: 6.7 },
      { x: 7.2, z: 9.4 },
      { x: 10.3, z: 9.6 },
      { x: 10.6, z: 12.2 },
      { x: 8.6, z: 12.6, pause: 3, face: 0, action: 'wave', actionTime: 1.8 },
      { x: 7.6, z: 10.6 },
    ],
  },
];

// ─── Cat resting spots (bench slabs + porch floor) ───────────────────────────
export interface CatSpot {
  /** Resting position (y = surface height) */
  x: number;
  y: number;
  z: number;
  /** Ground point in front of the spot, joined by the walking lane */
  ax: number;
  az: number;
}

/** Walking lane in front of the benches (south side). */
export const CAT_LANE_Z = BENCH_Z + 0.95;

export const CAT_SPOTS: CatSpot[] = [
  ...[1, 3, 6].map((i) => ({ x: benchCentre(i) - 0.25, y: 0.465, z: BENCH_Z + 0.22, ax: benchCentre(i) - 0.25, az: CAT_LANE_Z })),
  // temple porch floor, between the second and third columns (reached via x = 3.75)
  { x: 3.75, y: 0.06, z: 3.0, ax: 3.75, az: CAT_LANE_Z },
];

// ─── Pigeon landing spots ────────────────────────────────────────────────────
export const PIGEON_SPOTS: [number, number][] = [
  [-1.5, 10.4],
  [7.4, -4.6],
  [-6.8, 14.6],
  [6.8, 0.6],
  [0.6, 14.6],
];
