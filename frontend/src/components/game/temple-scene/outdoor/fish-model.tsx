/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/fish-model.tsx
 * @description Fish, rod, line, float and basket. The player's prop follows the local fishing state, an
 *              NPC plays a short script. Character space: +Z is the pond, −X the right of the screen.
 * @version 2.0.0
 * @updated 2027-01-01
 */
'use client';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { POND } from '@/lib/game-outdoor';
import { DANGER_TENSION, FISH_SPECIES, type Catch, type FishId, type LocalFishing } from '@/lib/game-local-fishing';
import { AGE_PROPORTIONS, type CharacterAge } from '../../character-config';
import { createFishMaterial, fishAssets } from './fish-geometry';
import { FISH_SHAPES } from './fish-shapes';
import type { OutdoorRuntime } from './use-outdoor';

/** Pond surface below the dock the anglers stand on */
const WATER_Y = -0.1;
const DOCK_Y = 0.19;
/** Just past the end of the release deck */
const RELEASE_WATER_X = POND.maxX - 2.3;
/** Cast to the side: straight ahead would hide float and fish behind the angler's head */
const FLOAT = { x: -1.15, z: 4.4 };
const SHORE_Z = 2.3;
const ROD_JOINTS = 5;
const ROD_STEP = 0.42;
const LINE_PARTS = 9;
const DROPS = 12;
const UP = new THREE.Vector3(0, 1, 0);

/** Big fish look big without a shark filling a phone screen. */
const fishScale = ({ size }: Catch) => 0.52 + size / 260;
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** `agitation` 0 calm … 1 fighting for its life */
export function FishModel({ species, agitation }: { species: FishId; agitation?: RefObject<number> }) {
  const { material, swim } = useMemo(() => createFishMaterial(species), [species]);
  const beat = useRef(swim);
  useEffect(() => { beat.current = swim; return () => material.dispose(); }, [material, swim]);
  useFrame((_, dt) => {
    const wild = agitation?.current ?? 0;
    beat.current.time.value += Math.min(dt, 0.1) * (7 + wild * 17);
    beat.current.amount.value = 0.8 + wild * 1.4;
  });
  return <mesh geometry={fishAssets(species).geometry} material={material} castShadow />;
}

export function FishBasket({ runtime }: { runtime?: RefObject<OutdoorRuntime> }) {
  const [top, setTop] = useState<Catch[]>([]);
  useFrame(() => {
    const basket = runtime?.current.fishing?.basket;
    if (!basket) return;
    const next = basket.slice(-3);
    if (next.length !== top.length || next.some((fish, i) => fish !== top[i])) setTop(next);
  });
  return <group position={[0.62, 0.18, 0.1]}>
    <mesh castShadow><cylinderGeometry args={[0.26, 0.2, 0.34, 12, 1, true]} /><meshStandardMaterial color="#9e703b" side={THREE.DoubleSide} /></mesh>
    {[0, 1, 2, 3].map(i => <mesh key={i} position={[0, -0.12 + i * 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22 + i * 0.01, 0.012, 4, 12]} /><meshStandardMaterial color="#d1ac6e" /></mesh>)}
    <mesh position={[0, 0.26, 0]}><torusGeometry args={[0.23, 0.018, 5, 12, Math.PI]} /><meshStandardMaterial color="#b2864f" /></mesh>
    {top.map((fish, i) => <group key={i} position={[[-0.1, 0.1, 0][i], 0.1, [0, 0.03, -0.1][i]]} rotation={[Math.PI / 2 - 0.25, [0.5, -0.4, 1.4][i], 0]} scale={Math.min(0.55, fishScale(fish))}>
      <FishModel species={fish.id} />
    </group>)}
  </group>;
}

/** What the scene needs to know this frame, from the player's own state or the NPC script. */
interface FishingView {
  phase: LocalFishing['phase']; since: number; fish: Catch | null;
  progress: number; tension: number; running: boolean;
  /** 0..1 how deep a false bite pulls the float right now */
  nibble: number;
  /** Seconds until the bite */
  biteIn: number;
}
const nibbleDepth = (ms: number) => ms > 0 && ms < 420 ? Math.sin(ms / 420 * Math.PI) : 0;
function playerView(local: LocalFishing, now: number): FishingView {
  return { phase: local.phase, since: (now - local.phaseAt) / 1000, fish: local.hooked ?? local.landed,
    progress: local.player.progress, tension: local.tension, running: local.run === 'run',
    nibble: Math.max(0, ...local.nibbles.map(at => nibbleDepth(now - at))), biteIn: (local.player.biteAt - now) / 1000 };
}
/** 13 s with the rod, then the scene switches the NPC to storing for 3 s. */
function npcView(t: number, round: number, storing: boolean): FishingView {
  const { id, size } = FISH_SPECIES[round * 5 % FISH_SPECIES.length];
  const view: FishingView = { phase: 'storing', since: t, fish: { id, size: (size[0] + size[1]) / 2 }, progress: 0, tension: 0, running: false, nibble: 0, biteIn: 6 - t };
  if (storing) return view;
  if (t < 6) return { ...view, phase: 'wait', nibble: nibbleDepth((t - 3.5) * 1000) };
  if (t < 6.8) return { ...view, phase: 'bite', since: t - 6 };
  if (t < 11.6) { const running = (t - 6.8) % 2.4 > 1.5; return { ...view, phase: 'fight', since: t - 6.8, progress: (t - 6.8) / 4.8, tension: running ? 0.75 : 0.5, running }; }
  return { ...view, phase: 'landed', since: t - 11.6 };
}

export function FishingProp({ age = 'adult', runtime, storing = false }: { age?: CharacterAge; runtime?: RefObject<OutdoorRuntime>; storing?: boolean }) {
  /** The grip sits where the hands are, so it follows the angler's height */
  const tall = AGE_PROPORTIONS[age].height / AGE_PROPORTIONS.adult.height;
  const root = useRef<THREE.Group>(null), rod = useRef<THREE.Group>(null), tip = useRef<THREE.Object3D>(null);
  const joints = useRef<(THREE.Group | null)[]>([]), reel = useRef<THREE.Group>(null);
  const line = useRef<THREE.InstancedMesh>(null), lineColor = useRef<THREE.MeshBasicMaterial>(null);
  const float = useRef<THREE.Group>(null), alert = useRef<THREE.Group>(null);
  const fish = useRef<THREE.Group>(null), shade = useRef<THREE.Mesh>(null), shadeColor = useRef<THREE.MeshBasicMaterial>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]), drops = useRef<THREE.InstancedMesh>(null);
  const [species, setSpecies] = useState<FishId>('red-carp');
  const agitation = useRef(0);
  const anim = useRef({ clock: 0, script: 0, round: 0, storing: false, phase: 'idle' as FishingView['phase'], tension: 0, swimX: FLOAT.x, heading: -Math.PI / 2, fishZ: FLOAT.z,
    splashAt: -9, splashX: 0, splashZ: 0, splashPower: 0, nextSplash: 0 });
  const v = useRef({ tip: new THREE.Vector3(), end: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), caught: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), m: new THREE.Matrix4() });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1), a = anim.current, { tip: tipAt, end, a: from, b: to, caught, q, s, m } = v.current;
    if (!root.current || !rod.current || !tip.current || !line.current || !float.current || !alert.current || !fish.current || !shade.current || !drops.current) return;
    a.clock += dt; a.script += dt;
    if (a.storing !== storing) { if (!storing) a.round++; a.storing = storing; a.script = 0; }
    const local = runtime?.current.fishing;
    const view = local ? playerView(local, Date.now()) : npcView(a.script, a.round, storing);
    const { phase, since, progress } = view, fight = phase === 'fight';
    const scale = view.fish ? fishScale(view.fish) : 0.5;
    if (view.fish && view.fish.id !== species) setSpecies(view.fish.id);
    a.tension = damp(a.tension, fight ? view.tension : phase === 'bite' ? 0.15 : 0, 8, dt);
    agitation.current = damp(agitation.current, fight ? (view.running ? 1 : 0.45) : phase === 'landed' ? Math.max(0.1, 0.9 - since * 0.35) : 0.1, 6, dt);
    const splash = (x: number, z: number, power: number) => { a.splashAt = a.clock; a.splashX = x; a.splashZ = z; a.splashPower = power; };

    // ── rod: whips forward on the cast, leans back and bends with the tension ──
    const casting = phase === 'wait' && since < 0.55;
    const danger = a.tension > DANGER_TENSION;
    const pitch = casting ? 0.85 - Math.sin(ease(since / 0.55) * Math.PI) * 1.15 : phase === 'idle' || phase === 'landed' ? 0.5 : fight ? 0.62 - a.tension * 0.3 : 0.85;
    rod.current.visible = phase !== 'storing';
    rod.current.rotation.x = damp(rod.current.rotation.x, pitch + (danger ? Math.sin(a.clock * 55) * 0.02 : 0), casting ? 30 : 9, dt);
    rod.current.rotation.z = damp(rod.current.rotation.z, fight ? 0.2 - (a.swimX - FLOAT.x) * 0.12 : 0.2, 6, dt);
    const bend = (fight ? 0.15 + a.tension * 1.25 : view.nibble * 0.2) / ROD_JOINTS;
    joints.current.forEach((joint, i) => { if (joint) joint.rotation.x = damp(joint.rotation.x, bend * (0.5 + i * 0.25), 14, dt); });
    if (reel.current && fight && runtime?.current.holding !== false) reel.current.rotation.x -= dt * 9;
    tip.current.getWorldPosition(tipAt);
    root.current.worldToLocal(tipAt);

    // ── float: flies out, bobs, dips on false bites and goes under on the real one ──
    const flight = phase === 'wait' ? ease(since / 0.55) : 1;
    const afloat = phase === 'wait' || phase === 'bite';
    const sink = phase === 'bite' ? Math.min(0.24, since * 1.6) : view.nibble * 0.09;
    end.set(FLOAT.x, WATER_Y + 0.05 + Math.sin(a.clock * 2.4) * 0.012 - sink, FLOAT.z);
    if (flight < 1) { end.lerpVectors(tipAt, end, flight); end.y += Math.sin(flight * Math.PI) * 0.9; }
    float.current.visible = afloat;
    float.current.position.copy(end);
    float.current.rotation.set(view.nibble * 0.5, 0, Math.sin(a.clock * 1.9) * 0.08);
    alert.current.visible = phase === 'bite';
    alert.current.position.set(FLOAT.x, WATER_Y + 0.62 + Math.abs(Math.sin(a.clock * 9)) * 0.12, FLOAT.z);

    // ── the shadow circling in before the bite ──
    const prowl = phase === 'wait' ? ease((since - 0.9) / 0.8) : phase === 'bite' ? 1 : 0;
    shade.current.visible = prowl > 0;
    if (prowl > 0) {
      const near = phase === 'bite' ? 0 : Math.min(1, view.biteIn / 4), turn = a.clock * 0.9;
      const radius = (0.3 + near * 1.1 + scale * 0.3) * (1 - view.nibble * 0.5) * (phase === 'bite' ? 0.4 : 1);
      shade.current.position.set(FLOAT.x + Math.cos(turn) * radius, WATER_Y + 0.015, FLOAT.z + Math.sin(turn) * radius);
      shade.current.rotation.y = -turn + Math.sin(a.clock * 7) * 0.12;
      shade.current.scale.set(scale * 1.25, 0.001, scale);
      if (shadeColor.current) shadeColor.current.opacity = 0.42 * prowl;
    }

    // ── the fish: zigzags to the shore, leaps while running, then hangs beside the angler ──
    const flat = !!FISH_SHAPES[species].flat;
    // Clear of the head, yet the nose of a big one stays inside a portrait screen
    caught.set(Math.max(-0.5 - scale * 0.42, scale * 0.5 - 1.4), 1.25 + Math.max(0, scale - 0.9) * 0.7, 0.9);
    const shown = !!view.fish && view.fish.id === species && (fight || phase === 'landed' || phase === 'storing');
    fish.current.visible = shown;
    if (fight) {
      if (a.phase !== 'fight') { a.swimX = FLOAT.x; a.fishZ = FLOAT.z; }
      const beat = a.clock * (view.running ? 2.6 : 1.3), reach = view.running ? 0.6 : 0.35;
      const wantX = FLOAT.x - 0.1 + Math.sin(beat) * reach, before = a.swimX;
      a.swimX = damp(a.swimX, wantX, 5, dt);
      a.fishZ = damp(a.fishZ, THREE.MathUtils.lerp(FLOAT.z, SHORE_Z, progress) + (view.running ? 0.35 : 0), 4, dt);
      const aim = a.swimX > before ? 1.25 : -1.25;
      a.heading = damp(a.heading, view.running ? aim : Math.PI * Math.sign(aim) * 0.62, 7, dt);
      const leap = view.running ? Math.max(0, Math.sin(a.clock * 5.2)) : 0;
      fish.current.position.set(a.swimX, WATER_Y + 0.03 + leap * (0.28 + scale * 0.2), a.fishZ);
      fish.current.rotation.set(view.running ? -Math.cos(a.clock * 5.2) * 0.55 * Number(leap > 0) : 0, a.heading, flat ? Math.sin(a.clock * 3) * 0.3 : 0);
      if (a.clock >= a.nextSplash) { splash(a.swimX, a.fishZ, view.running ? 1 : 0.35); a.nextSplash = a.clock + (view.running ? 0.6 : 1.1); }
    } else if (phase === 'landed') {
      const t = ease(since / 0.65);
      from.set(a.swimX, WATER_Y, a.fishZ);
      fish.current.position.lerpVectors(from, caught, t);
      fish.current.position.y += Math.sin(t * Math.PI) * 0.8 + Math.sin(a.clock * 2) * 0.02;
      fish.current.rotation.set(flat ? -1.15 * t : -0.18, flat ? 0.25 : THREE.MathUtils.lerp(a.heading, -Math.PI / 2 + 0.25, t), Math.sin(a.clock * 3) * 0.05);
    } else if (phase === 'storing') {
      if (!local) a.swimX = FLOAT.x;
      const t = ease(since / 1.5);
      fish.current.position.lerpVectors(caught, to.set(0.62, 0.35, 0.1), t);
      fish.current.position.y += Math.sin(t * Math.PI) * 1.1;
      fish.current.rotation.set(t * Math.PI / 2, -Math.PI / 2 * (1 - t), 0);
    }
    fish.current.scale.setScalar(phase === 'storing' ? THREE.MathUtils.lerp(scale, Math.min(0.55, scale), ease(since / 1.5)) : scale);

    // ── line: slack it sags, tight it is straight, close to snapping it turns red ──
    line.current.visible = afloat || fight || phase === 'landed';
    if (line.current.visible) {
      if (fight || phase === 'landed') {
        end.set(0, 0, 0.47);
        fish.current.updateMatrix(); end.applyMatrix4(fish.current.matrix);
      }
      const sag = fight ? 0.5 * Math.max(0, 1 - a.tension * 2) : phase === 'landed' ? 0 : 0.35 * flight;
      from.copy(tipAt);
      for (let i = 0; i < LINE_PARTS; i++) {
        const t = (i + 1) / LINE_PARTS;
        to.lerpVectors(tipAt, end, t); to.y -= Math.sin(t * Math.PI) * sag;
        s.subVectors(to, from); const length = s.length();
        q.setFromUnitVectors(UP, s.divideScalar(length || 1));
        m.compose(from.add(to).multiplyScalar(0.5), q, s.set(1, length, 1));
        line.current.setMatrixAt(i, m); from.copy(to);
      }
      line.current.instanceMatrix.needsUpdate = true;
      lineColor.current?.color.set(danger ? '#ff4b35' : '#fffbea');
    }

    // ── water: drops on every splash, rings spreading from the float or the fish ──
    if (a.phase !== phase) {
      if (phase === 'bite') splash(FLOAT.x, FLOAT.z, 0.8);
      if (phase === 'landed') splash(a.swimX, a.fishZ, 1.3);
      a.phase = phase;
    }
    if (phase === 'wait' && since - dt < 0.55 && since >= 0.55) splash(FLOAT.x, FLOAT.z, 0.5);
    const wet = a.clock - a.splashAt;
    drops.current.visible = wet < 0.8;
    if (wet < 0.8) {
      for (let i = 0; i < DROPS; i++) {
        const angle = i * 2.4, out = (0.35 + i % 3 * 0.25) * a.splashPower, rise = (1.5 + i % 4 * 0.45) * (0.6 + a.splashPower * 0.5);
        to.set(a.splashX + Math.cos(angle) * out * wet, WATER_Y + rise * wet - 3.6 * wet * wet, a.splashZ + Math.sin(angle) * out * wet);
        m.compose(to, q.identity(), s.setScalar(to.y < WATER_Y ? 0 : (0.7 + i % 2 * 0.5) * (1 - wet * 0.8)));
        drops.current.setMatrixAt(i, m);
      }
      drops.current.instanceMatrix.needsUpdate = true;
    }
    rings.current.forEach((ring, i) => {
      if (!ring) return;
      const calm = phase === 'wait' && flight === 1;
      const t = calm && wet > 1.2 ? (a.clock / 2.6 + i * 0.5) % 1 : wet / 1.2 - i * 0.2;
      ring.visible = t > 0 && t < 1 && phase !== 'idle' && phase !== 'storing';
      const x = calm ? FLOAT.x : a.splashX, z = calm ? FLOAT.z : a.splashZ;
      ring.position.set(x, WATER_Y + 0.02, z);
      ring.scale.setScalar(0.15 + t * (calm && wet > 1.2 ? 0.35 : 0.8));
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * (calm && wet > 1.2 ? 0.35 : 0.75);
    });
  });

  // Each joint carries the next, so bending them all curves the rod
  const segment = (i: number): React.ReactNode =>
    <group ref={node => { joints.current[i] = node; }} position={[0, i ? ROD_STEP : 0, 0]}>
      <mesh position={[0, ROD_STEP / 2, 0]} castShadow><cylinderGeometry args={[0.03 - (i + 1) * 0.0046, 0.03 - i * 0.0046, ROD_STEP, 6]} /><meshStandardMaterial color={i % 2 ? '#8a6a35' : '#765b32'} /></mesh>
      {i === ROD_JOINTS - 1 ? <object3D ref={tip} position={[0, ROD_STEP, 0]} /> : segment(i + 1)}
    </group>;
  return <group ref={root}>
    <group ref={rod} position={[0, tall, 0.42 * tall]} rotation={[0.5, 0, 0.2]}>
      <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.036, 0.04, 0.34, 8]} /><meshStandardMaterial color="#3d2d1f" /></mesh>
      <group ref={reel} position={[-0.07, 0.12, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.07, 12]} /><meshStandardMaterial color="#8c9393" metalness={0.5} roughness={0.35} /></mesh>
        <mesh position={[-0.06, 0.05, 0]}><boxGeometry args={[0.02, 0.1, 0.02]} /><meshStandardMaterial color="#d8b25a" /></mesh>
      </group>
      {segment(0)}
    </group>
    <instancedMesh ref={line} args={[undefined, undefined, LINE_PARTS]} frustumCulled={false}><cylinderGeometry args={[0.008, 0.008, 1, 4]} /><meshBasicMaterial ref={lineColor} color="#fffbea" /></instancedMesh>
    <group ref={float}>
      <mesh position={[0, 0.05, 0]}><sphereGeometry args={[0.095, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e5402f" roughness={0.35} /></mesh>
      <mesh position={[0, 0.05, 0]}><sphereGeometry args={[0.095, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#fffdf5" roughness={0.35} /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.014, 0.014, 0.16, 6]} /><meshStandardMaterial color="#ffd23f" /></mesh>
    </group>
    <group ref={alert}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.075, 0.04, 0.32, 10]} /><meshBasicMaterial color="#ffd02e" /></mesh>
      <mesh position={[0, -0.06, 0]}><sphereGeometry args={[0.055, 10, 8]} /><meshBasicMaterial color="#ffd02e" /></mesh>
    </group>
    <mesh ref={shade} geometry={fishAssets(species).geometry}><meshBasicMaterial ref={shadeColor} color="#0d3437" transparent depthWrite={false} /></mesh>
    <group ref={fish} rotation-order="YXZ"><FishModel species={species} agitation={agitation} /></group>
    {[0, 1].map(i => <mesh key={i} ref={node => { rings.current[i] = node; }} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.88, 1, 28]} /><meshBasicMaterial color="#e9fbf8" transparent depthWrite={false} /></mesh>)}
    <instancedMesh ref={drops} args={[undefined, undefined, DROPS]} frustumCulled={false}><sphereGeometry args={[0.035, 6, 5]} /><meshBasicMaterial color="#e3f7f6" /></instancedMesh>
    <FishBasket runtime={runtime} />
  </group>;
}
/** Leaps from the hands over the deck, lands to the side of the angler's head and swims off. */
export function ReleasedFish({ runtime }: { runtime?: RefObject<OutdoorRuntime> }) {
  const ref = useRef<THREE.Group>(null), ring = useRef<THREE.Mesh>(null), elapsed = useRef(0), spot = useRef(new THREE.Vector3());
  const [released, setReleased] = useState<Catch>({ id: 'red-carp', size: 25 });
  const agitation = useRef(0.6);
  useFrame((_, dt) => {
    const t = elapsed.current += Math.min(dt, 0.1), next = runtime?.current.fishing?.released;
    if (next && next !== released) setReleased(next);
    if (!ref.current?.parent || !ring.current) return;
    const { x, y } = ref.current.parent.getWorldPosition(spot.current);
    // Whoever releases a fish faces the pond, so +Z runs from the deck to open water
    const entry = Math.max(1.6, x - RELEASE_WATER_X), water = DOCK_Y + WATER_Y - y;
    const leap = Math.min(1, Math.max(0, (t - 0.45) / 0.75)), swim = Math.max(0, t - 1.2);
    ref.current.position.set(-1.05 * leap - swim * 0.35, THREE.MathUtils.lerp(0.85, water, leap) + Math.sin(leap * Math.PI) * 0.75, THREE.MathUtils.lerp(0.5, entry, leap) + swim * 1.1);
    ref.current.rotation.set(leap > 0 && leap < 1 ? (leap - 0.5) * 1.6 : 0, -0.6 + Math.sin(t * 5) * 0.2 * Number(leap === 1), 0);
    ring.current.visible = swim > 0 && swim < 1;
    ring.current.position.set(-1.05, water + 0.02, entry);
    ring.current.scale.setScalar(0.2 + swim * 0.9);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - Math.min(1, swim));
  });
  return <>
    <group ref={ref} scale={fishScale(released)}><FishModel species={released.id} agitation={agitation} /></group>
    <mesh ref={ring} visible={false} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.85, 1, 28]} /><meshBasicMaterial color="#e9fbf8" transparent depthWrite={false} /></mesh>
  </>;
}
