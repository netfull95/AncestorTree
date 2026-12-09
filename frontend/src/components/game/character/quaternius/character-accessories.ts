/**
 * @project AncestorTree
 * @file src/components/game/character/quaternius/character-accessories.ts
 * @description Procedural extras layered on the Quaternius rig (it has no Vietnamese garments):
 *              ao dai front/back panels + mandarin collar, navy khan dong headwrap and the
 *              elder's cane. Rigid parts are parented to bones; the ao dai panels hang from the
 *              waist and swing with the thighs (updated after the mixer every frame).
 *              All positions are in the unscaled model space of the cloned character scene.
 * @archived Archived 2026-12-08 — kept for reuse at user's request, do not delete until the user says so.
 *           Not used by default (the game uses the procedural character-model.tsx); nothing preloads
 *           the GLBs in public/game/models unless QuaterniusCharacterModel is rendered.
 * @version 1.0.1
 * @updated 2026-12-08
 */
import * as THREE from 'three';
import { AO_DAI_COLORS, type CharacterConfig } from '../../character-config';
import { attachRigid, modelPosition, type BoneMap } from './quaternius-rig';
import { FIXED_COLORS, shade } from '../shared-assets';

/** Rest-pose measurements of one character clone (model space, metres before scaling). */
export interface RigMetrics {
  /** top of the skull */
  headTop: number;
  /** head width (x extent of the head mesh) */
  headWidth: number;
  /** head centre z (front/back) near the crown */
  headZ: number;
  /** hip width between the thigh joints */
  hipWidth: number;
  /** pelvis height in the idle pose */
  pelvisY: number;
  /** knee height in the idle pose */
  kneeY: number;
  /** neck base (spine_03 → neck_01 joint) in the idle pose */
  neck: THREE.Vector3;
  /** left hand in the idle pose */
  handL: THREE.Vector3;
}

export interface AccessoryFrame {
  /** 0..1 weight of the sitting pose */
  sit: number;
}

export interface CharacterAccessories {
  update(frame: AccessoryFrame): void;
  dispose(): void;
}

function standard(color: string, roughness = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

const _thigh = new THREE.Vector3();
const _knee = new THREE.Vector3();
const _pelvis = new THREE.Vector3();
const _qHand = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion();

/** Forward pitch (rad, + = toward +Z) of a thigh in model space. */
function thighPitch(thigh: THREE.Object3D, calf: THREE.Object3D, root: THREE.Object3D): number {
  modelPosition(thigh, root, _thigh);
  modelPosition(calf, root, _knee);
  _knee.sub(_thigh);
  return Math.atan2(_knee.z, -_knee.y);
}

/**
 * Builds the accessories for `config`. Must be called while the clone is in its idle pose and
 * with `root` at the identity transform (rigid parts are attached relative to that pose).
 */
export function createAccessories(
  root: THREE.Object3D,
  bones: BoneMap,
  metrics: RigMetrics,
  config: CharacterConfig,
): CharacterAccessories {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials: THREE.Material[] = [];
  const objects: THREE.Object3D[] = [];
  const isAoDai = config.outfit === 'aodai';
  const isFemale = config.gender === 'female';
  const isElder = config.age === 'elder';

  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
    geometries.add(geometry);
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    return m;
  };

  // ── Ao dai: long front/back panels from the waist + mandarin collar ──
  let front: THREE.Object3D | null = null;
  let back: THREE.Object3D | null = null;
  let waistY = 0;
  let panelZ = 0;
  if (isAoDai) {
    const color = AO_DAI_COLORS[config.gender];
    const panelMat = standard(color, 0.7);
    panelMat.side = THREE.DoubleSide;
    const trimMat = standard(shade(color, 0.72), 0.7);
    trimMat.side = THREE.DoubleSide;
    materials.push(panelMat, trimMat);

    waistY = metrics.pelvisY + 0.06;
    const length = waistY - metrics.kneeY + (isFemale ? 0.22 : 0.1);
    const width = metrics.hipWidth + (isFemale ? 0.1 : 0.13);
    panelZ = isFemale ? 0.1 : 0.115;
    const panelGeo = new THREE.BoxGeometry(width, length, 0.016);
    panelGeo.translate(0, -length / 2, 0);
    for (const side of [1, -1] as const) {
      const hinge = new THREE.Group();
      hinge.add(mesh(panelGeo, panelMat));
      root.add(hinge);
      objects.push(hinge);
      if (side > 0) front = hinge;
      else back = hinge;
    }

    // Mandarin collar around the neck base, follows the chest
    const collarGeo = new THREE.CylinderGeometry(0.062, 0.07, 0.07, 14, 1, true);
    const collar = mesh(collarGeo, trimMat);
    collar.position.copy(metrics.neck).add(new THREE.Vector3(0, 0.035, 0.008));
    attachRigid(bones.spine_03, root, collar);
    objects.push(collar);
  }

  // ── Khan dong: navy pleated headwrap for adult / elder men in ao dai ──
  if (isAoDai && !isFemale && (config.age === 'adult' || isElder)) {
    const khan = standard(FIXED_COLORS.khan, 0.8);
    const khanLight = standard(FIXED_COLORS.khanLight, 0.8);
    materials.push(khan, khanLight);
    const r = metrics.headWidth * 0.56;
    const group = new THREE.Group();
    group.add(mesh(new THREE.CylinderGeometry(r * 0.97, r * 1.02, 0.085, 18), khan));
    for (const y of [-0.022, 0.016]) {
      const band = mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.05, 0.014, 18), khanLight);
      band.position.y = y;
      group.add(band);
    }
    group.position.set(0, metrics.headTop - 0.04, metrics.headZ - 0.008);
    group.rotation.x = -0.12;
    attachRigid(bones.Head, root, group);
    objects.push(group);
  }

  let caneObj: THREE.Object3D | null = null;
  // ── Elder cane in the left hand (the right one waves); kept upright every frame ──
  if (isElder) {
    const caneMat = standard(FIXED_COLORS.cane, 0.75);
    materials.push(caneMat);
    const hand = metrics.handL;
    const length = hand.y + 0.06;
    const cane = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(0.011, 0.013, length, 6), caneMat);
    shaft.position.y = -length / 2 + 0.06;
    const handle = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), caneMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.06, 0.03);
    cane.add(shaft, handle);
    cane.position.set(hand.x, hand.y, hand.z + 0.02);
    attachRigid(bones.hand_l, root, cane);
    objects.push(cane);
    caneObj = cane;
  }

  return {
    update({ sit }) {
      if (caneObj?.parent) {
        // keep the shaft vertical in model space whatever the hand does
        caneObj.parent.getWorldQuaternion(_qHand);
        root.getWorldQuaternion(_qRoot);
        caneObj.quaternion.copy(_qHand.invert().multiply(_qRoot));
        caneObj.visible = sit < 0.5;
      }
      if (!front || !back) return;
      const pL = thighPitch(bones.thigh_l, bones.calf_l, root);
      const pR = thighPitch(bones.thigh_r, bones.calf_r, root);
      modelPosition(bones.pelvis, root, _pelvis);
      const y = _pelvis.y + (waistY - metrics.pelvisY) - 0.07 * sit;
      front.position.set(_pelvis.x, y, _pelvis.z + panelZ);
      back.position.set(_pelvis.x, y, _pelvis.z - panelZ);
      // A hanging panel at rotation.x = θ points along (0, -cos θ, -sin θ): forward needs θ < 0.
      const fwd = Math.max(0, pL, pR);
      const bwd = Math.max(0, -Math.min(pL, pR));
      front.rotation.x = -(fwd * 0.95 + 0.04);
      back.rotation.x = (bwd * 0.9 + 0.04) * (1 - sit) + 1.3 * sit;
    },
    dispose() {
      for (const o of objects) o.removeFromParent();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
