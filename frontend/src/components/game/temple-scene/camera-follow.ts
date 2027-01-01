/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/camera-follow.ts
 * @description Chase camera: keeps the camera behind the character, lets a drag look around freely
 *              (lookYaw / pitch) and eases back once released. Zoom distance is never touched.
 * @version 1.1.0
 * @updated 2027-01-01
 */
import {
  HALL_REACH, aimInHall, cameraClearance, constrainTempleCamera, duckUnderLintel, isLeavingHall, keepInDoorway, shortenAtWalls,
  type Point,
} from './camera-bounds';
import { DEFAULT_PITCH, type ControlState } from './control-state';

/** Stick deflection (rad) treated as "straight ahead", so a thumb slightly off-axis does not curve. */
const STEER_DEADZONE = 0.12;
/** Pulling back past ENTER turns the character around; hysteresis avoids flicker near the edge. */
const TURN_BACK_ENTER = (115 * Math.PI) / 180;
const TURN_BACK_LEAVE = (100 * Math.PI) / 180;
const FOLLOW_RATE = 4; // 1/s — easing towards the character's back
const STEER_MAX = 1.8; // rad/s with the stick fully sideways (turning circle ~1.8 m), less when tilted
const SWING_MAX = 4.5; // rad/s when turning around or standing still
const RECENTER_RATE = 6; // 1/s — easing back after a free look
/** Straight behind, the character hides the rope, pole or partner: swing out to the road side. */
const GAME_VIEW_ANGLE = { tug: 0.4, stick: 0.62, swing: 0.6 };
/** Benches back onto a wall or the fence, so there the camera rests beside the sitter. */
export const BENCH_VIEW_OFFSET = -Math.PI / 2;

export const gameViewOffset = (station: keyof typeof GAME_VIEW_ANGLE, slot: number): number =>
  GAME_VIEW_ANGLE[station] * (slot < (station === 'tug' ? 3 : 1) ? 1 : -1);

export function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * World heading for a stick direction. Relative to the view behind the character, so looking around
 * never changes where the character walks. Pulling back freezes that frame: the character walks the
 * other way in a straight line instead of spinning as the camera swings round behind it.
 */
export function steerHeading(c: ControlState, input: { x: number; y: number }): number {
  let angle = Math.atan2(input.x, input.y);
  if (Math.abs(angle) < STEER_DEADZONE) angle = 0;
  if (Math.abs(angle) > (c.turnYaw === null ? TURN_BACK_ENTER : TURN_BACK_LEAVE)) c.turnYaw ??= c.yaw;
  else c.turnYaw = null;
  return (c.turnYaw ?? c.yaw) + Math.PI - angle;
}

/** Ease the camera behind `heading`; while not dragging, also drop the free look. */
export function followBehind(c: ControlState, heading: number, moving: boolean, dt: number): void {
  if (!moving) c.turnYaw = null;
  const error = shortestAngle(c.yaw, heading + Math.PI);
  const max = (moving && c.turnYaw === null ? STEER_MAX * Math.abs(Math.sin(error)) : SWING_MAX) * dt;
  const step = error * (1 - Math.exp(-FOLLOW_RATE * dt));
  c.yaw += Math.min(max, Math.max(-max, step));
  if (c.orbiting) return;
  const keep = Math.exp(-RECENTER_RATE * dt);
  c.lookYaw = shortestAngle(0, c.lookYaw) * keep;
  c.pitch = DEFAULT_PITCH + (c.pitch - DEFAULT_PITCH) * keep;
}

export interface CameraRig {
  position: Point;
  look: Point;
  /** Current arm length: shorter than the zoom while something is in the way. */
  distance: number;
  zone: 'yard' | 'hall' | 'leaving';
  /** What is left of the glide from the view in the last zone to the one in this zone. */
  move: Point;
  turn: Point;
}

const point = (): Point => ({ x: 0, y: 0, z: 0 });
export const createCameraRig = (): CameraRig => ({
  position: point(), look: point(), distance: 5, zone: 'yard', move: point(), turn: point(),
});

const GLIDE_RATE = 6; // 1/s
const goal = point(), aim = point();
const place = (out: Point, x: number, y: number, z: number) => { out.x = x; out.y = y; out.z = z; };

/** Put the camera at the end of its arm behind `target` (the character's eyes), clear of walls and beams. */
export function stepCameraRig(rig: CameraRig, c: ControlState, target: Point, indoors: boolean, dt: number): void {
  const zone = indoors ? 'hall' : isLeavingHall(rig.position, target) ? 'leaving' : 'yard';
  const yaw = c.yaw + c.lookYaw, reach = zone === 'yard' ? c.distance : Math.min(c.distance, HALL_REACH);
  const level = Math.cos(c.pitch) * reach;
  place(goal, target.x + Math.sin(yaw) * level, target.y + Math.sin(c.pitch) * reach, target.z + Math.cos(yaw) * level);
  if (zone === 'hall') constrainTempleCamera(shortenAtWalls(goal, target));
  if (zone === 'leaving') duckUnderLintel(goal, target);
  const full = Math.max(0.05, Math.hypot(goal.x - target.x, goal.y - target.y, goal.z - target.z));
  const wanted = full * cameraClearance(target, goal);
  // pull in fast, ease back out
  rig.distance += (wanted - rig.distance) * (wanted < rig.distance ? 1 : Math.min(1, 4 * dt));
  const k = rig.distance / full;
  place(goal, target.x + (goal.x - target.x) * k, target.y + (goal.y - target.y) * k, target.z + (goal.z - target.z) * k);
  place(aim, target.x, target.y, target.z);
  if (zone === 'hall') aimInHall(aim, constrainTempleCamera(goal), target, yaw);

  const { position, look, move, turn } = rig;
  if (rig.zone !== zone) {
    rig.zone = zone;
    place(move, position.x - goal.x, position.y - goal.y, position.z - goal.z);
    place(turn, look.x - aim.x, look.y - aim.y, look.z - aim.z);
  }
  const keep = Math.exp(-GLIDE_RATE * dt);
  place(move, move.x * keep, move.y * keep, move.z * keep);
  place(turn, turn.x * keep, turn.y * keep, turn.z * keep);
  place(position, goal.x + move.x, goal.y + move.y, goal.z + move.z);
  place(look, aim.x + turn.x, aim.y + turn.y, aim.z + turn.z);
  keepInDoorway(position, target.z, Math.max(1e-6, Math.hypot(move.x, move.y, move.z)));
}
