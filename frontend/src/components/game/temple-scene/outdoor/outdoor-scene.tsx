/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/outdoor-scene.tsx
 * @description Village pond, garden promenade and traditional playground with autonomous NPCs.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';
import { useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { POND, PLAYGROUND, STATIONS, STATION_IDS, RELEASE_POINT, SWIM_ENTRY, DUCK_COUNT, duckPosition, type OutdoorSnapshot, type StationId } from '@/lib/game-outdoor';
import { IncenseProp } from '../ritual/incense-prop';
import { FishingProp, ReleasedFish } from './fish-model';
import { CharacterModel } from '../../character-model';
import type { CharacterConfig, PlayerAction } from '../../character-config';
import { Block, BoxInstances } from '../primitives';
import type { LocalPlayerState } from '../player-state';
import { COMPOUND } from '../layout-data';
import { OUTDOOR_BENCHES, OUTDOOR_TREES, stationPose, swingAngle, contestOffset, swimmerTarget } from './geometry';
import { outdoorNow, type OutdoorRuntime } from './use-outdoor';

const GREEN = '#5a883d';
const GROUND = '#c7ac78';
const WOOD = '#91633b';
const NPC_COLORS = ['#416b94', '#bc644b', '#718c4b', '#a57aab', '#e0b657', '#6d9b98'];
const actionOf: Record<StationId, PlayerAction> = { tug: 'pull', stick: 'push', swing: 'swing', fish: 'fish' };
const flowers = Array.from({ length: 56 }, (_, i) => ({ position: [POND.maxX + 4.4 + (i % 2) * 0.25, 0.24, -15.5 + Math.floor(i / 2) * 1.15] as [number, number, number], size: [0.22, 0.25, 0.22] as [number, number, number] }));

/** Distance follows the avatar, so zooming the camera out never reveals distant labels. */
function NearbyLabel({ player, x, z, position, range = 8, children }: {
  player: RefObject<LocalPlayerState>; x: number; z: number;
  position: [number, number, number]; range?: number; children: React.ReactNode;
}) {
  const [near, setNear] = useState(false);
  useFrame(() => {
    const p = player.current;
    const next = Math.hypot(p.x - x, p.z - z) <= range;
    if (next !== near) setNear(next);
  });
  return near ? <Html position={position} center distanceFactor={12} occlude style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
    {children}
  </Html> : null;
}
function Sign({ x, z, player, children }: { x: number; z: number; player: RefObject<LocalPlayerState>; children: React.ReactNode }) {
  return <group position={[x, 0, z]}>
    <Block position={[0, 0.9, 0]} size={[0.12, 1.8, 0.12]} color={WOOD} />
    <NearbyLabel player={player} x={x} z={z} position={[0, 2, 0]}>
      <div data-outdoor-label className="whitespace-nowrap rounded-lg border-2 border-amber-800/60 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950 shadow">{children}</div>
    </NearbyLabel>
  </group>;
}

function Tree({ x, z }: { x: number; z: number }) {
  return <group position={[x, 0, z]}>
    <mesh position={[0, 1.2, 0]} castShadow><cylinderGeometry args={[0.18, 0.26, 2.4, 6]} /><meshStandardMaterial color="#6a4d32" /></mesh>
    <mesh position={[0, 3, 0]} castShadow><icosahedronGeometry args={[1.65, 0]} /><meshStandardMaterial color={GREEN} flatShading /></mesh>
    <mesh position={[0.55, 3.75, 0.25]} castShadow><icosahedronGeometry args={[1.1, 0]} /><meshStandardMaterial color="#83a94f" flatShading /></mesh>
  </group>;
}
export function DuckModel() {
  return <group>
    <mesh position={[0, 0.18, 0]} castShadow><sphereGeometry args={[0.28, 8, 6]} /><meshStandardMaterial color="#f5e6c2" /></mesh>
    <mesh position={[0, 0.4, 0.22]} castShadow><sphereGeometry args={[0.15, 8, 6]} /><meshStandardMaterial color="#f8f1db" /></mesh>
    <Block position={[0, 0.37, 0.39]} size={[0.17, 0.07, 0.16]} color="#db902d" />
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.105, 0.44, 0.3]}><sphereGeometry args={[0.025, 5, 4]} /><meshBasicMaterial color="#201c18" /></mesh>)}
  </group>;
}
export function ActivityProp({ action, runtime }: { action: PlayerAction; runtime?: RefObject<OutdoorRuntime> }) {
  if (action === 'incense') return <IncenseProp />;
  if (action === 'fish' || action === 'basket-fish') return <FishingProp key={action} runtime={runtime} storing={action === 'basket-fish'} />;
  if (action === 'catch-duck') return <group position={[0, 0.9, 0.4]} scale={0.7}><DuckModel /></group>;
  if (action === 'release') return <ReleasedFish />;
  return null;
}

function Duck({ id, runtime }: { id: number; runtime: RefObject<OutdoorRuntime> }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const now = outdoorNow(runtime.current) || Date.now();
    const p = duckPosition(id, now), next = duckPosition(id, now + 60);
    ref.current.visible = (runtime.current.snapshot?.ducks[id] ?? 0) <= now;
    ref.current.position.set(p.x, 0.06 + Math.sin(now / 300 + id) * 0.025, p.z);
    ref.current.rotation.y = Math.atan2(next.x - p.x, next.z - p.z);
  });
  return <group ref={ref}><DuckModel /></group>;
}
function Npc({ id, slot, runtime }: { id: StationId; slot: number; runtime: RefObject<OutdoorRuntime> }) {
  const ref = useRef<THREE.Group>(null);
  const [pose, setPose] = useState<PlayerAction>(actionOf[id]);
  const config: CharacterConfig = { gender: id === 'fish' ? 'male' : slot % 2 ? 'female' : 'male', age: id === 'fish' ? 'elder' : 'adult', outfit: 'casual', topColor: NPC_COLORS[slot % 6], bottomColor: '#34404f' };
  useFrame(({ camera }) => {
    if (!ref.current) return;
    const r = runtime.current, p = stationPose(id, slot, outdoorNow(r) || Date.now(), r.snapshot);
    ref.current.position.set(p.x, p.y, p.z); ref.current.rotation.y = p.rotY;
    ref.current.visible = Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < 35;
    const next = id === 'fish' && ((outdoorNow(r) / 1000 + slot * 3) % 16) > 13 ? 'basket-fish' : actionOf[id];
    if (pose !== next) setPose(next);
  });
  return <group ref={ref}><CharacterModel config={config} moving={false} action={pose} /><ActivityProp action={pose} /></group>;
}
function Swimmer({ runtime }: { runtime: RefObject<OutdoorRuntime> }) {
  const ref = useRef<THREE.Group>(null);
  const placed = useRef(false);
  const [catching, setCatching] = useState(false);
  useFrame((_, dt) => {
    const now = outdoorNow(runtime.current) || Date.now();
    if (!ref.current) return;
    const target = swimmerTarget(now);
    const p = ref.current.position;
    if (!placed.current) { p.set(target.x, -0.65, target.z); placed.current = true; }
    const dx = target.x - p.x, dz = target.z - p.z, distance = Math.hypot(dx, dz);
    const step = Math.min(distance, Math.min(dt, 0.05) * 2.2);
    if (distance > 0.01) { p.x += dx / distance * step; p.z += dz / distance * step; ref.current.rotation.y = Math.atan2(dx, dz); }
    // Keep a body-width gap from every visible duck, including while turning.
    for (let id = 0; id < DUCK_COUNT; id++) {
      if ((runtime.current.snapshot?.ducks[id] ?? 0) > now) continue;
      const d = duckPosition(id, now), x = p.x - d.x, z = p.z - d.z, gap = Math.hypot(x, z);
      if (gap < 0.9) { p.x = d.x + (gap > 0.001 ? x / gap : -1) * 0.9; p.z = d.z + (gap > 0.001 ? z / gap : 0) * 0.9; }
    }
    const active = (runtime.current.snapshot?.npcDuck.until ?? 0) > now;
    if (active !== catching) setCatching(active);
  });
  const action = catching ? 'catch-duck' : 'swim';
  return <group ref={ref}><CharacterModel config={{ gender: 'male', age: 'adult', outfit: 'casual', topColor: NPC_COLORS[0], bottomColor: '#34404f' }} moving action={action} /><ActivityProp action={action} /></group>;
}

function ReleaseNpc({ runtime }: { runtime: RefObject<OutdoorRuntime> }) {
  const ref = useRef<THREE.Group>(null);
  const [releasing, setReleasing] = useState(false);
  useFrame(() => {
    const phase = ((outdoorNow(runtime.current) || Date.now()) / 1000) % 20;
    const active = phase >= 6 && phase < 11;
    if (active !== releasing) setReleasing(active);
    if (ref.current) {
      // Stay on the outer edge of the deck, clear of the signpost and walking path.
      ref.current.position.set(RELEASE_POINT.x - 1, 0.19, RELEASE_POINT.z + 1);
      ref.current.rotation.y = -Math.PI / 2;
    }
  });
  return <group ref={ref}><CharacterModel config={{ gender: 'female', age: 'adult', outfit: 'casual', topColor: '#aa779d', bottomColor: '#334c52' }} moving={false} action={releasing ? 'release' : 'none'} /><ActivityProp action={releasing ? 'release' : 'none'} /></group>;
}
function ContestProp({ id, runtime, player }: { id: 'tug' | 'stick'; runtime: RefObject<OutdoorRuntime>; player: RefObject<LocalPlayerState> }) {
  const ref = useRef<THREE.Group>(null);
  const [winner, setWinner] = useState<number | null>(null);
  const s = STATIONS[id];
  useFrame(() => {
    const r = runtime.current, now = outdoorNow(r) || Date.now();
    if (ref.current) ref.current.position.x = s.x + contestOffset(id, now, r.snapshot);
    const previous = r.snapshot?.rounds[id].previous;
    const next = previous && now - previous.at < 6500 ? previous.winner : null;
    if (winner !== next) setWinner(next);
  });
  return <group>
    <group ref={ref} position={[s.x, 1.05, s.z]}>
      <Block position={[0, 0, 0]} size={[id === 'tug' ? 9 : 1.8, 0.08, 0.08]} color={id === 'tug' ? '#b78342' : '#6c4831'} />
      {id === 'tug' && <Block position={[0, -0.12, 0]} size={[0.1, 0.3, 0.06]} color="#c94f43" />}
    </group>
    {winner !== null && <NearbyLabel player={player} x={s.x} z={s.z} position={[s.x, 3.2, s.z]} range={12}>
      <div role="status" className="w-52 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3 py-2 text-center text-sm text-amber-950 shadow-lg">
        <strong>{id === 'tug' ? 'Đội' : 'Bên'} {winner === 0 ? 'xanh' : 'đỏ'} thắng!</strong>
        <p>Chúc mừng! Cảm ơn cả hai bên đã cùng vui chơi.</p>
      </div>
    </NearbyLabel>}
  </group>;
}
function Swing({ runtime }: { runtime: RefObject<OutdoorRuntime> }) {
  const pivot = useRef<THREE.Group>(null);
  const { x, z } = STATIONS.swing;
  useFrame(() => { if (pivot.current) {
    const goal = -swingAngle(runtime.current.snapshot, outdoorNow(runtime.current) || Date.now());
    pivot.current.rotation.x = goal;
  } });
  return <group position={[x, 0, z]}>
    {[-2, 2].map(dx => <group key={dx} position={[dx, 0, 0]}>
      <Block position={[0, 1.95, -0.6]} size={[0.18, 4, 0.18]} color="#8e9853" />
      <Block position={[0, 1.95, 0.6]} size={[0.18, 4, 0.18]} color="#9caa60" />
    </group>)}
    <Block position={[0, 3.8, 0]} size={[4.6, 0.22, 0.25]} color="#8d994e" />
    <group ref={pivot} position={[0, 3.8, 0]}>
      {[-0.9, 0.9].map(dx => <Block key={dx} position={[dx, -1.65, 0]} size={[0.055, 3.3, 0.055]} color="#bfa363" />)}
      <Block position={[0, -3.32, 0]} size={[2, 0.14, 0.8]} color={WOOD} />
    </group>
  </group>;
}
export function OutdoorScene({ runtime, snapshot, player }: { runtime: RefObject<OutdoorRuntime>; snapshot: OutdoorSnapshot | null; player: RefObject<LocalPlayerState> }) {
  const pondX = (POND.minX + POND.maxX) / 2;
  const playgroundX = (PLAYGROUND.minX + PLAYGROUND.maxX) / 2;
  const depth = COMPOUND.maxZ - COMPOUND.minZ;
  return <group>
    {/* Water lies above the ground plane; opaque blue hides submerged character limbs. */}
    <Block position={[pondX, 0, 0]} size={[15, 0.08, depth]} color="#438d91" castShadow={false} />
    {[-1, 1].map(side => <Block key={side} position={[pondX + side * 7.6, 0.04, 0]} size={[0.35, 0.15, depth]} color="#7c9c50" />)}
    <Block position={[playgroundX, 0.02, 0]} size={[20, 0.06, depth]} color={GROUND} />
    {/* Footpaths connect to the front road, never through the perimeter walls. */}
    {[POND.maxX + 1.6, PLAYGROUND.minX - 1.6].map(x => <Block key={x} position={[x, 0.04, 1.1]} size={[1.8, 0.04, depth + 2.2]} color="#d9c69c" castShadow={false} />)}
    {OUTDOOR_TREES.map((p, i) => <Tree key={i} {...p} />)}
    {OUTDOOR_BENCHES.map((b, i) => <group key={i} position={[b.x, 0, b.z]}>
      <Block position={[0, 0.5, 0]} size={[0.6, 0.15, 2]} color="#b8b5a4" />
      <Block position={[0.3, 0.9, 0]} size={[0.13, 0.7, 2]} color="#aaa798" />
      {[-0.65, 0.65].map(z => <Block key={z} position={[0, 0.22, z]} size={[0.4, 0.45, 0.2]} color="#8c8c81" />)}
    </group>)}
    <BoxInstances items={flowers.filter((_, i) => i % 2 === 0)} color="#e9b46d" castShadow={false} />
    <BoxInstances items={flowers.filter((_, i) => i % 2 !== 0)} color="#db8195" castShadow={false} />
    <Block position={[POND.maxX - 0.15, 0.1, -8.25]} size={[2.7, 0.18, 12]} color={WOOD} />
    <Block position={[RELEASE_POINT.x - 0.8, 0.1, RELEASE_POINT.z]} size={[3.6, 0.18, 3.2]} color={WOOD} />
    {[0, 1, 2].map(i => <Block key={i} position={[POND.maxX + 0.5 - i * 0.55, 0.08 - i * 0.04, SWIM_ENTRY.z]} size={[0.6, 0.12, 2.5]} color="#acae9b" />)}
    <Sign player={player} x={POND.maxX + 1.5} z={15}>AO LÀNG · Câu cá · Bơi · Bắt vịt</Sign>
    <Sign player={player} x={RELEASE_POINT.x + 1} z={RELEASE_POINT.z}>Phóng sinh</Sign>
    <Sign player={player} x={SWIM_ENTRY.x + 0.8} z={SWIM_ENTRY.z}>Lối xuống ao</Sign>
    {STATION_IDS.map(id => <Sign player={player} key={id} x={STATIONS[id].x + (id === 'fish' ? 1.5 : id === 'tug' ? 6 : 3.8)} z={STATIONS[id].z + (id === 'fish' ? 0 : 3.5)}>{STATIONS[id].label}</Sign>)}
    <Sign player={player} x={PLAYGROUND.minX + 1.5} z={15}>SÂN CHƠI DÂN GIAN</Sign>
    <Swing runtime={runtime} />
    <ReleaseNpc runtime={runtime} />
    <ContestProp player={player} id="tug" runtime={runtime} />
    <ContestProp player={player} id="stick" runtime={runtime} />
    <Block position={[STATIONS.tug.x, 0.05, STATIONS.tug.z]} size={[0.15, 0.04, 4]} color="#f6e8c5" castShadow={false} />
    <mesh position={[STATIONS.stick.x, 0.065, STATIONS.stick.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[2.8, 2.9, 40]} /><meshBasicMaterial color="#f6e8c5" />
    </mesh>
    {STATION_IDS.flatMap(id => (id === 'fish' ? [2] : Array.from({ length: STATIONS[id].capacity }, (_, slot) => slot)).map(slot =>
      !(snapshot?.seats[id] ?? []).some(p => p.slot === slot) ? <Npc key={`${id}-${slot}`} id={id} slot={slot} runtime={runtime} /> : null))}
    {Array.from({ length: DUCK_COUNT }, (_, id) => <Duck key={id} id={id} runtime={runtime} />)}
    <Swimmer runtime={runtime} />
  </group>;
}
