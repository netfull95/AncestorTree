/**
 * @project AncestorTree
 * @file src/components/game/character/folk-poses.ts
 * @description Poses of kéo co, đẩy gậy and đánh đu on the chibi rig. Hands and feet are placed by a
 *              two-bone reach, so they stay on the rope, pole, swing and ground at every age.
 * @version 1.0.0
 * @updated 2027-01-01
 */
import * as THREE from 'three';
import type { ChibiLimb, ChibiRig } from './chibi-rig';
import { EFFORT, GRIP, folkClock, swingDip } from './folk-clock';

export interface FolkPoseState { time: number; effort: number; cheer: number; beaten: number }
export type FolkAction = 'pull' | 'push' | 'swing';

const target = new THREE.Vector3();
const rest = new THREE.Vector3();
const bodyInverse = new THREE.Quaternion();
const spineInverse = new THREE.Quaternion();
const mix = THREE.MathUtils.lerp;

/** Bends `limb` (bones a, b) so its end lands on `target`, given in the frame of the limb's parent. */
function reach(limb: ChibiLimb, a: number, b: number, bend: 1 | -1): void {
  target.sub(limb.root.position);
  const distance = Math.min(Math.max(target.length(), Math.abs(a - b) + 0.02), (a + b) * 0.995);
  const angle = Math.PI - Math.acos((a * a + b * b - distance * distance) / (2 * a * b));
  limb.mid.rotation.set(bend * angle, 0, 0);
  rest.set(0, -a - b * Math.cos(angle), -bend * b * Math.sin(angle)).normalize();
  limb.root.quaternion.setFromUnitVectors(rest, target.normalize());
}

function foot(rig: ChibiRig, leg: ChibiLimb, x: number, y: number, z: number): void {
  target.set(x, y, z).sub(rig.body.position).applyQuaternion(bodyInverse);
  reach(leg, rig.dims.thighLen, rig.dims.shinLen, 1);
  leg.end.rotation.set(-leg.root.rotation.x - leg.mid.rotation.x, 0, 0); // sole flat on the ground
}

function hand(rig: ChibiRig, arm: ChibiLimb, x: number, y: number, z: number): void {
  target.set(x, y, z).sub(rig.body.position).applyQuaternion(bodyInverse).applyQuaternion(spineInverse);
  reach(arm, rig.dims.upperArm, rig.dims.foreArm + rig.dims.handR * 0.6, -1);
}

/** Runs after the base pose of stepChibi; `speed` is an EFFORT. */
export function stepFolkPose(rig: ChibiRig, a: FolkPoseState, action: FolkAction, speed: number, dt: number): void {
  const d = rig.dims, ease = 1 - Math.exp(-10 * dt);
  const cheering = speed >= EFFORT.cheer, beaten = speed > 0 && speed <= EFFORT.beaten;
  a.cheer += (Number(cheering) - a.cheer) * ease;
  a.beaten += (Number(beaten) - a.beaten) * ease;
  a.effort += ((cheering || beaten ? 0 : speed) - a.effort) * ease;
  const { effort, cheer } = a, sad = a.beaten;
  const leg = d.thighLen + d.shinLen, arm = d.upperArm + d.foreArm, ankle = d.footH * 0.5;
  // Which way the character faces, from last frame's matrix: teams and swing partners mirror each other.
  const world = rig.root.matrixWorld.elements, facing = action === 'swing' ? world[10] : world[8];
  const swinging = action === 'swing';
  /** Local x side of the rope / pole: always the road side, where the camera is. */
  const side = facing > 0 ? -1 : 1;

  let hipY: number, hipZ: number, lean: number, twist = 0, front: number, back: number;
  if (swinging) {
    const dip = swingDip(folkClock.swing.phase, facing > 0 ? 0 : 1) * Math.min(1, effort * 0.7);
    rig.root.rotation.x = facing > 0 ? -folkClock.swing.angle : folkClock.swing.angle;
    front = leg * 0.2; back = -leg * 0.2;
    hipY = ankle + leg * (0.95 - 0.36 * dip); hipZ = -leg * 0.24 * dip; lean = 0.04 + 0.24 * dip;
  } else {
    const { heave, strain } = folkClock[action], pull = heave * effort;
    const shake = strain * effort * Math.sin(a.time * 34) * 0.012;
    // The braced leg stays straight, which sets how low the hips sink.
    let span: number;
    if (action === 'pull') {
      front = leg * 0.36; back = -leg * 0.06;
      hipZ = -leg * (0.14 + 0.06 * effort + 0.14 * pull); span = front - hipZ;
      lean = -(0.16 + 0.1 * effort + 0.2 * pull); twist = side * 0.6;
    } else {
      front = leg * 0.42; back = -leg * 0.46;
      hipZ = leg * (0.02 + 0.03 * effort + 0.1 * pull); span = hipZ - back;
      lean = 0.2 + 0.08 * effort + 0.14 * pull; twist = side * 0.4;
    }
    hipY = ankle + Math.sqrt((leg * 0.98) ** 2 - span * span) + shake;
    hipZ += shake;
  }

  // Won: jump for joy. Lost: hands on knees, out of breath and laughing.
  const hop = Math.abs(Math.sin(a.time * 7)) * leg * 0.2 * cheer;
  const party = Math.min(1, cheer + sad);
  hipY = mix(hipY, ankle + leg * (sad > cheer ? 0.86 : 0.97), party);
  hipZ = mix(hipZ, sad > cheer ? -leg * 0.18 : 0, party);
  lean = mix(mix(lean, -0.08, cheer), 0.62 + Math.sin(a.time * 15) * 0.035, sad);
  twist *= 1 - party;
  front = mix(front, leg * 0.12, party); back = mix(back, -leg * 0.06, party);

  rig.body.position.set(0, hipY + hop, hipZ);
  rig.body.rotation.y = twist * 0.4;
  rig.spine.rotation.set(lean, twist * 0.6, 0);
  rig.head.rotation.set(mix(-lean * 0.75, -0.35, sad), -twist * 0.85, sad * Math.sin(a.time * 7) * 0.12);
  bodyInverse.copy(rig.body.quaternion).invert();
  spineInverse.copy(rig.spine.quaternion).invert();

  // The outer leg (rope side) goes in front.
  const near = side > 0 ? rig.legL : rig.legR, far = side > 0 ? rig.legR : rig.legL;
  foot(rig, near, side * d.hipX, ankle + hop, front);
  foot(rig, far, -side * d.hipX, ankle + hop, back);

  const shoulderZ = hipZ + Math.sin(lean) * d.shoulderY;
  const shoulderY = hipY + Math.cos(lean) * d.shoulderY;
  for (const s of [-1, 1]) {
    const limb = s > 0 ? rig.armL : rig.armR;
    let x: number, y: number, z: number;
    if (swinging) {
      x = s * GRIP.swingX; y = (d.hipY + d.shoulderY) * 0.96; z = GRIP.swingZ;
    } else {
      // One hand leads on the rope side, the other crosses over behind it (in front of it for the pole).
      const leads = (s === side) === (action === 'pull');
      x = side * GRIP.side; y = action === 'pull' ? GRIP.rope : GRIP.pole; z = shoulderZ + arm * (leads ? 0.74 : 0.34);
    }
    x = mix(mix(x, s * d.shoulderX * 1.7, cheer), s * d.hipX * 1.5, sad);
    y = mix(mix(y, shoulderY + arm * (0.85 + Math.sin(a.time * 9 + s) * 0.06) + hop, cheer), ankle + d.shinLen * 1.15, sad);
    z = mix(mix(z, 0.06, cheer), leg * 0.24, sad);
    hand(rig, limb, x, y, z);
  }
  // Long tunics hang with the legs instead of cutting through them.
  const forward = Math.min(rig.legL.root.rotation.x, rig.legR.root.rotation.x, 0);
  const backward = Math.max(rig.legL.root.rotation.x, rig.legR.root.rotation.x, 0);
  rig.front?.upper.rotation.set(forward * 0.9, 0, 0);
  rig.back?.upper.rotation.set(backward * 0.85, 0, 0);
}
