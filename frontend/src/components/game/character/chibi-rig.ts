/**
 * @project AncestorTree
 * @file src/components/game/character/chibi-rig.ts
 * @description Procedural chibi character rig: body dimensions per age / gender and the joint
 *              hierarchy (body → pelvis / legs, spine → head / arms). Garments, hair, headwear
 *              and accessories are attached by chibi-wardrobe.ts / chibi-head.ts.
 *              Origin at the feet, facing +Z, the character's left hand on +X.
 * @version 1.0.0
 * @updated 2026-12-08
 */

import * as THREE from 'three';
import { AGE_PROPORTIONS, type NormalizedCharacterConfig } from '../character-config';
import { ChibiKit, SKIN, mergeByMaterial } from './chibi-kit';
import { buildHead } from './chibi-head';
import { buildBottom, buildTop, buildAccessories } from './chibi-wardrobe';

export interface ChibiDims {
  /** total height (top of the head) */
  H: number;
  /** head radius */
  r: number;
  /** head centre height above the neck joint */
  headLift: number;
  /** hip joint height (leg length) */
  hipY: number;
  /** spine length (hip → neck joint) */
  torsoLen: number;
  /** half width / half depth of the torso at the chest */
  torsoW: number;
  torsoD: number;
  hipX: number;
  thighLen: number;
  shinLen: number;
  legR: number;
  footH: number;
  shoulderX: number;
  shoulderY: number;
  armR: number;
  upperArm: number;
  foreArm: number;
  handR: number;
}

export function computeDims(c: NormalizedCharacterConfig): ChibiDims {
  const { height: H, headRatio } = AGE_PROPORTIONS[c.age];
  const child = c.age === 'child';
  const female = c.gender === 'female';
  const r = (H * headRatio) / 2;
  const neckY = H - 2 * r + r * 0.42; // the chin overlaps the shoulders (no visible neck)
  const hipY = neckY * (child ? 0.45 : 0.48);
  const torsoLen = neckY - hipY;
  const torsoW = r * (child ? 0.84 : female ? 0.86 : 0.95);
  const legR = r * (child ? 0.29 : 0.27);
  const armR = r * (child ? 0.23 : 0.21);
  const footH = legR * 0.9;
  const thighLen = hipY * 0.48;
  const armLen = torsoLen * (child ? 0.98 : 0.96);
  return {
    H,
    r,
    headLift: H - r - neckY,
    hipY,
    torsoLen,
    torsoW,
    torsoD: torsoW * 0.8,
    hipX: torsoW * 0.44,
    thighLen,
    shinLen: hipY - thighLen - footH / 2,
    legR,
    footH,
    shoulderX: torsoW * 0.98 + armR * 0.35,
    shoulderY: torsoLen - armR * 1.25,
    armR,
    upperArm: armLen * 0.5,
    foreArm: armLen * 0.5 - armR * 0.4,
    handR: armR * 1.3,
  };
}

export interface ChibiLimb {
  /** shoulder / hip joint */
  root: THREE.Group;
  /** elbow / knee joint */
  mid: THREE.Group;
  /** hand / foot */
  end: THREE.Group;
}

export interface PanelPair {
  upper: THREE.Group;
  lower: THREE.Group;
}

export interface ChibiRig {
  root: THREE.Group;
  /** pelvis carrier at hip height (moved down for crouch / sit) */
  body: THREE.Group;
  /** spine joint at the hips (bow, stoop, breathing) */
  spine: THREE.Group;
  /** neck joint (top of the spine) */
  head: THREE.Group;
  armL: ChibiLimb;
  armR: ChibiLimb;
  legL: ChibiLimb;
  legR: ChibiLimb;
  /** skirt carrier (flares / folds onto the lap when sitting) */
  skirt: THREE.Group | null;
  /** long-tunic panels (áo dài / áo tứ thân) */
  front: PanelPair | null;
  back: PanelPair | null;
  /** swinging hair / sash pieces (base rotation x stored in userData.baseX) */
  swings: THREE.Group[];
  /** cane carrier (child of the left hand), kept vertical in world space */
  cane: THREE.Group | null;
  dims: ChibiDims;
  config: NormalizedCharacterConfig;
  kit: ChibiKit;
}

function makeLimb(parent: THREE.Object3D, x: number, y: number, z: number, midY: number, endY: number): ChibiLimb {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  parent.add(root);
  const mid = new THREE.Group();
  mid.position.y = midY;
  root.add(mid);
  const end = new THREE.Group();
  end.position.y = endY;
  mid.add(end);
  return { root, mid, end };
}

/** Builds the full character (body, garments, head, accessories) for a normalised config. */
export function buildChibiRig(config: NormalizedCharacterConfig): ChibiRig {
  const kit = new ChibiKit();
  const d = computeDims(config);
  const root = new THREE.Group();
  root.name = 'chibi-character';
  const body = new THREE.Group();
  body.position.y = d.hipY;
  root.add(body);
  const spine = new THREE.Group();
  body.add(spine);
  const head = new THREE.Group();
  head.position.y = d.torsoLen;
  spine.add(head);

  const legL = makeLimb(body, d.hipX, 0, 0, -d.thighLen, -d.shinLen);
  const legR = makeLimb(body, -d.hipX, 0, 0, -d.thighLen, -d.shinLen);
  const armL = makeLimb(spine, d.shoulderX, d.shoulderY, 0, -d.upperArm, -d.foreArm);
  const armR = makeLimb(spine, -d.shoulderX, d.shoulderY, 0, -d.upperArm, -d.foreArm);
  // Folded-arm greeting turns the forearm sideways after bending it forward
  armL.mid.rotation.order = 'YXZ';
  armR.mid.rotation.order = 'YXZ';

  const rig: ChibiRig = {
    root,
    body,
    spine,
    head,
    armL,
    armR,
    legL,
    legR,
    skirt: null,
    front: null,
    back: null,
    swings: [],
    cane: null,
    dims: d,
    config,
    kit,
  };

  // Hands (skin) — sleeves are added by the top builder
  for (const arm of [armL, armR]) kit.ball(arm.end, SKIN, [d.handR, d.handR * 1.05, d.handR], { pos: [0, -d.handR * 0.6, 0] });

  buildBottom(rig);
  buildTop(rig);
  buildHead(rig);
  buildAccessories(rig);
  mergeByMaterial(root, kit);
  return rig;
}

export function disposeChibiRig(rig: ChibiRig): void {
  rig.kit.dispose();
}
