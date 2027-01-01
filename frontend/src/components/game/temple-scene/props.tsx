/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/props.tsx
 * @description Yard props: big tree, areca palms, bonsai pots, outer trees, stone basin with
 *              swimming koi + water jar, stone benches. (Shade-net trellis removed 2026-12-08 —
 *              it blocked the yard.)
 * @version 1.3.0
 * @updated 2027-01-01
 */
'use client';

import { useMemo, type RefObject } from 'react';
import * as THREE from 'three';
import {
  BASIN,
  BENCH_XS,
  BENCH_Z,
  BIG_TREE,
  BONSAI,
  COLORS,
  JAR,
  PALMS,
  wx,
  wz,
} from './layout-data';
import { Block, BoxInstances, type BoxInstance } from './primitives';
import { Foliage } from './foliage';
import type { LocalPlayerState } from './player-state';
import { KoiPond } from './ambient/koi-pond';

function Blob({ position, radius, color }: { position: [number, number, number]; radius: number; color: string }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <icosahedronGeometry args={[radius, 0]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

// ─── Big round tree (canopy spills over the front fence) ─────────────────────
const CANOPY: [number, number, number, number][] = [
  [0, 5.0, 0, 2.1],
  [1.3, 4.6, 0.6, 1.6],
  [-1.3, 4.5, 0.3, 1.6],
  [0.3, 4.4, 1.4, 1.5],
  [-0.2, 4.6, -1.3, 1.5],
  [0.2, 6.2, 0.1, 1.3],
];

export function BigTree({ player }: { player: RefObject<LocalPlayerState> }) {
  return (
    <group position={[BIG_TREE.x, 0, BIG_TREE.z]}>
      {[-0.35, 0, 0.35].map((lean) => (
        <mesh key={lean} position={[lean * 1.6, 1.9, 0]} rotation={[0, 0, -lean]} castShadow>
          <cylinderGeometry args={[0.1, 0.18, 4.0, 6]} />
          <meshStandardMaterial color={COLORS.trunk} flatShading />
        </mesh>
      ))}
      {CANOPY.map(([x, y, z, r], i) => (
        <Foliage key={i} position={[x, y, z]} radius={r} color={i % 2 ? COLORS.grass : '#357036'} player={player} />
      ))}
    </group>
  );
}

// ─── Areca palm ──────────────────────────────────────────────────────────────
function Palm({ x, z, height, seed }: { x: number; z: number; height: number; seed: number }) {
  const lean = ((seed % 3) - 1) * 0.04;
  return (
    <group position={[x, 0, z]} rotation={[lean, 0, lean]}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.13, height, 6]} />
        <meshStandardMaterial color={COLORS.palmTrunk} flatShading />
      </mesh>
      <mesh position={[0, height + 0.1, 0]}>
        <cylinderGeometry args={[0.13, 0.11, 0.6, 6]} />
        <meshStandardMaterial color={COLORS.grassLight} flatShading />
      </mesh>
      {Array.from({ length: 8 }, (_, k) => (
        <group key={k} position={[0, height + 0.3, 0]} rotation={[0, (k * Math.PI) / 4 + seed, 0]}>
          <group rotation={[0, 0, -0.45 - (k % 2) * 0.2]}>
            <mesh position={[1.05, 0, 0]} castShadow>
              <boxGeometry args={[2.1, 0.03, 0.42]} />
              <meshStandardMaterial color={k % 2 ? COLORS.grassLight : COLORS.grass} flatShading side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

export function Palms() {
  return (
    <>
      {PALMS.map(([x, z, h], i) => (
        <Palm key={i} x={x} z={z} height={h} seed={i} />
      ))}
    </>
  );
}

// ─── Bonsai pots ─────────────────────────────────────────────────────────────
export function Bonsais() {
  return (
    <>
      {BONSAI.map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.28, 0.4, 6]} />
            <meshStandardMaterial color={COLORS.potBlue} flatShading />
          </mesh>
          <Blob position={[-0.15, 0.75, 0]} radius={0.3} color={COLORS.grassDark} />
          <Blob position={[0.18, 0.95, 0.05]} radius={0.26} color={COLORS.grass} />
          <Blob position={[0, 1.15, -0.1]} radius={0.2} color={COLORS.grassLight} />
        </group>
      ))}
    </>
  );
}

// ─── Trees outside the compound (from the plan + a backdrop ring) ────────────
const OUTER_TREES: [number, number, number][] = [
  [wx(60), wz(14), 1.3],
  [wx(200), wz(10), 1.2],
  [wx(400), wz(14), 1.4],
  [wx(540), wz(20), 1.3],
  [wx(566), wz(200), 1.2],
  [wx(566), wz(480), 1.2],
  [wx(14), wz(260), 1.2],
  [wx(14), wz(560), 1.1],
  ...Array.from({ length: 18 }, (_, i): [number, number, number] => {
    const a = (i / 18) * Math.PI * 2;
    const r = 47 + (i % 3) * 4;
    return [Math.cos(a) * r, Math.sin(a) * r * 0.9 - 2, 2 + (i % 4) * 0.5];
  }),
];

export function OuterTrees({ player }: { player: RefObject<LocalPlayerState> }) {
  return (
    <>
      {OUTER_TREES.map(([x, z, r], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.18, 2.4, 5]} />
            <meshStandardMaterial color={COLORS.trunk} flatShading />
          </mesh>
          <Foliage position={[0, 2.4 + r, 0]} radius={r * 1.4} color={i % 2 ? COLORS.grass : COLORS.grassDark} player={player} />
        </group>
      ))}
    </>
  );
}

// ─── Stone basin with swimming koi + big water jar ───────────────────────────
const JAR_PROFILE = [
  new THREE.Vector2(0.001, 0),
  new THREE.Vector2(0.3, 0),
  new THREE.Vector2(0.5, 0.35),
  new THREE.Vector2(0.48, 0.7),
  new THREE.Vector2(0.34, 0.95),
  new THREE.Vector2(0.38, 1.02),
  new THREE.Vector2(0.33, 1.02),
];
const BASIN_RIM = 0.2;
const BASIN_FLOOR_Y = 0.3;
const WATER_Y = 0.62;

export function WaterBasin() {
  const { minX, maxX, minZ, maxZ, h } = BASIN;
  const jarGeo = useMemo(() => new THREE.LatheGeometry(JAR_PROFILE, 8), []);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const r = BASIN_RIM;
  return (
    <group>
      {/* floor block + four rim walls (open top so the koi are visible below the surface) */}
      <Block position={[cx, BASIN_FLOOR_Y / 2, cz]} size={[w, BASIN_FLOOR_Y, d]} color={COLORS.stone} />
      <Block position={[cx, h / 2, minZ + r / 2]} size={[w, h, r]} color={COLORS.stone} />
      <Block position={[cx, h / 2, maxZ - r / 2]} size={[w, h, r]} color={COLORS.stone} />
      <Block position={[minX + r / 2, h / 2, cz]} size={[r, h, d - 2 * r]} color={COLORS.stone} />
      <Block position={[maxX - r / 2, h / 2, cz]} size={[r, h, d - 2 * r]} color={COLORS.stone} />
      <mesh position={[cx, BASIN_FLOOR_Y + 0.002, cz]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w - 2 * r, d - 2 * r]} />
        <meshStandardMaterial color="#24404a" />
      </mesh>
      <KoiPond minX={minX + r} maxX={maxX - r} minZ={minZ + r} maxZ={maxZ - r} surfaceY={WATER_Y} count={8} />
      <mesh position={[cx, WATER_Y, cz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[w - 2 * r, d - 2 * r]} />
        <meshStandardMaterial color="#4a88cc" roughness={0.15} transparent opacity={0.38} depthWrite={false} />
      </mesh>
      {[
        [maxX - 0.6, minZ + 0.6],
        [maxX - 0.5, maxZ - 0.9],
      ].map(([lx, lz]) => (
        <mesh key={lz} position={[lx, WATER_Y + 0.01, lz]}>
          <cylinderGeometry args={[0.16, 0.16, 0.02, 6]} />
          <meshStandardMaterial color={COLORS.grass} flatShading />
        </mesh>
      ))}
      <mesh geometry={jarGeo} position={[JAR.x, 0, JAR.z]} castShadow>
        <meshStandardMaterial color={COLORS.jar} flatShading side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[JAR.x, 0.96, JAR.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.33, 8]} />
        <meshStandardMaterial color={COLORS.water} />
      </mesh>
    </group>
  );
}

// ─── Stone benches along the temple's south gable wall ───────────────────────
const BENCH_SLABS: BoxInstance[] = BENCH_XS.map((x) => ({ position: [x + 0.65, 0.42, BENCH_Z + 0.22], size: [1.3, 0.09, 0.45] }));
const BENCH_LEGS: BoxInstance[] = BENCH_XS.flatMap((x) => [
  { position: [x + 0.2, 0.19, BENCH_Z + 0.22] as [number, number, number], size: [0.18, 0.38, 0.35] as [number, number, number] },
  { position: [x + 1.1, 0.19, BENCH_Z + 0.22] as [number, number, number], size: [0.18, 0.38, 0.35] as [number, number, number] },
]);
const BENCH_BLOCKS: BoxInstance[] = BENCH_XS.map((x) => ({ position: [x + 1.4, 0.28, BENCH_Z + 0.22], size: [0.2, 0.56, 0.45] }));

export function Benches() {
  return (
    <>
      <BoxInstances items={BENCH_SLABS} color={COLORS.stone} />
      <BoxInstances items={BENCH_LEGS} color={COLORS.stoneDark} />
      <BoxInstances items={BENCH_BLOCKS} color={COLORS.brickDark} />
    </>
  );
}
