/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/camera-bounds.ts
 * @description Camera rules for the worship hall (stay inside the walls, under the beams, come and go
 *              through the doorway) and the tests that tell what hides the character.
 * @version 1.2.0
 * @updated 2027-01-01
 */
import { CAMERA_BLOCKERS, TEMPLE, TEMPLE_DOORWAY, TEMPLE_HALL, TEMPLE_INNER, isInsideTemple, roofUndersideY } from './layout-data';

export interface Point { x: number; y: number; z: number }

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const MARGIN = 0.3;
/** Longest useful zoom indoors: the room is no deeper, and a longer arm would only cancel the tilt. */
export const HALL_REACH = 9;

/** What the camera must stay under. In the hall that is the tie beams, not the roof high above them. */
function ceilingY(x: number, z: number): number | null {
  return isInsideTemple(x, z) ? TEMPLE_HALL.beamY : roofUndersideY(x, z);
}

/** Fraction (0..1) of the character→camera line that is free of walls, altars and roofs seen from below. */
export function cameraClearance(from: Point, to: Point): number {
  const steps = 16, start = ceilingY(from.x, from.z);
  let underRoof = start !== null && from.y < start;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t;
    const free = Math.max(0.15, (i - 1) / steps);
    for (const b of CAMERA_BLOCKERS) {
      if (y < b.h && y > (b.y0 ?? 0) - 0.2 && x > b.minX - 0.2 && x < b.maxX + 0.2 && z > b.minZ - 0.2 && z < b.maxZ + 0.2) return free;
    }
    const roof = ceilingY(x, z);
    if (underRoof && roof !== null && y > roof - 0.25) return free; // would poke through the roof (e.g. player on the porch)
    underRoof = roof !== null && y < roof;
  }
  return 1;
}

/** Mutable vector helper, matching the frame-loop control helpers without allocations. */
export function constrainTempleCamera<T extends Point>(point: T): T {
  point.x = clamp(point.x, TEMPLE_INNER.minX + MARGIN, TEMPLE_INNER.maxX - MARGIN);
  point.z = clamp(point.z, TEMPLE_INNER.minZ + MARGIN, TEMPLE_INNER.maxZ - MARGIN);
  // Below the beams the whole line down to the character is free of wood, at any zoom.
  point.y = clamp(point.y, 0.4, TEMPLE_HALL.beamY - MARGIN);
  return point;
}

/**
 * A wall that cuts the arm shortens its sideways part too, or the camera would slide along the wall and
 * push the character into a corner of the picture. Seen along the wall, it keeps its length.
 */
export function shortenAtWalls<T extends Point>(point: T, target: Point): T {
  const dx = point.x - target.x, dz = point.z - target.z, lengthSq = dx * dx + dz * dz || 1;
  const kx = Math.min(1, Math.abs(clamp(point.x, TEMPLE_INNER.minX + MARGIN, TEMPLE_INNER.maxX - MARGIN) - target.x) / Math.max(0.01, Math.abs(dx)));
  const kz = Math.min(1, Math.abs(clamp(point.z, TEMPLE_INNER.minZ + MARGIN, TEMPLE_INNER.maxZ - MARGIN) - target.z) / Math.max(0.01, Math.abs(dz)));
  point.x = target.x + dx * (kz + (1 - kz) * ((dx * dx) / lengthSq));
  point.z = target.z + dz * (kx + (1 - kx) * ((dz * dz) / lengthSq));
  return point;
}

/**
 * While it catches up with the character, the camera passes through their doorway, never the wall around
 * it. `left` = metres still to catch up: the hold loosens over the last bit instead of letting go at once.
 */
export function keepInDoorway<T extends Point>(point: T, playerZ: number, left: number): T {
  if (point.x <= TEMPLE_INNER.maxX - MARGIN) return point;
  let door = TEMPLE.doorZ[0];
  for (const z of TEMPLE.doorZ) if (Math.abs(z - playerZ) < Math.abs(door - playerZ)) door = z;
  // The opening widens on both sides of the wall, so the camera is steered rather than snapped.
  const room = Math.max(0, (TEMPLE_INNER.maxX - 0.05 - point.x) * 4, (point.x - TEMPLE.maxX - 0.1) * 0.5) + Math.max(0, 0.15 / left - 0.25);
  const halfW = TEMPLE_DOORWAY.halfW - MARGIN + room * 2;
  point.z = clamp(point.z, door - halfW, door + halfW);
  point.y = Math.min(point.y, TEMPLE_DOORWAY.h - MARGIN + room * 0.7);
  return point;
}

/** The character is out on the porch or in the yard, the camera still on its way through the hall behind them. */
export function isLeavingHall(camera: Point, target: Point): boolean {
  const inHall = camera.x > TEMPLE.minX && camera.x < TEMPLE.maxX + 0.2 && camera.z > TEMPLE.minZ && camera.z < TEMPLE.maxZ;
  return inHall && target.x > TEMPLE.minX && target.x < TEMPLE.maxX + 5.2;
}

/** Keeps beams and the lintel above the line between that camera and the character, so it need not jump past them. */
export function duckUnderLintel<T extends Point>(point: T, target: Point): T {
  const doorway = Math.min(1, (target.x - TEMPLE_INNER.maxX + 0.2) / Math.max(0.01, target.x - point.x));
  const lintel = doorway > 0 ? target.y + (TEMPLE_DOORWAY.h - MARGIN - target.y) / doorway : Infinity;
  point.y = Math.min(point.y, TEMPLE_HALL.beamY - MARGIN, lintel);
  return point;
}

/**
 * Where the camera looks in the hall. With a wall close behind, it hangs above the character and would
 * only see floor: tilting up keeps them low in the picture with the altar ahead.
 */
export function aimInHall<T extends Point>(aim: T, camera: Point, target: Point, yaw: number): T {
  // Towards the character from wherever the camera ended up, so they stay centred; straight above them, along the view.
  const hx = target.x - camera.x - Math.sin(yaw) * 0.5, hz = target.z - camera.z - Math.cos(yaw) * 0.5, length = Math.hypot(hx, hz) || 1;
  const fx = hx / length, fz = hz / length;
  const ahead = (target.x - camera.x) * fx + (target.z - camera.z) * fz, drop = camera.y - target.y;
  const steep = Math.atan2(drop, ahead);
  const shift = steep > 0.45 ? drop / Math.tan(steep - Math.min(0.3, (steep - 0.45) * 0.7)) - ahead : 0;
  aim.x = target.x + fx * shift;
  aim.y = target.y;
  aim.z = target.z + fz * shift;
  return aim;
}

/** True when a sphere (tree canopy) touches the line between the camera and the character, or holds the camera. */
export function blocksView(camera: Point, target: Point, centre: Point, radius: number): boolean {
  const dx = target.x - camera.x, dy = target.y - camera.y, dz = target.z - camera.z;
  const lengthSq = dx * dx + dy * dy + dz * dz || 1;
  const t = clamp(((centre.x - camera.x) * dx + (centre.y - camera.y) * dy + (centre.z - camera.z) * dz) / lengthSq, 0, 1);
  return Math.hypot(camera.x + dx * t - centre.x, camera.y + dy * t - centre.y, camera.z + dz * t - centre.z) < radius + 0.3;
}

/**
 * How much (0…1) of a column or a person standing at (x, z) may show: nothing while it covers the
 * character, all of it beside or beyond them. Distance-based, so it never flickers.
 */
export function viewShare(camera: Point, player: { x: number; z: number }, x: number, z: number, height = Infinity): number {
  const dx = player.x - camera.x, dz = player.z - camera.z, length = Math.hypot(dx, dz) || 1;
  const along = ((x - camera.x) * dx + (z - camera.z) * dz) / length;
  const t = clamp(along / length, 0, 1);
  const beside = (Math.hypot(camera.x + dx * t - x, camera.z + dz * t - z) - 0.3 - 0.12 * t) / 0.12;
  const beyond = (along - length + 0.2) / 0.25;
  const below = (camera.y * (1 - t) + 0.3 * t - height) / 0.25; // under the line to the character's feet
  return clamp(Math.max(beside, beyond, below), 0, 1);
}
