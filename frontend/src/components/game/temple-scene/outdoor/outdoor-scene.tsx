/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/outdoor-scene.tsx
 * @description Village pond, garden promenade and traditional playground with autonomous NPCs.
 * @version 1.2.0
 * @updated 2027-01-01
 */
'use client';
import { useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { POND, PLAYGROUND, STATIONS, STATION_IDS, RELEASE_POINT, SWIM_ENTRY, DUCK_COUNT, duckPosition, type OutdoorSnapshot, type StationId } from '@/lib/game-outdoor';
import { IncenseProp } from '../ritual/incense-prop';
import { FishingProp, ReleasedFish } from './fish-model';
import { CharacterModel } from '../../character-model';
import type { CharacterConfig, PlayerAction } from '../../character-config';
import { Foliage } from '../foliage';
import { Block, BoxInstances } from '../primitives';
import type { LocalPlayerState } from '../player-state';
import { COMPOUND } from '../layout-data';
import { EFFORT } from '../../character/folk-clock';
import { contestEffort, contestStage, strainAt, teamOf } from './folk-rhythm';
import { FolkGames, TEAM_COLORS } from './folk-scene';
import { OUTDOOR_BENCHES, OUTDOOR_TREES, stationPose, swimmerTarget } from './geometry';
import { NearbyLabel } from './nearby-label';
import { outdoorNow, type OutdoorRuntime } from './use-outdoor';

const GREEN = '#5a883d';
const GROUND = '#c7ac78';
const WOOD = '#91633b';
const NPC_COLORS = ['#416b94', '#bc644b', '#718c4b', '#a57aab', '#e0b657', '#6d9b98'];
const actionOf: Record<StationId, PlayerAction> = { tug: 'pull', stick: 'push', swing: 'swing', fish: 'fish' };
const flowers = Array.from({ length: 56 }, (_, i) => ({ position: [POND.maxX + 4.4 + (i % 2) * 0.25, 0.24, -15.5 + Math.floor(i / 2) * 1.15] as [number, number, number], size: [0.22, 0.25, 0.22] as [number, number, number] }));

function Sign({ x, z, player, children }: { x: number; z: number; player: RefObject<LocalPlayerState>; children: React.ReactNode }) {
  return <group position={[x, 0, z]}>
    <Block position={[0, 0.9, 0]} size={[0.12, 1.8, 0.12]} color={WOOD} />
    <NearbyLabel player={player} x={x} z={z} position={[0, 2, 0]} untilPlaying>
      <div data-outdoor-label className="whitespace-nowrap rounded-lg border-2 border-amber-800/60 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950 shadow">{children}</div>
    </NearbyLabel>
  </group>;
}

function Tree({ x, z, player }: { x: number; z: number; player: RefObject<LocalPlayerState> }) {
  return <group position={[x, 0, z]}>
    <mesh position={[0, 1.2, 0]} castShadow><cylinderGeometry args={[0.18, 0.26, 2.4, 6]} /><meshStandardMaterial color="#6a4d32" /></mesh>
    <Foliage position={[0, 3, 0]} radius={1.65} color={GREEN} player={player} />
    <Foliage position={[0.55, 3.75, 0.25]} radius={1.1} color="#83a94f" player={player} />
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
export function ActivityProp({ action, age, runtime }: { action: PlayerAction; age?: CharacterConfig['age']; runtime?: RefObject<OutdoorRuntime> }) {
  if (action === 'incense') return <IncenseProp />;
  if (action === 'fish' || action === 'basket-fish') return <FishingProp age={age} runtime={runtime} storing={action === 'basket-fish'} />;
  if (action === 'catch-duck') return <group position={[0, 0.9, 0.4]} scale={0.7}><DuckModel /></group>;
  if (action === 'release') return <ReleasedFish runtime={runtime} />;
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
  const [effort, setEffort] = useState<number>(EFFORT.steady);
  const contest = id === 'tug' || id === 'stick' ? id : null;
  const config: CharacterConfig = { gender: id === 'fish' ? 'male' : slot % 2 ? 'female' : 'male', age: id === 'fish' ? 'elder' : 'adult', outfit: 'casual', topColor: contest ? TEAM_COLORS[teamOf(contest, slot)] : NPC_COLORS[slot % 6], bottomColor: '#34404f' };
  useFrame(({ camera }) => {
    if (!ref.current) return;
    const r = runtime.current, now = outdoorNow(r) || Date.now(), view = contest ? r.contest[contest] : undefined;
    const p = stationPose(id, slot, now, r.snapshot, view);
    ref.current.position.set(p.x, p.y, p.z); ref.current.rotation.y = p.rotY;
    ref.current.visible = Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < 35;
    if (contest && view) {
      const round = r.snapshot?.rounds[contest], stage = contestStage(round, now, view);
      // Whoever just played here is still celebrating in this place.
      if ((stage === 'drag' || stage === 'party') && view.vacated.includes(slot)) ref.current.visible = false;
      const next = contestEffort(stage, round?.previous?.winner === teamOf(contest, slot), strainAt(round, now));
      if (effort !== next) setEffort(next);
    }
    const next = id === 'fish' && ((outdoorNow(r) / 1000 + slot * 3) % 16) > 13 ? 'basket-fish' : actionOf[id];
    if (pose !== next) setPose(next);
  });
  return <group ref={ref}><CharacterModel config={config} moving={false} speed={effort} action={pose} /><ActivityProp action={pose} age={config.age} /></group>;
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
    {OUTDOOR_TREES.map((p, i) => <Tree key={i} {...p} player={player} />)}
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
    {/* Phóng sinh: beside the deck, clear of the chase camera behind whoever releases a fish. */}
    <Sign player={player} x={RELEASE_POINT.x + 1} z={RELEASE_POINT.z - 2.6}>Phóng sinh</Sign>
    <Sign player={player} x={SWIM_ENTRY.x + 0.8} z={SWIM_ENTRY.z}>Lối xuống ao</Sign>
    {/* Câu cá: at the end of the dock, clear of the chase camera behind the four anglers. */}
    {STATION_IDS.map(id => <Sign player={player} key={id} x={STATIONS[id].x + (id === 'fish' ? 1.5 : id === 'tug' ? 6 : 3.8)} z={STATIONS[id].z + (id === 'fish' ? 6.2 : 3.5)}>{STATIONS[id].label}</Sign>)}
    <Sign player={player} x={PLAYGROUND.minX + 1.5} z={15}>SÂN CHƠI DÂN GIAN</Sign>
    <FolkGames runtime={runtime} player={player} />
    <ReleaseNpc runtime={runtime} />
    {STATION_IDS.flatMap(id => (id === 'fish' ? [2] : Array.from({ length: STATIONS[id].capacity }, (_, slot) => slot)).map(slot =>
      !(snapshot?.seats[id] ?? []).some(p => p.slot === slot) ? <Npc key={`${id}-${slot}`} id={id} slot={slot} runtime={runtime} /> : null))}
    {Array.from({ length: DUCK_COUNT }, (_, id) => <Duck key={id} id={id} runtime={runtime} />)}
    <Swimmer runtime={runtime} />
  </group>;
}
