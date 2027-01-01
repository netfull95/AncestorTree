/**
 * @project AncestorTree
 * @file src/components/game/character/chibi-animation.ts
 * @description Procedural animation of the chibi rig, evaluated every frame (no React state):
 *              idle breathing, walk cycle (scaled by speed), jump (crouch + tuck), wave (right
 *              arm), greet (Vietnamese "khoanh tay cúi chào": arms folded, respectful bow), sit
 *              (thighs horizontal, origin at seat height), vái (hands clasped, three standing bows)
 *              and quỳ lạy (kneel on both knees, three prostrations, stand up; origin stays on the
 *              floor — the body is grounded from the leg angles), thắp hương (stick held low while
 *              lit, raised, offered). Poses are blended by smoothed weights; tunic panels, skirts,
 *              hair tails and the cane follow the limbs.
 * @version 1.2.0
 * @updated 2027-01-01
 */

import { AGE_PROPORTIONS, type PlayerAction } from '../character-config';
import { EMOTE_DURATION, JUMP_WINDUP, ritualPoseAt, ss, type RitualPose } from './character-actions';
import type { ChibiLimb, ChibiRig } from './chibi-rig';
import { CANE_ARM_X, CANE_ELBOW_X } from './chibi-wardrobe';
import { stepFolkPose } from './folk-poses';

export interface ChibiAnimState {
  action: PlayerAction;
  actionTime: number;
  time: number;
  /** walk cycle phase 0..1 */
  phase: number;
  move: number;
  jump: number;
  sit: number;
  wave: number;
  greet: number;
  /** ritual pose weights (smoothed towards the ritual timeline) */
  clasp: number;
  rbow: number;
  kneel: number;
  prost: number;
  /** kéo co / đẩy gậy / đánh đu, see folk-poses.ts */
  effort: number;
  cheer: number;
  beaten: number;
}

export function createChibiAnimState(): ChibiAnimState {
  return {
    action: 'none',
    actionTime: 0,
    time: Math.random() * 10,
    phase: 0,
    move: 0,
    jump: 0,
    sit: 0,
    wave: 0,
    greet: 0,
    clasp: 0,
    rbow: 0,
    kneel: 0,
    prost: 0,
    effort: 0,
    cheer: 0,
    beaten: 0,
  };
}

export interface ChibiFrameInput {
  moving: boolean;
  speed: number;
  action: PlayerAction;
}

const RATE = { move: 9, jump: 20, sit: 12, emote: 9, ritual: 14, release: 5, rise: 3.5 } as const;
/** Hands-clasped pose (chắp tay) of the left arm; the right arm is mirrored (rz, midY negated). */
const CLASP = { rx: -1.22, rz: -0.3, ex: -1.4, ey: -0.56 } as const;
/** Thigh sit-back angle (rad) during a prostration (hips move back towards the heels). */
const PROST_SITBACK = 0.85;
const scratchPose: RitualPose = { clasp: 0, bow: 0, kneel: 0, prost: 0 };
const HALF_PI = Math.PI / 2;

const smoothTo = (v: number, goal: number, rate: number, dt: number) => v + (goal - v) * (1 - Math.exp(-rate * dt));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function setLimb(l: ChibiLimb, rx: number, rz: number, midX: number, midY = 0, midZ = 0): void {
  l.root.rotation.set(rx, 0, rz);
  l.mid.rotation.set(midX, midY, midZ);
}

/** Both arms toward a mirrored two-handed pose (given for the left arm), weight 0..1. */
function blendArms(rig: ChibiRig, w: number, rx: number, rz: number, midX: number, midY: number): void {
  for (const [l, side] of [[rig.armL, 1], [rig.armR, -1]] as const) {
    const r = l.root.rotation, m = l.mid.rotation;
    setLimb(l, lerp(r.x, rx, w), lerp(r.z, rz * side, w), lerp(m.x, midX, w), lerp(m.y, midY * side, w), lerp(m.z, 0, w));
  }
}

/** Advances the animation of one character by `rawDelta` seconds. */
export function stepChibi(rig: ChibiRig, a: ChibiAnimState, input: ChibiFrameInput, rawDelta: number): void {
  const dt = Math.min(rawDelta, 0.1);
  const { config: c, dims: d } = rig;
  const { moving, action } = input;
  const speed = Math.max(0.3, Math.min(2, input.speed));
  a.time += dt;
  if (action !== a.action) {
    a.action = action;
    a.actionTime = 0;
  } else {
    a.actionTime += dt;
  }

  // ── weights ──
  a.move = smoothTo(a.move, moving && action !== 'sit' ? 1 : 0, RATE.move, dt);
  a.jump = smoothTo(a.jump, action === 'jump' ? 1 : 0, RATE.jump, dt);
  a.sit = smoothTo(a.sit, action === 'sit' ? 1 : 0, RATE.sit, dt);
  a.wave = smoothTo(a.wave, action === 'wave' ? 1 : 0, RATE.emote, dt);
  a.greet = smoothTo(a.greet, action === 'greet' ? 1 : 0, RATE.emote, dt);
  // Rituals are timed: follow the timeline closely, ease out gently when cancelled.
  const rp = ritualPoseAt(action, a.actionTime, scratchPose);
  const ritualOn = action === 'vai' || action === 'quy-lay' || action === 'incense';
  a.clasp = smoothTo(a.clasp, rp.clasp, ritualOn ? RATE.ritual : RATE.release, dt);
  a.rbow = smoothTo(a.rbow, rp.bow, ritualOn ? RATE.ritual : RATE.release, dt);
  a.kneel = smoothTo(a.kneel, rp.kneel, ritualOn ? RATE.ritual : RATE.rise, dt);
  a.prost = smoothTo(a.prost, rp.prost, ritualOn ? RATE.ritual : RATE.release, dt);
  const elder = c.age === 'elder';
  const child = c.age === 'child';
  const hasCane = rig.cane !== null;
  const sit = a.sit;
  const stand = 1 - sit;
  const jw = a.jump * stand;

  // ── walk cycle ──
  const cadence = (elder ? 1.6 : child ? 2.5 : 2.1) * Math.sqrt(1.6 / d.H);
  a.phase = (a.phase + dt * cadence * speed * (0.4 + 0.6 * a.move)) % 1;
  const ph = a.phase * Math.PI * 2;
  const walk = a.move * stand * (1 - a.jump);
  const amp = (elder ? 0.36 : child ? 0.66 : 0.56) * Math.min(1.25, 0.6 + 0.4 * speed);
  const sw = Math.sin(ph) * amp * walk;
  const kneeL = Math.max(0, -Math.cos(ph)) * 0.75 * walk;
  const kneeR = Math.max(0, Math.cos(ph)) * 0.75 * walk;
  const bob = (Math.abs(Math.cos(ph)) - 0.6) * d.hipY * 0.06 * walk;

  // ── idle ──
  const breath = Math.sin(a.time * 2.1);
  const idle = 1 - a.move;

  // ── jump: crouch (wind-up) then tuck ──
  let crouch = 0;
  let tuck = 0;
  if (action === 'jump') {
    const t = a.actionTime;
    crouch = smoothstep(0, JUMP_WINDUP, t) * (1 - smoothstep(JUMP_WINDUP, JUMP_WINDUP + 0.12, t));
    tuck = smoothstep(JUMP_WINDUP, JUMP_WINDUP + 0.2, t);
  }
  crouch *= jw;
  tuck *= jw;

  // ── greet bow (repeats while held) ──
  const g = a.greet * stand;
  const tc = (action === 'greet' ? a.actionTime : EMOTE_DURATION * 0.5) % EMOTE_DURATION;
  const bow = smoothstep(0.2, 0.6, tc) * (1 - smoothstep(1.2, 1.65, tc));
  const bowDepth = elder ? 0.16 : child ? 0.42 : 0.36;

  const w = a.wave * (1 - a.clasp);

  // ── rituals: vái (standing bow) / quỳ lạy (kneel + prostration) ──
  const cl = a.clasp * stand;
  const kn = a.kneel * stand;
  const pr = a.prost * kn;
  const vaiDepth = elder ? 0.48 : 0.7;
  const prostDepth = elder ? 1.05 : 1.32;
  const ritualBend = vaiDepth * a.rbow * stand + prostDepth * pr + 0.06 * kn;
  // Kneeling leg angles (added on top of the standing pose, zero at kn = 0): the thighs swing
  // forward while lowering, end vertical with the shins flat on the floor behind; during a
  // prostration the hips sit back towards the heels (knees stay planted).
  const lowering = Math.sin(Math.PI * Math.min(1, kn));
  const kneelThigh = -0.55 * lowering - PROST_SITBACK * pr;
  const kneelKnee = HALF_PI * kn + 0.9 * lowering + PROST_SITBACK * pr;

  // ── body / spine ──
  const stoop = AGE_PROPORTIONS[c.age].stoop;
  const sitBack = Math.min(0.12, d.thighLen * 0.4);
  // ── legs (angles first: the kneeling body height is derived from them) ──
  const dangle = child ? Math.sin(a.time * 2.4) * 0.28 : Math.sin(a.time * 1.1) * 0.06;
  let lowest = 0;
  for (const [leg, side, knee] of [
    [rig.legL, 1, kneeL],
    [rig.legR, -1, kneeR],
  ] as const) {
    const s = side * sw;
    const standX = (s - crouch * 0.55 - tuck * 0.95) * (1 - kn) + kneelThigh;
    const standKnee = (knee + crouch * 1.0 + tuck * 1.5) * (1 - kn) + kneelKnee;
    const footX = (-crouch * 0.3 + tuck * 0.4) * (1 - kn) + HALF_PI * kn;
    leg.root.rotation.set(lerp(standX, -HALF_PI, sit), 0, side * (0.02 + 0.06 * tuck) * stand);
    leg.mid.rotation.set(lerp(standKnee, HALF_PI + side * dangle * 0.6, sit), 0, 0);
    leg.end.rotation.set(lerp(footX, -0.25, sit), 0, 0);
    // lowest point of this leg relative to the hip (kneecap / shin / shoe)
    const kneeY = -d.thighLen * Math.cos(standX);
    const ankleY = kneeY - d.shinLen * Math.cos(standX + standKnee);
    lowest = Math.min(lowest, kneeY - d.legR, ankleY - lerp(d.footH * 0.5, d.legR * 0.9, kn));
  }
  // Ground the kneeling body (fades out completely once standing again).
  const kneelDrop = (-lowest - d.hipY) * smoothstep(0, 0.05, kn);

  rig.body.position.set(
    0,
    lerp(d.hipY + bob - crouch * d.hipY * 0.18 + tuck * d.hipY * 0.12 + kneelDrop, d.legR * 1.05, sit),
    -sitBack * sit - d.thighLen * Math.sin(PROST_SITBACK * pr),
  );
  rig.spine.rotation.set(
    stoop * (1 - 0.4 * sit) + 0.06 * walk + 0.25 * crouch + 0.12 * tuck + bowDepth * bow * g + ritualBend + breath * 0.012 * idle,
    sw * 0.18,
    Math.sin(ph) * 0.03 * walk,
  );
  rig.spine.scale.set(1, 1 + breath * 0.012 * idle, 1);
  rig.head.rotation.set(
    -stoop * 0.7 + 0.22 * bow * g - 0.1 * tuck + Math.sin(a.time * 0.8) * 0.03 * idle - 0.04 * walk + 0.12 * a.rbow * stand + 0.18 * pr,
    Math.sin(a.time * 0.37) * 0.12 * idle * (1 - g) * (1 - w) * (1 - cl),
    Math.sin(a.time * 0.6) * 0.03 * idle + w * 0.12,
  );

  // ── arms ──
  const armSwing = elder ? 0.6 : 0.85;
  const out = 0.1 + 0.02 * breath * idle;
  // left (+X): cane / walk swing / greet fold
  {
    const caneW = hasCane ? stand * (1 - g) : 0;
    let rx = -sw * armSwing * (1 - caneW * 0.7) + 0.5 * crouch - 0.25 * tuck;
    let rz = out + 2.1 * tuck;
    let ex = -0.15 - 0.25 * walk - 0.4 * tuck;
    rx = lerp(rx, CANE_ARM_X, caneW);
    ex = lerp(ex, CANE_ELBOW_X, caneW);
    // sit: hands on the lap
    rx = lerp(rx, -0.55, sit);
    ex = lerp(ex, -0.55, sit);
    rz = lerp(rz, 0.12, sit);
    // greet: folded arms (forearm across the chest, left above)
    rx = lerp(rx, -0.4, g);
    rz = lerp(rz, 0.02, g);
    ex = lerp(ex, -HALF_PI, g);
    // ritual: hands clasped in front of the face
    rx = lerp(rx, CLASP.rx, cl);
    rz = lerp(rz, CLASP.rz, cl);
    ex = lerp(ex, CLASP.ex, cl);
    setLimb(rig.armL, rx, rz, ex, lerp(-1.35 * g, CLASP.ey, cl));
  }
  // right (-X): walk swing / wave / greet fold
  {
    let rx = sw * armSwing + 0.5 * crouch - 0.25 * tuck;
    let rz = -out - 2.1 * tuck;
    let ex = -0.15 - 0.25 * walk - 0.4 * tuck;
    let ez = 0;
    rx = lerp(rx, -0.55, sit);
    ex = lerp(ex, -0.55, sit);
    rz = lerp(rz, -0.12, sit);
    rx = lerp(rx, -0.3, g);
    rz = lerp(rz, -0.02, g);
    ex = lerp(ex, -HALF_PI, g);
    // wave: arm raised to the side, forearm swinging
    rx = lerp(rx, -0.25, w);
    rz = lerp(rz, -2.55, w);
    ex = lerp(ex, -0.25, w);
    ez = lerp(0, -0.35 + Math.sin(a.time * 10) * 0.45, w);
    rx = lerp(rx, CLASP.rx, cl);
    rz = lerp(rz, -CLASP.rz, cl);
    ex = lerp(ex, CLASP.ex, cl);
    setLimb(rig.armR, rx, rz, ex, lerp(1.35 * g * (1 - w), -CLASP.ey, cl), ez);
  }

  // ── cane stays vertical in world space ──
  if (rig.cane) {
    rig.cane.rotation.set(-(rig.spine.rotation.x + rig.armL.root.rotation.x + rig.armL.mid.rotation.x), 0, -rig.armL.root.rotation.z);
    rig.cane.visible = g < 0.5 && cl < 0.3 && kn < 0.3;
  }

  // ── garments ──
  const thL = rig.legL.root.rotation.x;
  const thR = rig.legR.root.rotation.x;
  const sway = Math.sin(a.time * 1.4) * 0.03;
  if (rig.front) {
    const fwd = Math.min(thL, thR, 0);
    const up = lerp(fwd * 0.9 + sway * 0.5 - 0.06 * walk - 0.3 * tuck, -HALF_PI * 0.96, sit);
    rig.front.upper.rotation.x = up;
    // kneeling: the lower panel lies forward on the floor in front of the knees
    rig.front.lower.rotation.x = lerp(lerp(-up * 0.25 + Math.sin(ph) * 0.08 * walk, HALF_PI * 0.96, sit), -HALF_PI * 0.95 - up, kn);
  }
  if (rig.back) {
    const bwd = Math.max(thL, thR, 0);
    const up = lerp(bwd * 0.85 + sway + 0.12 * walk + 0.3 * tuck, 0.5, sit);
    // kneeling: drape backwards over the calves / heels
    rig.back.upper.rotation.x = lerp(up, 0.3 + 0.35 * pr, kn);
    rig.back.lower.rotation.x = lerp(lerp(0.1 * walk + Math.sin(ph + 1) * 0.06 * walk, -0.5, sit), 1.2 - 0.35 * pr, kn);
  }
  if (rig.skirt) {
    const spread = Math.abs(thL - thR);
    const flare = 1 + spread * 0.18 + tuck * 0.16 + crouch * 0.1;
    const sitY = typeof rig.skirt.userData.sitScaleY === 'number' ? rig.skirt.userData.sitScaleY : 1;
    // kneeling: shortened to the knees, following the thighs
    rig.skirt.rotation.x = -1.42 * sit + 0.9 * kneelThigh;
    const fold = Math.max(sit, kn);
    rig.skirt.scale.set(flare * (1 + 0.06 * fold), lerp(1, sitY, fold), flare * (1 - 0.25 * sit));
  }
  for (const s of rig.swings) {
    const bx = typeof s.userData.baseX === 'number' ? s.userData.baseX : 0;
    const bz = typeof s.userData.baseZ === 'number' ? s.userData.baseZ : 0;
    s.rotation.set(
      bx + Math.sin(a.time * 1.7) * 0.04 + walk * (0.18 + Math.sin(ph * 2) * 0.1) + tuck * 0.5 - crouch * 0.2,
      0,
      bz * (1 + 0.4 * tuck) + Math.sin(ph) * 0.08 * walk,
    );
  }

  // Outdoor activities share the same rig and animation identifiers over Realtime.
  // A released hold uses a stationary braced pose, not a walking cycle.
  const active = input.speed > 0.2;
  rig.root.rotation.x = rig.body.rotation.y = 0; // only the folk games tilt or turn these
  const pulse = active ? Math.sin(a.time * 5) : 0;
  if (action === 'swim') {
    // Breaststroke: both arms sweep together, legs draw up then kick out symmetrically.
    const stroke = (Math.sin(a.time * 2.6) + 1) / 2;
    rig.spine.rotation.x = 0.8;
    setLimb(rig.armL, -1.65 + stroke * 0.8, 0.15 + stroke * 0.9, -0.25 - stroke * 0.65);
    setLimb(rig.armR, -1.65 + stroke * 0.8, -0.15 - stroke * 0.9, -0.25 - stroke * 0.65);
    rig.legL.root.rotation.x = rig.legR.root.rotation.x = -stroke * 0.4;
    rig.legL.root.rotation.z = stroke * 0.4;
    rig.legR.root.rotation.z = -stroke * 0.4;
    rig.legL.mid.rotation.x = rig.legR.mid.rotation.x = stroke * 0.85;
  } else if (action === 'pull' || action === 'push' || action === 'swing') {
    stepFolkPose(rig, a, action, input.speed, dt);
  } else if (action === 'incense') {
    const t = a.actionTime;
    // both hands hold the stick (clasp) low while lighting it, then reach out to offer it
    const lighting = cl * (1 - ss(1, 2, t));
    blendArms(rig, lighting, -0.45, -0.3, -1.45, -0.52);
    rig.head.rotation.x += lighting * 0.12;
    const offering = cl * ss(6.6, 7.8, t);
    blendArms(rig, offering, -1.35, -0.42, -0.3, -0.3);
    rig.spine.rotation.x += offering * 0.2;
  } else if (action === 'basket-fish') {
    const bend = Math.sin(Math.min(1, a.actionTime / 1.8) * Math.PI);
    rig.spine.rotation.x = bend * 0.65;
    rig.spine.rotation.z = bend * -0.15;
    setLimb(rig.armL, -0.8 + bend * 0.4, 0.15, -0.7);
    setLimb(rig.armR, -0.8 + bend * 0.4, -0.35, -0.7);
  } else if (action === 'fish') {
    // Both hands on the rod grip (FishingProp): left at the butt, right above it turning the reel
    rig.spine.rotation.x = active ? -0.1 + pulse * 0.03 : 0.03;
    setLimb(rig.armL, -0.35, -0.3, -1.42, -0.5);
    setLimb(rig.armR, -0.62, 0.32, -1.25 + (active ? Math.cos(a.time * 9) * 0.12 : 0), 0.42);
  } else if (action === 'catch-duck' || action === 'release') {
    const lift = 0;
    setLimb(rig.armL, -0.8 + lift, 0.1, -0.8);
    setLimb(rig.armR, -0.8 + lift, -0.1, -0.8);
    if (action === 'release') rig.spine.rotation.x = 0.45;
  }
  if (rig.cane && ['incense', 'swim', 'pull', 'push', 'swing', 'fish', 'basket-fish', 'catch-duck', 'release'].includes(action)) rig.cane.visible = false;
}
