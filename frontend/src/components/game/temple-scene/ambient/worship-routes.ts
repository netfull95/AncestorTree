/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/worship-routes.ts
 * @description Routes and worship-spot bookkeeping for the demo worshippers: walking lanes from
 *              the east yard through a temple doorway to a free WORSHIP_SPOT (primary spots first,
 *              never two NPCs on one spot, never the altar the player is at) and back out, plus
 *              random wander points in the east yard. All lanes run through the door gaps and the
 *              open middle aisle of the hall (clear of altars, columns and walls — see segmentClear).
 * @version 1.1.0
 * @updated 2027-01-01
 */

import { TEMPLE, WORSHIP_SPOTS, primaryWorshipSpot, type AltarId, type WorshipSpot } from '../layout-data';
import { ambientWorld, randRange, segmentClear } from './ambient-shared';

export interface RoutePoint {
  x: number;
  z: number;
}

/** Walking radius used for the clearance checks (m). */
export const WORSHIPPER_RADIUS = 0.25;

/** North–south lane in the east yard, just off the porch (clear of the bonsai pots). */
const YARD_LANE_X = 4.75;
/** Point on the porch in front of a doorway, and just inside the doorway. */
const PORCH_X = 3.0;
const DOOR_IN_X = 0.6;
/** Open north–south aisle in the middle of the hall (between the two column rows). */
const AISLE_X = -3.4;

/** Door used for each altar (the bays line up with the doors). */
const ALTAR_DOOR: Record<AltarId, number> = {
  right: TEMPLE.doorZ[0],
  center: TEMPLE.doorZ[1],
  left: TEMPLE.doorZ[2],
};
/** Lane Z through each door; the south door lane is shifted so it passes the cat's porch nap spot. */
function laneZ(altar: AltarId): number {
  const dz = ALTAR_DOOR[altar];
  return altar === 'left' ? dz + 0.4 : dz;
}

/** Spots the player is standing on / close to (m). */
const PLAYER_SPOT_RADIUS = 0.6;
/** Around the primary spot: covers the second row, where the player would have people in front (m). */
const PLAYER_ALTAR_RADIUS = 1.6;

// ─── Spot reservations (module-level: one canvas per page) ──────────────────
const reserved = new Map<number, string>();

export function spotIndex(spot: WorshipSpot): number {
  return WORSHIP_SPOTS.indexOf(spot);
}

export function isPlayerOnSpot(spot: WorshipSpot): boolean {
  const p = ambientWorld.player;
  return Math.hypot(p.x - spot.x, p.z - spot.z) < PLAYER_SPOT_RADIUS;
}

/** The altar where the player is belongs to them: worshippers go to another one. */
export function isPlayerAtAltar(altar: AltarId): boolean {
  const p = ambientWorld.player, spot = primaryWorshipSpot(altar);
  return Math.hypot(p.x - spot.x, p.z - spot.z) < PLAYER_ALTAR_RADIUS;
}

function spotFree(i: number, owner: string): boolean {
  const who = reserved.get(i);
  return (who === undefined || who === owner) && !isPlayerAtAltar(WORSHIP_SPOTS[i].altar);
}

/** Weighted random altar order (central altar most popular). */
function altarOrder(): AltarId[] {
  const r = Math.random();
  if (r < 0.5) return Math.random() < 0.5 ? ['center', 'left', 'right'] : ['center', 'right', 'left'];
  if (r < 0.75) return ['left', 'center', 'right'];
  return ['right', 'center', 'left'];
}

/**
 * Reserve `count` free spots at one altar for `owner` (primary spot first, then the second row).
 * Altars whose primary spot is free are preferred. Returns the spot indices or null.
 */
export function reserveSpots(owner: string, count: 1 | 2): number[] | null {
  releaseSpots(owner);
  const altars = altarOrder();
  const pick = (needPrimary: boolean): number[] | null => {
    for (const altar of altars) {
      const idx = WORSHIP_SPOTS.map((s, i) => (s.altar === altar ? i : -1)).filter((i) => i >= 0);
      const free = idx.filter((i) => spotFree(i, owner));
      const primary = free.find((i) => WORSHIP_SPOTS[i].primary);
      if (needPrimary && primary === undefined) continue;
      if (free.length < count) continue;
      // primary first, then the second-row spots in random order
      const rest = free.filter((i) => i !== primary).sort(() => Math.random() - 0.5);
      const ordered = primary !== undefined ? [primary, ...rest] : rest;
      return ordered.slice(0, count);
    }
    return null;
  };
  const got = pick(true) ?? pick(false);
  if (got) for (const i of got) reserved.set(i, owner);
  return got;
}

/** Another free spot (when the player came to our altar). */
export function reserveAlternative(owner: string, current: number): number | null {
  const alt = WORSHIP_SPOTS.findIndex((_, i) => i !== current && spotFree(i, owner));
  if (alt < 0) return null;
  if (reserved.get(current) === owner) reserved.delete(current);
  reserved.set(alt, owner);
  return alt;
}

export function releaseSpots(owner: string): void {
  for (const [i, who] of reserved) if (who === owner) reserved.delete(i);
}

// ─── Routes ─────────────────────────────────────────────────────────────────
/** From a point in the east yard to a worship spot (through the altar's doorway). */
export function routeToSpot(from: RoutePoint, spot: WorshipSpot): RoutePoint[] {
  const lz = laneZ(spot.altar);
  return [
    { x: YARD_LANE_X, z: from.z },
    { x: YARD_LANE_X, z: lz },
    { x: PORCH_X, z: lz },
    { x: DOOR_IN_X, z: lz },
    { x: AISLE_X, z: spot.z },
    { x: spot.x, z: spot.z },
  ];
}

/** From one worship spot to another (via the middle aisle). */
export function routeSpotToSpot(from: WorshipSpot, to: WorshipSpot): RoutePoint[] {
  return [
    { x: AISLE_X, z: from.z },
    { x: AISLE_X, z: to.z },
    { x: to.x, z: to.z },
  ];
}

/** From a worship spot back out to the yard lane in front of the doorway. */
export function routeOut(spot: WorshipSpot): RoutePoint[] {
  const lz = laneZ(spot.altar);
  return [
    { x: AISLE_X, z: spot.z },
    { x: DOOR_IN_X, z: lz },
    { x: PORCH_X, z: lz },
    { x: YARD_LANE_X, z: lz },
  ];
}

/** East-yard area the worshippers wander in between two visits. */
const WANDER = { minX: 5.1, maxX: 9.0, minZ: -8.4, maxZ: 4.0 };

/**
 * Route from a point on the yard lane (or in the east yard) to a random clear spot in the
 * east yard, via the lane. Falls back to a short step off the lane.
 */
export function routeWander(from: RoutePoint): RoutePoint[] {
  const r = WORSHIPPER_RADIUS;
  for (let i = 0; i < 16; i++) {
    const x = randRange(WANDER.minX, WANDER.maxX);
    const z = randRange(WANDER.minZ, WANDER.maxZ);
    const a = { x: YARD_LANE_X, z: from.z };
    const b = { x: YARD_LANE_X, z };
    if (
      segmentClear(from.x, from.z, a.x, a.z, r) &&
      segmentClear(a.x, a.z, b.x, b.z, r) &&
      segmentClear(b.x, b.z, x, z, r)
    ) {
      return [a, b, { x, z }];
    }
  }
  return [{ x: YARD_LANE_X + 1.0, z: from.z }];
}

/** Where a worshipper party starts (spread along the east yard). */
export function startPoint(i: number): RoutePoint {
  const pts: RoutePoint[] = [
    { x: 6.2, z: -2.0 },
    { x: 7.4, z: 3.4 },
    { x: 6.0, z: -7.4 },
  ];
  return pts[i % pts.length];
}

/** All fixed route segments (for the dev clearance check). */
export function allFixedSegments(): [RoutePoint, RoutePoint][] {
  const segs: [RoutePoint, RoutePoint][] = [];
  for (const spot of WORSHIP_SPOTS) {
    const inR = routeToSpot({ x: YARD_LANE_X, z: laneZ(spot.altar) }, spot);
    for (let i = 1; i < inR.length; i++) segs.push([inR[i - 1], inR[i]]);
    const out = [spot, ...routeOut(spot)];
    for (let i = 1; i < out.length; i++) segs.push([out[i - 1], out[i]]);
    for (const other of WORSHIP_SPOTS) {
      if (other === spot) continue;
      const ss = [spot, ...routeSpotToSpot(spot, other)];
      for (let i = 1; i < ss.length; i++) segs.push([ss[i - 1], ss[i]]);
    }
  }
  for (let i = 0; i < 3; i++) {
    const s = startPoint(i);
    segs.push([s, { x: YARD_LANE_X, z: s.z }]);
  }
  segs.push([{ x: YARD_LANE_X, z: -8.4 }, { x: YARD_LANE_X, z: 4.0 }]);
  return segs;
}
