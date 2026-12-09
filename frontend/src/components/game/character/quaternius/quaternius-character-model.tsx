/**
 * @project AncestorTree
 * @file src/components/game/character/quaternius/quaternius-character-model.tsx
 * @description 3D player / NPC character built from CharacterConfig on the Quaternius CC0 rig
 *              (public/game/models, see LICENSE-quaternius.txt). Each instance clones the shared
 *              GLTF with its own skeleton (SkeletonUtils) and recolours per-instance material
 *              clones (shirt / trousers / hair). Ao dai, khan dong and the elder cane are procedural
 *              extras (character/character-accessories.ts).
 *              Animation: AnimationMixer clips (idle, walk / formal walk, jog, jump, sit) blended
 *              by smoothed weights in useFrame (no React state per frame); wave, greet (bow with
 *              clasped hands) and the elder stoop are procedural bone layers applied after the mixer.
 *              Origin at the feet, facing +Z, height = AGE_PROPORTIONS[age].height; in 'sit' the
 *              thighs rest on the origin (the controller lifts the model to the seat height).
 * @archived Archived 2026-12-08 — kept for reuse at user's request, do not delete until the user says so.
 *           Not used by default (the game uses the procedural character-model.tsx); nothing preloads
 *           the GLBs in public/game/models unless QuaterniusCharacterModel is rendered.
 * @version 2.0.1
 * @updated 2026-12-08
 */
'use client';

import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  AGE_PROPORTIONS,
  AO_DAI_COLORS,
  type CharacterConfig,
  type CharacterModelProps,
  type PlayerAction,
} from '../../character-config';
import { EMOTE_DURATION } from '../character-actions';
import { createAccessories, type CharacterAccessories, type RigMetrics } from './character-accessories';
import {
  CHARACTER_ANIMATIONS_URL,
  CHARACTER_MODEL_URLS,
  CLIP_NAMES,
  HAIR_MESHES,
  aimBone,
  collectBones,
  getCharacterClips,
  modelPosition,
  rotateBoneInModel,
  type BoneMap,
  type ClipName,
  type HairMesh,
} from './quaternius-rig';
import { FIXED_COLORS, shade } from '../shared-assets';

/**
 * Starts loading the Quaternius GLBs. Not called anywhere by default (archived): call it only
 * when this model is actually rendered, so the default game never downloads the GLBs.
 */
export function preloadQuaterniusCharacter(): void {
  useGLTF.preload([CHARACTER_MODEL_URLS.male, CHARACTER_MODEL_URLS.female, CHARACTER_ANIMATIONS_URL], false, false);
}

const RECOLOURED = ['Top', 'Sleeve', 'Bottom', 'Hair', 'Skin', 'Shoes', 'Face'] as const;
type RecolouredMaterial = (typeof RECOLOURED)[number];

const WHITE_TROUSERS = FIXED_COLORS.whitePants;
const SKIN = '#d9a585';
const SHOES = '#3a2c24';
/** Brightens the (tanned) Quaternius face texture towards the 2D sheet's skin tone. */
const FACE_TINT = new THREE.Color(1.2, 1.12, 1.06);
const AXIS_X = new THREE.Vector3(1, 0, 0);
/** Thigh half-thickness (m, unscaled): in 'sit' the underside of the thighs rests on the origin. */
const THIGH_HALF = 0.085;
const CHILD_HEAD_SCALE = 1.28;

const RATE = { move: 8, jump: 18, sit: 14, emote: 9 } as const;

function hairFor(config: CharacterConfig): HairMesh[] {
  const khan = config.outfit === 'aodai' && config.gender === 'male' && (config.age === 'adult' || config.age === 'elder');
  if (config.gender === 'male') {
    if (config.age === 'elder') return ['Hair_Buzzed', 'Hair_Beard'];
    if (config.age === 'child' || khan) return ['Hair_Buzzed'];
    return ['Hair_SimpleParted'];
  }
  return config.age === 'youth' ? ['Hair_Long'] : ['Hair_Buns'];
}

interface Rig {
  scene: THREE.Object3D;
  bones: BoneMap;
  mixer: THREE.AnimationMixer;
  actions: Record<ClipName, THREE.AnimationAction>;
  materials: Record<RecolouredMaterial, THREE.MeshStandardMaterial | null>;
  ownedMaterials: THREE.Material[];
  hair: Partial<Record<HairMesh, THREE.Object3D>>;
  metrics: RigMetrics;
  /** pelvis position (model space) in the sitting clip */
  sitPelvis: THREE.Vector3;
  /** clip whose first frame is the reference pose for attaching accessories */
  idleClip: THREE.AnimationClip;
}

/**
 * Poses the clone at the first frame of `clip` and runs `fn` in that pose (used to measure poses
 * and attach accessories). Stopping the temporary mixer restores the previous pose.
 */
function withPose<T>(scene: THREE.Object3D, clip: THREE.AnimationClip, fn: () => T): T {
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  mixer.update(0);
  scene.updateMatrixWorld(true);
  const result = fn();
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  scene.updateMatrixWorld(true);
  return result;
}

function buildRig(source: THREE.Object3D, animScene: THREE.Object3D, animations: THREE.AnimationClip[]): Rig | null {
  const clips = getCharacterClips(animations, animScene, source);
  if (!clips) return null;
  const scene = cloneSkinned(source);
  const bones = collectBones(scene);
  if (!bones) return null;

  // Per-instance material clones (the textures stay shared with the GLTF cache)
  const cloned = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const materials: Record<RecolouredMaterial, THREE.MeshStandardMaterial | null> = {
    Top: null,
    Sleeve: null,
    Bottom: null,
    Hair: null,
    Skin: null,
    Shoes: null,
    Face: null,
  };
  const hair: Partial<Record<HairMesh, THREE.Object3D>> = {};
  const head: { box: THREE.Box3 | null } = { box: null };
  scene.traverse((obj) => {
    if ((HAIR_MESHES as readonly string[]).includes(obj.name)) hair[obj.name as HairMesh] = obj;
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = false;
    if (obj.name === 'HeadMesh') {
      obj.geometry.computeBoundingBox();
      head.box = obj.geometry.boundingBox;
    }
    const src = obj.material;
    if (!(src instanceof THREE.MeshStandardMaterial)) return;
    let mat = cloned.get(src);
    if (!mat) {
      mat = src.clone();
      cloned.set(src, mat);
      if ((RECOLOURED as readonly string[]).includes(mat.name)) materials[mat.name as RecolouredMaterial] = mat;
    }
    obj.material = mat;
  });
  const box = head.box;
  if (!box) return null;

  // Measure the sitting pose, then the idle pose (accessories are attached in the idle pose)
  const tmp = new THREE.Vector3();
  const sitPelvis = withPose(scene, clips.Sitting_Idle_Loop, () => modelPosition(bones.pelvis, scene, new THREE.Vector3()));
  const metrics: RigMetrics = withPose(scene, clips.Idle_Loop, () => ({
    headTop: box.max.y,
    headWidth: box.max.x - box.min.x,
    headZ: (box.max.z + box.min.z) / 2,
    hipWidth: Math.abs(modelPosition(bones.thigh_l, scene, tmp).x - modelPosition(bones.thigh_r, scene, tmp).x),
    pelvisY: modelPosition(bones.pelvis, scene, tmp).y,
    kneeY: (modelPosition(bones.calf_l, scene, tmp).y + modelPosition(bones.calf_r, scene, tmp).y) / 2,
    neck: modelPosition(bones.neck_01, scene, new THREE.Vector3()),
    handL: modelPosition(bones.hand_l, scene, new THREE.Vector3()),
  }));

  const mixer = new THREE.AnimationMixer(scene);
  const actions = {} as Record<ClipName, THREE.AnimationAction>;
  for (const name of CLIP_NAMES) {
    const action = mixer.clipAction(clips[name]);
    if (name === 'Jump_Start') {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    action.setEffectiveWeight(name === 'Idle_Loop' ? 1 : 0);
    actions[name] = action;
  }
  // Locomotion phases are driven manually (walk and jog stay in step while blending)
  for (const name of ['Walk_Loop', 'Walk_Formal_Loop', 'Jog_Fwd_Loop'] as const) actions[name].timeScale = 0;

  return { scene, bones, mixer, actions, materials, ownedMaterials: [...cloned.values()], hair, metrics, sitPelvis, idleClip: clips.Idle_Loop };
}

type AnimState = ReturnType<typeof createAnimState>;

function createAnimState() {
  return {
    action: 'none' as PlayerAction,
    actionTime: 0,
    time: 0,
    phase: 0,
    move: 0,
    jog: 0,
    jump: 0,
    sit: 0,
    wave: 0,
    greet: 0,
  };
}

const smoothTo = (v: number, goal: number, rate: number, dt: number) => v + (goal - v) * (1 - Math.exp(-rate * dt));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Model-space aim directions (character faces +Z, its left hand is on +X)
const GREET_UPPER_L = new THREE.Vector3(0.28, -0.8, 0.5);
const GREET_UPPER_R = new THREE.Vector3(-0.28, -0.8, 0.5);
const GREET_LOWER_L = new THREE.Vector3(-0.78, 0.32, 0.55);
const GREET_LOWER_R = new THREE.Vector3(0.78, 0.32, 0.55);
const WAVE_UPPER = new THREE.Vector3(-0.6, 0.78, 0.18);
const _waveLower = new THREE.Vector3();

function applyAppearance(rig: Rig, top: string, bottom: string, hairColor: string, hair: string[]): void {
  rig.materials.Top?.color.set(top);
  rig.materials.Sleeve?.color.set(shade(top, 0.94));
  rig.materials.Bottom?.color.set(bottom);
  rig.materials.Hair?.color.set(hairColor);
  rig.materials.Skin?.color.set(SKIN);
  rig.materials.Shoes?.color.set(SHOES);
  rig.materials.Face?.color.copy(FACE_TINT);
  for (const name of HAIR_MESHES) {
    const obj = rig.hair[name];
    if (obj) obj.visible = hair.includes(name);
  }
}

function setHeadScale(rig: Rig, s: number): void {
  rig.bones.Head.scale.setScalar(s);
}

function attachAccessories(rig: Rig, config: CharacterConfig): CharacterAccessories {
  // Attach in the reference (idle, t=0) pose; the mixer overwrites the pose next frame
  rig.scene.position.set(0, 0, 0);
  return withPose(rig.scene, rig.idleClip, () => createAccessories(rig.scene, rig.bones, rig.metrics, config));
}

function startRig(rig: Rig): void {
  for (const name of CLIP_NAMES) rig.actions[name].play();
}

/** Stops the mixer and frees the GPU side of the per-instance materials (safe to restart). */
function stopRig(rig: Rig): void {
  rig.mixer.stopAllAction();
  for (const m of rig.ownedMaterials) m.dispose();
}

interface FrameInput {
  config: CharacterConfig;
  moving: boolean;
  speed: number;
  action: PlayerAction;
  scale: number;
}

/** Advances the mixer and applies the procedural layers (runs every frame, no React state). */
function stepRig(
  rig: Rig,
  a: AnimState,
  accessories: CharacterAccessories | null,
  { config, moving, speed, action, scale }: FrameInput,
  rawDelta: number,
): void {
  const stoop = AGE_PROPORTIONS[config.age].stoop;
  const dt = Math.min(rawDelta, 0.1);
  const { actions, bones, scene } = rig;
  a.time += dt;
  if (action !== a.action) {
    if (action === 'jump') actions.Jump_Start.reset().play();
    a.action = action;
    a.actionTime = 0;
  } else {
    a.actionTime += dt;
  }

  // ── weights ──
  const isElder = config.age === 'elder';
  a.move = smoothTo(a.move, moving ? 1 : 0, RATE.move, dt);
  a.jog = smoothTo(a.jog, isElder ? 0 : smoothstep(0.85, 1, speed), RATE.move, dt);
  a.jump = smoothTo(a.jump, action === 'jump' ? 1 : 0, RATE.jump, dt);
  a.sit = smoothTo(a.sit, action === 'sit' ? 1 : 0, RATE.sit, dt);
  a.wave = smoothTo(a.wave, action === 'wave' ? 1 : 0, RATE.emote, dt);
  a.greet = smoothTo(a.greet, action === 'greet' ? 1 : 0, RATE.emote, dt);
  const total = a.jump + a.sit;
  const special = Math.min(1, total);
  const rest = 1 - special;
  const jumpW = total > 0 ? (a.jump / total) * special : 0;
  const sitW = total > 0 ? (a.sit / total) * special : 0;
  const walkName = isElder || config.outfit === 'aodai' ? 'Walk_Formal_Loop' : 'Walk_Loop';
  const otherWalk = walkName === 'Walk_Loop' ? 'Walk_Formal_Loop' : 'Walk_Loop';
  const set = (name: ClipName, w: number) => {
    const act = actions[name];
    act.enabled = w > 1e-3;
    act.setEffectiveWeight(w);
  };
  set('Idle_Loop', rest * (1 - a.move));
  set(walkName, rest * a.move * (1 - a.jog));
  set(otherWalk, 0);
  set('Jog_Fwd_Loop', rest * a.move * a.jog);
  set('Jump_Start', jumpW);
  set('Sitting_Idle_Loop', sitW);

  // ── shared locomotion phase (cycles/s), smaller bodies step faster ──
  const cadence = 1 / Math.sqrt(scale);
  const walkClip = actions[walkName].getClip().duration;
  const jogClip = actions.Jog_Fwd_Loop.getClip().duration;
  const walkRate = (Math.max(0.3, speed) * 1.15 * cadence) / walkClip;
  const jogRate = (Math.max(0.3, speed) * 1.1 * cadence) / jogClip;
  a.phase = (a.phase + dt * (walkRate + (jogRate - walkRate) * a.jog)) % 1;
  actions[walkName].time = a.phase * walkClip;
  actions.Jog_Fwd_Loop.time = a.phase * jogClip;

  rig.mixer.update(dt);
  scene.position.set(-rig.sitPelvis.x * sitW, -(rig.sitPelvis.y - THIGH_HALF) * sitW, -rig.sitPelvis.z * sitW);
  scene.updateMatrixWorld(true);

  // ── procedural layers over the mixer pose ──
  if (a.greet > 1e-3) {
    const g = a.greet;
    aimBone(bones.upperarm_l, bones.lowerarm_l, scene, GREET_UPPER_L, g);
    aimBone(bones.lowerarm_l, bones.hand_l, scene, GREET_LOWER_L, g);
    aimBone(bones.upperarm_r, bones.lowerarm_r, scene, GREET_UPPER_R, g);
    aimBone(bones.lowerarm_r, bones.hand_r, scene, GREET_LOWER_R, g);
    // periodic bow so a held / repeated greet bows again
    const tc = (action === 'greet' ? a.actionTime : EMOTE_DURATION * 0.5) % EMOTE_DURATION;
    const bow = smoothstep(0.15, 0.55, tc) * (1 - smoothstep(1.25, 1.7, tc));
    const depth = isElder ? 0.16 : config.age === 'child' ? 0.36 : 0.3;
    rotateBoneInModel(bones.spine_01, scene, AXIS_X, depth * bow * g);
    rotateBoneInModel(bones.Head, scene, AXIS_X, 0.15 * bow * g);
  }
  if (a.wave > 1e-3) {
    const w = a.wave;
    aimBone(bones.upperarm_r, bones.lowerarm_r, scene, WAVE_UPPER, w);
    _waveLower.set(-0.12 + Math.sin(a.time * 9) * 0.5, 1, 0.25);
    aimBone(bones.lowerarm_r, bones.hand_r, scene, _waveLower, w);
  }
  if (stoop > 0) {
    rotateBoneInModel(bones.spine_02, scene, AXIS_X, stoop * (1 - sitW * 0.4));
    rotateBoneInModel(bones.neck_01, scene, AXIS_X, -stoop * 0.6);
  }
  accessories?.update({ sit: sitW });
}

function QuaterniusCharacter({ config, moving, speed = 1, action = 'none' }: CharacterModelProps) {
  const gltf = useGLTF(CHARACTER_MODEL_URLS[config.gender], false, false);
  const anims = useGLTF(CHARACTER_ANIMATIONS_URL, false, false);
  const rig = useMemo(() => buildRig(gltf.scene, anims.scene, anims.animations), [gltf, anims]);

  // Start the clips; stop + dispose per-instance resources when the clone is replaced / unmounted
  useEffect(() => {
    if (!rig) return;
    startRig(rig);
    return () => stopRig(rig);
  }, [rig]);

  // Colours + hair visibility (no re-clone needed)
  const isAoDai = config.outfit === 'aodai';
  const top = isAoDai ? AO_DAI_COLORS[config.gender] : config.topColor;
  const bottom = isAoDai ? WHITE_TROUSERS : config.bottomColor;
  const hairColor = config.age === 'elder' ? FIXED_COLORS.gray : FIXED_COLORS.hair;
  const hairKey = hairFor(config).join(',');
  useLayoutEffect(() => {
    if (rig) applyAppearance(rig, top, bottom, hairColor, hairKey.split(','));
  }, [rig, top, bottom, hairColor, hairKey]);

  // Age: head proportion for children (no scale tracks in the clips, so set once)
  useLayoutEffect(() => {
    if (rig) setHeadScale(rig, config.age === 'child' ? CHILD_HEAD_SCALE : 1);
  }, [rig, config.age]);

  // Accessories (ao dai, khan dong, cane) — rebuilt when the relevant config changes
  const accessories = useRef<CharacterAccessories | null>(null);
  const { gender, age, outfit } = config;
  useLayoutEffect(() => {
    if (!rig) return;
    const acc = attachAccessories(rig, { gender, age, outfit, topColor: '', bottomColor: '' });
    accessories.current = acc;
    return () => {
      acc.dispose();
      if (accessories.current === acc) accessories.current = null;
    };
  }, [rig, gender, age, outfit]);

  const scale = rig ? AGE_PROPORTIONS[config.age].height / rig.metrics.headTop : 1;
  const anim = useRef(createAnimState());

  useFrame((_, rawDelta) => {
    if (rig) stepRig(rig, anim.current, accessories.current, { config, moving, speed, action, scale }, rawDelta);
  });

  if (!rig) return <CharacterFallback config={config} />;
  return (
    <group scale={scale}>
      <primitive object={rig.scene} />
    </group>
  );
}

/** Simple capsule shown while the model loads (or if it fails to load). */
function CharacterFallback({ config }: { config: CharacterConfig }) {
  const h = AGE_PROPORTIONS[config.age].height;
  const r = h * 0.14;
  const color = config.outfit === 'aodai' ? AO_DAI_COLORS[config.gender] : config.topColor;
  return (
    <mesh position={[0, h / 2, 0]} castShadow>
      <capsuleGeometry args={[r, h - r * 2, 4, 10]} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

class ModelErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[CharacterModel] failed to load the character model', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function QuaterniusCharacterModel(props: CharacterModelProps) {
  const fallback = <CharacterFallback config={props.config} />;
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <QuaterniusCharacter {...props} />
      </Suspense>
    </ModelErrorBoundary>
  );
}
