/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/ritual-objects.tsx
 * @description Low-poly ritual objects on the altars: bát hương (incense bowl) with instanced
 *              incense sticks + glowing tips, đỉnh đồng (bronze censer), candles with flickering
 *              flames, vases with flowers, mâm ngũ quả (fruit tray), chén nước and the pair of
 *              hạc chầu (cranes on turtles). No shadows cast (the hall sits in the roof shadow).
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HALL_COLORS, OBJECTS, type Vec3 } from './altar-config';

// ─── Small helpers ───────────────────────────────────────────────────────────
interface CylProps {
  position: Vec3;
  /** Top radius */
  r: number;
  /** Bottom radius (defaults to r) */
  r2?: number;
  h: number;
  seg?: number;
  color: string;
  metal?: boolean;
  rotation?: Vec3;
}

/** Flat-shaded cylinder whose base sits at position.y. */
export function Cyl({ position, r, r2, h, seg = 8, color, metal = false, rotation }: CylProps) {
  return (
    <mesh position={[position[0], position[1] + h / 2, position[2]]} rotation={rotation}>
      <cylinderGeometry args={[r, r2 ?? r, h, seg]} />
      <meshStandardMaterial color={color} flatShading metalness={metal ? 0.55 : 0} roughness={metal ? 0.45 : 0.8} />
    </mesh>
  );
}

function Ball({ position, r, color, scale, detail = 0 }: { position: Vec3; r: number; color: string; scale?: Vec3; detail?: number }) {
  return (
    <mesh position={position} scale={scale}>
      <icosahedronGeometry args={[r, detail]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

// ─── Bát hương ───────────────────────────────────────────────────────────────
/** Bronze incense bowl (base at position.y); sticks are drawn by <IncenseSticks>. */
export function IncenseBurner({ position, scale = 1 }: { position: Vec3; scale?: number }) {
  const { r, h } = OBJECTS.burner;
  return (
    <group position={position} scale={scale}>
      <Cyl position={[0, 0, 0]} r={r * 0.7} r2={r * 0.75} h={0.04} color={HALL_COLORS.bronzeDark} metal />
      <Cyl position={[0, 0.04, 0]} r={r} r2={r * 0.72} h={h - 0.07} seg={10} color={HALL_COLORS.bronze} metal />
      <Cyl position={[0, h - 0.03, 0]} r={r * 1.06} h={0.03} seg={10} color={HALL_COLORS.gold} metal />
      <Cyl position={[0, h - 0.035, 0]} r={r * 0.95} h={0.03} seg={10} color={HALL_COLORS.ash} />
    </group>
  );
}

export interface StickSet {
  /** Base of the burner (same as IncenseBurner position). */
  position: Vec3;
  scale: number;
  count: number;
}

/** All incense sticks (one instanced draw) + their glowing tips (second draw). */
export function IncenseSticks({ sets }: { sets: StickSet[] }) {
  const sticks = useRef<THREE.InstancedMesh>(null);
  const tips = useRef<THREE.InstancedMesh>(null);
  const total = sets.reduce((n, s) => n + s.count, 0);
  useLayoutEffect(() => {
    const sm = sticks.current;
    const tm = tips.current;
    if (!sm || !tm) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    let i = 0;
    for (const set of sets) {
      const len = OBJECTS.incense.len * set.scale;
      const baseY = set.position[1] + (OBJECTS.burner.h - 0.03) * set.scale;
      for (let k = 0; k < set.count; k++) {
        // fan the sticks slightly along Z (rotation about X tilts the top toward ±Z)
        const u = set.count === 1 ? 0 : k / (set.count - 1) - 0.5;
        const lean = u * 0.45;
        e.set(lean, 0, 0);
        q.setFromEuler(e);
        const x = set.position[0] + (k % 2 ? 0.015 : -0.015) * set.scale;
        const z0 = set.position[2] + u * 0.06 * set.scale;
        p.set(x, baseY + Math.cos(lean) * len * 0.5, z0 + Math.sin(lean) * len * 0.5);
        sc.set(0.012, len, 0.012);
        m.compose(p, q, sc);
        sm.setMatrixAt(i, m);
        // glowing tip at the top end of the stick
        p.set(x, baseY + Math.cos(lean) * len, z0 + Math.sin(lean) * len);
        sc.set(0.022, 0.03, 0.022);
        m.compose(p, q, sc);
        tm.setMatrixAt(i, m);
        i++;
      }
    }
    sm.instanceMatrix.needsUpdate = true;
    tm.instanceMatrix.needsUpdate = true;
    sm.computeBoundingSphere();
    tm.computeBoundingSphere();
  }, [sets]);
  return (
    <group>
      <instancedMesh ref={sticks} args={[undefined, undefined, total]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={HALL_COLORS.incense} flatShading />
      </instancedMesh>
      <instancedMesh ref={tips} args={[undefined, undefined, total]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={HALL_COLORS.ember} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

// ─── Đỉnh đồng (tripod censer) ───────────────────────────────────────────────
export function Censer({ position }: { position: Vec3 }) {
  const { r, h } = OBJECTS.censer;
  const legH = h * 0.18;
  return (
    <group position={position}>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
        return <Cyl key={i} position={[Math.cos(a) * r * 0.6, 0, Math.sin(a) * r * 0.6]} r={0.018} r2={0.03} h={legH + 0.02} seg={5} color={HALL_COLORS.bronzeDark} metal />;
      })}
      <Cyl position={[0, legH, 0]} r={r} r2={r * 0.7} h={h * 0.34} seg={10} color={HALL_COLORS.bronze} metal />
      <Cyl position={[0, legH + h * 0.34, 0]} r={r * 1.08} h={0.025} seg={10} color={HALL_COLORS.gold} metal />
      {/* ear handles */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, legH + h * 0.4, s * r * 0.95]}>
          <boxGeometry args={[0.03, 0.09, 0.025]} />
          <meshStandardMaterial color={HALL_COLORS.bronzeDark} flatShading metalness={0.5} />
        </mesh>
      ))}
      {/* domed lid with a lion knob */}
      <Cyl position={[0, legH + h * 0.36, 0]} r={r * 0.25} r2={r * 0.95} h={h * 0.28} seg={10} color={HALL_COLORS.bronze} metal />
      <Ball position={[0, legH + h * 0.7, 0]} r={0.045} color={HALL_COLORS.gold} />
      <Cyl position={[0, legH + h * 0.74, 0]} r={0.01} r2={0.025} h={0.06} seg={5} color={HALL_COLORS.gold} metal />
    </group>
  );
}

// ─── Candle (chân nến + nến + flickering flame) ──────────────────────────────
export function Candle({ position, phase = 0 }: { position: Vec3; phase?: number }) {
  const { r, h, standH } = OBJECTS.candle;
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = flame.current;
    if (!m) return;
    const t = clock.getElapsedTime() + phase;
    const f = 1 + 0.18 * Math.sin(t * 13.1) + 0.1 * Math.sin(t * 23.7 + 1.3);
    m.scale.set(1 - (f - 1) * 0.4, f, 1 - (f - 1) * 0.4);
    m.rotation.z = Math.sin(t * 3.1) * 0.08;
  });
  const top = standH + h;
  return (
    <group position={position}>
      <Cyl position={[0, 0, 0]} r={0.05} r2={0.07} h={0.03} seg={8} color={HALL_COLORS.bronzeDark} metal />
      <Cyl position={[0, 0.03, 0]} r={0.015} h={standH - 0.05} seg={6} color={HALL_COLORS.bronze} metal />
      <Cyl position={[0, standH - 0.03, 0]} r={0.065} r2={0.04} h={0.03} seg={8} color={HALL_COLORS.gold} metal />
      <Cyl position={[0, standH, 0]} r={r} h={h} seg={8} color={HALL_COLORS.candle} />
      <mesh ref={flame} position={[0, top + 0.035, 0]}>
        <coneGeometry args={[0.018, 0.07, 5]} />
        <meshBasicMaterial color={HALL_COLORS.flame} toneMapped={false} />
      </mesh>
      <mesh position={[0, top + 0.02, 0]}>
        <icosahedronGeometry args={[0.012, 0]} />
        <meshBasicMaterial color={HALL_COLORS.flameCore} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ─── Vase with flowers ───────────────────────────────────────────────────────
const VASE_PROFILE = [
  [0.0, 0],
  [0.55, 0],
  [0.6, 0.06],
  [0.95, 0.35],
  [1.0, 0.5],
  [0.7, 0.75],
  [0.42, 0.85],
  [0.5, 0.97],
  [0.58, 1.0],
] as const;

const FLOWER_COLORS = ['#f4c430', '#e8486a', '#f7f0e0', '#f08a24', '#f4c430'];

export function Vase({ position, flip = false }: { position: Vec3; flip?: boolean }) {
  const { r, h } = OBJECTS.vase;
  const geom = useMemo(() => new THREE.LatheGeometry(VASE_PROFILE.map(([x, y]) => new THREE.Vector2(x * r, y * h)), 8), [r, h]);
  useEffect(() => () => geom.dispose(), [geom]);
  const s = flip ? -1 : 1;
  return (
    <group position={position}>
      <mesh geometry={geom}>
        <meshStandardMaterial color="#e9e6dc" flatShading />
      </mesh>
      {/* blue band (men lam) */}
      <Cyl position={[0, h * 0.42, 0]} r={r * 1.0} r2={r * 0.98} h={h * 0.14} seg={8} color="#2c4f8c" />
      {/* stems + leaves + blossoms */}
      {FLOWER_COLORS.map((c, i) => {
        const a = (i / FLOWER_COLORS.length) * Math.PI * 2;
        const spread = i === 4 ? 0 : 0.07;
        const y = h + 0.18 + (i === 4 ? 0.1 : (i % 2) * 0.05);
        return (
          <group key={i}>
            <mesh position={[Math.cos(a) * spread * 0.5, h + (y - h) / 2, Math.sin(a) * spread * 0.5 * s]} rotation={[Math.sin(a) * 0.25 * s, 0, -Math.cos(a) * 0.25]}>
              <cylinderGeometry args={[0.006, 0.006, y - h, 4]} />
              <meshStandardMaterial color="#3e7a34" flatShading />
            </mesh>
            <Ball position={[Math.cos(a) * spread, y, Math.sin(a) * spread * s]} r={0.045} color={c} />
          </group>
        );
      })}
      {[-1, 1].map((d) => (
        <mesh key={d} position={[0, h + 0.08, d * 0.06]} rotation={[d * 0.7, 0, 0]} scale={[0.5, 1, 0.15]}>
          <coneGeometry args={[0.06, 0.2, 4]} />
          <meshStandardMaterial color="#2f6a2c" flatShading />
        </mesh>
      ))}
    </group>
  );
}

// ─── Mâm ngũ quả ─────────────────────────────────────────────────────────────
export function FruitTray({ position, scale = 1 }: { position: Vec3; scale?: number }) {
  const { r } = OBJECTS.fruit;
  return (
    <group position={position} scale={scale}>
      <Cyl position={[0, 0, 0]} r={r * 0.45} r2={r * 0.55} h={0.03} color={HALL_COLORS.lacquer} />
      <Cyl position={[0, 0.03, 0]} r={r * 0.2} h={0.08} color={HALL_COLORS.lacquer} />
      <Cyl position={[0, 0.11, 0]} r={r} r2={r * 0.85} h={0.03} seg={10} color={HALL_COLORS.gold} metal />
      {/* bưởi (pomelo) in the middle, bananas + oranges / apples / dragon fruit around */}
      <Ball position={[0, 0.21, 0]} r={0.075} color="#b8c84a" detail={1} />
      <Ball position={[0.08, 0.17, 0.07]} r={0.04} color="#f08a24" />
      <Ball position={[-0.08, 0.17, 0.07]} r={0.04} color="#d8343a" />
      <Ball position={[0.08, 0.17, -0.07]} r={0.04} color="#e8487a" />
      <Ball position={[-0.08, 0.17, -0.07]} r={0.04} color="#f08a24" />
      {[-0.06, 0, 0.06].map((z) => (
        <mesh key={z} position={[-0.13, 0.17, z]} rotation={[0, 0, 0.5]} scale={[0.35, 1, 0.35]}>
          <cylinderGeometry args={[0.03, 0.025, 0.14, 5]} />
          <meshStandardMaterial color="#e6c234" flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** Chén nước (water cup) on a small saucer. */
export function Cup({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <Cyl position={[0, 0, 0]} r={0.05} h={0.012} color={HALL_COLORS.gold} metal />
      <Cyl position={[0, 0.012, 0]} r={0.032} r2={0.022} h={0.035} color="#efece4" />
    </group>
  );
}

// ─── Hạc chầu (crane standing on a turtle) ───────────────────────────────────
/** Faces +X (toward the doors). Total height ≈ OBJECTS.crane.height. */
export function CraneOnTurtle({ position }: { position: Vec3 }) {
  const H = OBJECTS.crane.height;
  const legTop = 0.62 * H;
  const bodyY = legTop + 0.08;
  const metal = HALL_COLORS.bronze;
  return (
    <group position={position}>
      {/* turtle */}
      <Ball position={[0, 0.09, 0]} r={0.2} color={HALL_COLORS.bronzeDark} scale={[1.25, 0.5, 1]} />
      <Ball position={[0.26, 0.08, 0]} r={0.06} color={HALL_COLORS.bronzeDark} />
      {/* legs */}
      {[-0.05, 0.05].map((z) => (
        <Cyl key={z} position={[0, 0.17, z]} r={0.012} h={legTop - 0.17} seg={5} color={metal} metal />
      ))}
      {/* body + wings + tail */}
      <Ball position={[0, bodyY, 0]} r={0.18} color={metal} scale={[1.35, 0.85, 0.8]} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[-0.03, bodyY + 0.04, s * 0.11]} rotation={[s * 0.35, 0, 0.25]}>
          <boxGeometry args={[0.3, 0.12, 0.02]} />
          <meshStandardMaterial color={HALL_COLORS.bronzeDark} flatShading metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[-0.2, bodyY - 0.02, 0]} rotation={[0, 0, 0.6]}>
        <coneGeometry args={[0.05, 0.16, 4]} />
        <meshStandardMaterial color={HALL_COLORS.bronzeDark} flatShading />
      </mesh>
      {/* neck + head + beak */}
      <mesh position={[0.13, bodyY + 0.24, 0]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.028, 0.045, 0.45, 6]} />
        <meshStandardMaterial color={metal} flatShading metalness={0.5} roughness={0.5} />
      </mesh>
      <Ball position={[0.18, bodyY + 0.48, 0]} r={0.055} color={metal} />
      <mesh position={[0.18, bodyY + 0.52, 0]}>
        <icosahedronGeometry args={[0.018, 0]} />
        <meshStandardMaterial color="#c0302a" flatShading />
      </mesh>
      <mesh position={[0.27, bodyY + 0.47, 0]} rotation={[0, 0, -Math.PI / 2 + 0.2]}>
        <coneGeometry args={[0.014, 0.13, 4]} />
        <meshStandardMaterial color={HALL_COLORS.gold} flatShading metalness={0.5} />
      </mesh>
    </group>
  );
}
