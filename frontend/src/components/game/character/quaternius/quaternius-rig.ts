/**
 * @project AncestorTree
 * @file src/components/game/character/quaternius/quaternius-rig.ts
 * @description Asset URLs, clip preparation and bone helpers for the Quaternius (CC0) character rig
 *              (Universal Base Characters + Modular Outfits + Universal Animation Library, see
 *              public/game/models/LICENSE-quaternius.txt). All characters share the UE-style
 *              65-bone skeleton, so the animation clips bind to any clone by bone name.
 * @archived Archived 2026-12-08 — kept for reuse at user's request, do not delete until the user says so.
 *           Not used by default (the game uses the procedural character-model.tsx); nothing preloads
 *           the GLBs in public/game/models unless QuaterniusCharacterModel is rendered.
 * @version 1.0.1
 * @updated 2026-12-08
 */
import * as THREE from 'three';
import type { CharacterGender } from '../../character-config';

export const CHARACTER_MODEL_URLS: Record<CharacterGender, string> = {
  male: '/game/models/character-male.glb',
  female: '/game/models/character-female.glb',
};
export const CHARACTER_ANIMATIONS_URL = '/game/models/animations.glb';

export const CLIP_NAMES = [
  'Idle_Loop',
  'Walk_Loop',
  'Walk_Formal_Loop',
  'Jog_Fwd_Loop',
  'Jump_Start',
  'Sitting_Idle_Loop',
] as const;
export type ClipName = (typeof CLIP_NAMES)[number];
export type ClipSet = Record<ClipName, THREE.AnimationClip>;

export const BONE_NAMES = [
  'pelvis',
  'spine_01',
  'spine_02',
  'spine_03',
  'neck_01',
  'Head',
  'upperarm_l',
  'lowerarm_l',
  'hand_l',
  'upperarm_r',
  'lowerarm_r',
  'hand_r',
  'thigh_l',
  'calf_l',
  'thigh_r',
  'calf_r',
] as const;
export type BoneName = (typeof BONE_NAMES)[number];
export type BoneMap = Record<BoneName, THREE.Object3D>;

/** Mesh node names inside character-{gender}.glb */
export const HAIR_MESHES = ['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard', 'Hair_Long', 'Hair_Buns'] as const;
export type HairMesh = (typeof HAIR_MESHES)[number];

export function collectBones(root: THREE.Object3D): BoneMap | null {
  const out: Partial<BoneMap> = {};
  for (const name of BONE_NAMES) {
    const bone = root.getObjectByName(name);
    if (!bone) return null;
    out[name] = bone;
  }
  return out as BoneMap;
}

// Clips are shared per (animation file, character skeleton): the UAL pelvis rest position differs a
// few cm from the character's, so the pelvis translation track is shifted to the character's rest.
const clipCache = new WeakMap<THREE.Object3D, WeakMap<THREE.Object3D, ClipSet>>();

export function getCharacterClips(
  animations: THREE.AnimationClip[],
  animScene: THREE.Object3D,
  characterScene: THREE.Object3D,
): ClipSet | null {
  let perAnim = clipCache.get(animScene);
  if (!perAnim) {
    perAnim = new WeakMap();
    clipCache.set(animScene, perAnim);
  }
  const cached = perAnim.get(characterScene);
  if (cached) return cached;

  const animPelvis = animScene.getObjectByName('pelvis');
  const charPelvis = characterScene.getObjectByName('pelvis');
  if (!animPelvis || !charPelvis) return null;
  const delta = charPelvis.position.clone().sub(animPelvis.position);

  const set: Partial<ClipSet> = {};
  for (const name of CLIP_NAMES) {
    const src = animations.find((c) => c.name === name);
    if (!src) return null;
    const clip = src.clone();
    for (const track of clip.tracks) {
      if (track.name !== 'pelvis.position') continue;
      const v = track.values;
      for (let i = 0; i + 2 < v.length; i += 3) {
        v[i] += delta.x;
        v[i + 1] += delta.y;
        v[i + 2] += delta.z;
      }
    }
    set[name] = clip;
  }
  const result = set as ClipSet;
  perAnim.set(characterScene, result);
  return result;
}

// ─── Bone helpers (scratch objects; single-threaded render loop) ────────────────

const _qRoot = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qBlend = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();

/** Applies a world-space rotation `delta` to `bone` about its own pivot (keeps the parent unchanged). */
function applyWorldDelta(bone: THREE.Object3D, delta: THREE.Quaternion): void {
  const parent = bone.parent;
  if (!parent) return;
  parent.getWorldQuaternion(_qParent);
  _qParentInv.copy(_qParent).invert();
  // local' = inv(parentWorld) * delta * parentWorld * local
  bone.quaternion.premultiply(_qParentInv.multiply(delta).multiply(_qParent));
  bone.updateMatrixWorld(true);
}

/** Rotates `bone` by `angle` (rad) about `axis`, given in the space of `root` (the model). */
export function rotateBoneInModel(bone: THREE.Object3D, root: THREE.Object3D, axis: THREE.Vector3, angle: number): void {
  if (Math.abs(angle) < 1e-5) return;
  root.getWorldQuaternion(_qRoot);
  _axis.copy(axis).applyQuaternion(_qRoot).normalize();
  _qDelta.setFromAxisAngle(_axis, angle);
  applyWorldDelta(bone, _qDelta);
}

/**
 * Turns `bone` so the direction bone → `child` points along `dirModel` (model space),
 * blended by `weight` (0 = keep the animated pose).
 */
export function aimBone(
  bone: THREE.Object3D,
  child: THREE.Object3D,
  root: THREE.Object3D,
  dirModel: THREE.Vector3,
  weight: number,
): void {
  if (weight < 1e-3) return;
  bone.getWorldPosition(_a);
  child.getWorldPosition(_b);
  _b.sub(_a);
  if (_b.lengthSq() < 1e-10) return;
  _b.normalize();
  root.getWorldQuaternion(_qRoot);
  _dir.copy(dirModel).applyQuaternion(_qRoot).normalize();
  _qDelta.setFromUnitVectors(_b, _dir);
  if (weight < 1) _qDelta.copy(_qBlend.identity().slerp(_qDelta, weight));
  applyWorldDelta(bone, _qDelta);
}

/** Position of `obj` in the space of `root`. */
export function modelPosition(obj: THREE.Object3D, root: THREE.Object3D, target: THREE.Vector3): THREE.Vector3 {
  obj.getWorldPosition(target);
  return root.worldToLocal(target);
}

const _mBone = new THREE.Matrix4();
const _mRootInv = new THREE.Matrix4();

/**
 * Parents `obj` to `bone` so that, in the CURRENT pose, it sits at its own position/rotation
 * interpreted in `root` (model) space. It then follows the bone rigidly.
 */
export function attachRigid(bone: THREE.Object3D, root: THREE.Object3D, obj: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  _mRootInv.copy(root.matrixWorld).invert();
  _mBone.multiplyMatrices(_mRootInv, bone.matrixWorld).invert();
  obj.updateMatrix();
  obj.matrix.premultiply(_mBone);
  obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
  bone.add(obj);
}
