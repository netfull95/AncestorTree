/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/folk-scene.tsx
 * @description Kéo co, đẩy gậy and đánh đu props: rope with its red cloth, bamboo pole, win lines, ring,
 *              swing frame, the "Hò… dô!" call, dust underfoot, the cầm trịch and the winner bubble.
 * @version 1.1.0
 * @updated 2027-01-02
 */
'use client';
import { useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STATIONS, matchDecided, type OutdoorResult } from '@/lib/game-outdoor';
import { GRIP, folkClock } from '../../character/folk-clock';
import { Block } from '../primitives';
import type { LocalPlayerState } from '../player-state';
import { ContestLeader } from './contest-leader';
import { useFolkSound } from './folk-sound';
import { BEAT_MS, DRAG_MS, beatPhase, contestStage, heaveAt, strainAt, swingPhase, watchContest, type ContestId } from './folk-rhythm';
import { STICK_RING, SWING_LENGTH, SWING_SPAN, SWING_TOP, TUG_LINE, contestOffset, swingAngle } from './geometry';
import { NearbyLabel } from './nearby-label';
import { outdoorNow, type OutdoorRuntime } from './use-outdoor';

type SceneProps = { runtime: RefObject<OutdoorRuntime>; player: RefObject<LocalPlayerState> };
export const TEAM_COLORS = ['#3a72b0', '#c8493c'];
const LINE = '#f6e8c5';
const BAMBOO = '#a9a558';
const CONTESTS = [['tug', 'pull'], ['stick', 'push']] as const;
const AIRBORNE_MS = BEAT_MS * 0.5;
const PUFFS = 3; // per player

const matrix = new THREE.Matrix4();

/** Before everything else in the frame: hands, feet, rope and swing all read the same clock. */
function useFolkClock(runtime: RefObject<OutdoorRuntime>) {
  useFrame((_, dt) => {
    const r = runtime.current, now = outdoorNow(r) || Date.now(), { snapshot } = r;
    for (const [id, action] of CONTESTS) {
      if (snapshot) watchContest(r.contest[id], id, snapshot, now, r.holding, dt);
      const round = snapshot?.rounds[id], stage = contestStage(round, now, r.contest[id]), clock = folkClock[action];
      clock.strain = stage === 'play' ? strainAt(round, now) : 0;
      clock.heave = stage === 'drag' ? 1 : stage === 'play' ? Math.max(clock.strain * 0.85, heaveAt(beatPhase(round?.start ?? 0, now))) : 0;
    }
    folkClock.swing.angle = swingAngle(snapshot, now);
    folkClock.swing.phase = swingPhase(now);
  }, -1);
}

function Pole({ length, radius, color, x = 0, y = 0, z = 0, tilt = 0, flat }: { length: number; radius: number; color: string; x?: number; y?: number; z?: number; tilt?: number; flat?: boolean }) {
  return <mesh position={[x, y, z]} rotation={[tilt, 0, flat ? Math.PI / 2 : 0]} castShadow>
    <cylinderGeometry args={[radius, radius, length, 7]} /><meshStandardMaterial color={color} />
  </mesh>;
}

/** Kicked up behind the heels on every "dô!". */
function Dust({ id, runtime, player }: SceneProps & { id: ContestId }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { x, z, capacity } = STATIONS[id], count = capacity * PUFFS;
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const r = runtime.current, now = outdoorNow(r), round = r.snapshot?.rounds[id], view = r.contest[id];
    const stage = contestStage(round, now, view), since = now - view.seenAt;
    const age = stage === 'drag' ? since / DRAG_MS : (beatPhase(round?.start ?? 0, now) - 0.45) * BEAT_MS / AIRBORNE_MS;
    mesh.visible = (stage === 'play' || stage === 'drag') && age > 0 && age < 1 && Math.hypot(player.current.x - x, player.current.z - z) < 14;
    if (!mesh.visible) return;
    const size = Math.sin(Math.PI * Math.sqrt(age)) * 0.13 * view.share, offset = contestOffset(id, now, r.snapshot, view), teamSize = capacity / 2;
    for (let i = 0; i < count; i++) {
      const slot = Math.floor(i / PUFFS), side = slot < teamSize ? -1 : 1, spread = ((i * 0.618) % 1) - 0.5;
      const body = id === 'tug' ? 1.5 + (slot % 3) * 1.1 : 1;
      // kéo co digs in at the front foot, đẩy gậy at the back one
      const foot = body + (id === 'tug' ? -0.25 : 0.35);
      matrix.makeScale(size, size * 0.7, size).setPosition(x + offset + side * (foot + age * 0.25) + spread * 0.25, 0.1 + age * 0.16, z - GRIP.side + 0.12 + spread * 0.5);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} visible={false}>
    <icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color="#e4d3a6" transparent opacity={0.55} depthWrite={false} />
  </instancedMesh>;
}

/** The team's call, floating above the middle of the rope. */
function Call({ id, runtime, player }: SceneProps & { id: ContestId }) {
  const ref = useRef<HTMLDivElement>(null);
  const { x, z } = STATIONS[id];
  useFrame(() => {
    const el = ref.current;
    if (!el) return;
    const r = runtime.current, now = outdoorNow(r), round = r.snapshot?.rounds[id];
    const phase = beatPhase(round?.start ?? 0, now), go = phase >= 0.5, playing = contestStage(round, now, r.contest[id]) === 'play';
    const text = go ? 'DÔ!' : 'Hò…';
    if (el.textContent !== text) el.textContent = text;
    const t = go ? (phase - 0.5) * 2 : phase * 2;
    el.style.opacity = playing ? String(go ? 1 - Math.max(0, t - 0.5) * 2 : Math.min(1, t * 3) * 0.85) : '0';
    el.style.transform = `scale(${go ? 1.55 - Math.min(1, t * 4) * 0.25 : 0.8 + t * 0.2})`;
  });
  return <NearbyLabel player={player} x={x} z={z} range={12} position={[0, 2.25, 0]} fixedSize>
    <div ref={ref} aria-hidden="true" className="whitespace-nowrap text-2xl font-black text-amber-50 [text-shadow:0_0_3px_#7c2d12,0_2px_0_#7c2d12,0_0_8px_#7c2d12]" />
  </NearbyLabel>;
}

function Contest({ id, runtime, player }: SceneProps & { id: ContestId }) {
  const ref = useRef<THREE.Group>(null), cloth = useRef<THREE.Group>(null), call = useRef<THREE.Group>(null);
  const [news, setNews] = useState<OutdoorResult | null>(null);
  const s = STATIONS[id];
  useFrame(() => {
    const r = runtime.current, now = outdoorNow(r) || Date.now(), view = r.contest[id];
    const x = s.x + contestOffset(id, now, r.snapshot, view);
    if (ref.current) {
      if (cloth.current) cloth.current.rotation.z = THREE.MathUtils.clamp((ref.current.position.x - x) * 14, -0.7, 0.7) * 0.3 + cloth.current.rotation.z * 0.7 + Math.sin(now / 260) * 0.01;
      ref.current.position.x = x;
    }
    if (call.current) call.current.position.x = x;
    // Announced once the rope is over the line, so picture and words agree. Players read their own result
    // on the bar and get the bubble when they step back: close up, the two would cover each other.
    const previous = r.snapshot?.rounds[id].previous, since = now - view.seenAt;
    const next = previous && since > DRAG_MS && since < 6500 && (r.finale ?? r.snapshot?.self)?.station !== id ? previous : null;
    if (news?.at !== next?.at) setNews(next);
  });
  return <group>
    <group ref={ref} position={[s.x, GRIP[id === 'tug' ? 'rope' : 'pole'], s.z]}>
      {id === 'tug' ? <>
        <Pole flat length={8.6} radius={0.035} color="#c89b57" />
        {[-4.3, 4.3].map(x => <mesh key={x} position={[x, 0, 0]}><sphereGeometry args={[0.08, 7, 6]} /><meshStandardMaterial color="#b3823f" /></mesh>)}
        <Pole flat length={0.16} radius={0.055} color="#d3322a" />
        <group ref={cloth}><Block position={[0, -0.25, 0]} size={[0.3, 0.42, 0.02]} color="#d3322a" /></group>
      </> : <>
        <Pole flat length={2.1} radius={0.036} color="#d8c07a" />
        {[-0.7, -0.35, 0.35, 0.7].map(x => <Pole key={x} flat x={x} length={0.03} radius={0.042} color="#a58a45" />)}
        <Pole flat length={0.14} radius={0.044} color="#d3322a" />
      </>}
    </group>
    {!news ? <group ref={call} position={[s.x, 0, s.z]}><Call id={id} runtime={runtime} player={player} /></group>
      : <NearbyLabel player={player} x={s.x} z={s.z} position={[s.x, 2.9, s.z]} range={12} fixedSize>
        <div role="status" className="w-52 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3 py-2 text-center text-sm text-amber-950 shadow-lg">
          <strong style={{ color: TEAM_COLORS[news.winner] }}>{id === 'tug' ? 'Đội' : 'Bên'} {news.winner === 0 ? 'xanh' : 'đỏ'} thắng{matchDecided(news) ? '' : ' keo này'}!</strong>
          {news.score && <p className="font-semibold">Xanh {news.score[0]} – {news.score[1]} Đỏ</p>}
          {matchDecided(news) && <p>Chúc mừng! Cảm ơn cả hai bên đã cùng vui chơi.</p>}
        </div>
      </NearbyLabel>}
    <Dust id={id} runtime={runtime} player={player} />
    <ContestLeader id={id} runtime={runtime} />
  </group>;
}

/** Bamboo frame, its legs crossing at the beam as at a village festival. */
const LEG_SPREAD = 1.1;
function Swing({ runtime }: { runtime: RefObject<OutdoorRuntime> }) {
  const pivot = useRef<THREE.Group>(null);
  const { x, z } = STATIONS.swing;
  useFrame(() => { if (pivot.current) pivot.current.rotation.x = -swingAngle(runtime.current.snapshot, outdoorNow(runtime.current) || Date.now()); });
  const legTilt = Math.atan(LEG_SPREAD / SWING_TOP), legLength = Math.hypot(LEG_SPREAD, SWING_TOP) + 0.5;
  return <group position={[x, 0, z]}>
    {[-SWING_SPAN, SWING_SPAN].flatMap(dx => [-1, 1].map(side => <Pole key={`${dx}${side}`} x={dx} y={legLength / 2 * Math.cos(legTilt)} z={side * (LEG_SPREAD - legLength / 2 * Math.sin(legTilt))}
      tilt={-side * legTilt} length={legLength} radius={0.075} color={side > 0 ? BAMBOO : '#98964c'} />))}
    <Pole flat y={SWING_TOP} length={SWING_SPAN * 2 + 0.6} radius={0.085} color={BAMBOO} />
    <group ref={pivot} position={[0, SWING_TOP, 0]}>
      {[-GRIP.swingX, GRIP.swingX].map(dx => <Pole key={dx} x={dx} y={-SWING_LENGTH / 2} length={SWING_LENGTH} radius={0.028} color="#c9b25f" />)}
      <Pole flat y={-SWING_LENGTH} length={GRIP.swingX * 2 + 0.16} radius={0.045} color={BAMBOO} />
      <Block position={[0, 0.045 - SWING_LENGTH, 0]} size={[0.56, 0.05, 1.7]} color="#91633b" />
    </group>
  </group>;
}

function Ring({ inner, outer, color, y }: { inner: number; outer: number; color: string; y: number }) {
  return <mesh position={[STATIONS.stick.x, y, STATIONS.stick.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <ringGeometry args={[inner, outer, 48]} /><meshStandardMaterial color={color} />
  </mesh>;
}

export function FolkGames({ runtime, player }: SceneProps) {
  useFolkClock(runtime);
  useFolkSound(runtime, player);
  const { tug, stick } = STATIONS;
  return <>
    <Swing runtime={runtime} />
    <Contest id="tug" runtime={runtime} player={player} />
    <Contest id="stick" runtime={runtime} player={player} />
    <Block position={[tug.x, 0.045, tug.z]} size={[0.1, 0.04, 2.6]} color={LINE} castShadow={false} />
    {[-1, 1].map((side, team) => <Block key={side} position={[tug.x + side * TUG_LINE, 0.045, tug.z]} size={[0.12, 0.04, 2.6]} color={TEAM_COLORS[team]} castShadow={false} />)}
    <Ring inner={0} outer={STICK_RING} color="#d8c08c" y={0.06} />
    <Ring inner={STICK_RING} outer={STICK_RING + 0.13} color="#fff6dc" y={0.065} />
    <Block position={[stick.x, 0.046, stick.z]} size={[0.07, 0.04, 1.2]} color={LINE} castShadow={false} />
  </>;
}
