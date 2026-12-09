/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/primitives.tsx
 * @description Low-poly building blocks: hip / hip-and-gable roof geometry with upturned
 *              corners, instanced boxes, and a flat-shaded box helper.
 * @version 1.0.0
 * @updated 2026-12-02
 */
'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { COLORS } from './layout-data';

// ─── Flat-shaded box ─────────────────────────────────────────────────────────
interface BlockProps {
  /** Centre position */
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  rotationY?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export function Block({ position, size, color, rotationY = 0, castShadow = true, receiveShadow = true }: BlockProps) {
  return (
    <mesh position={position} rotation={[0, rotationY, 0]} castShadow={castShadow} receiveShadow={receiveShadow}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

/** Box defined by min/max corners (y from base to top). */
export function BoxMinMax({
  min,
  max,
  color,
  castShadow = true,
}: {
  min: [number, number, number];
  max: [number, number, number];
  color: string;
  castShadow?: boolean;
}) {
  const size: [number, number, number] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const pos: [number, number, number] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return <Block position={pos} size={size} color={color} castShadow={castShadow} />;
}

// ─── Instanced boxes (posts, benches …) ──────────────────────────────────────
export interface BoxInstance {
  position: [number, number, number];
  size: [number, number, number];
}

export function BoxInstances({ items, color, castShadow = true }: { items: BoxInstance[]; color: string; castShadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    items.forEach((it, i) => {
      m.compose(new THREE.Vector3(...it.position), q, new THREE.Vector3(...it.size));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} flatShading />
    </instancedMesh>
  );
}

// ─── Roof ────────────────────────────────────────────────────────────────────
export interface RoofSpec {
  /** Eave extents in local space (ridge runs along local Z). */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  ridgeX: number;
  eaveY: number;
  ridgeY: number;
  /** Height where the hips stop and the vertical gable triangle starts. ≥ ridgeY → plain hip roof. */
  gableY?: number;
  /** Distance from the eave end to the ridge end (along Z). */
  inset: number;
}

type V3 = [number, number, number];

function pushTri(arr: number[], a: V3, b: V3, c: V3) {
  arr.push(...a, ...b, ...c);
}

function pushQuad(arr: number[], a: V3, b: V3, c: V3, d: V3) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

function toGeometry(arr: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

/** Builds tile surfaces + (optional) gable triangles for a hip(-and-gable) roof. */
export function buildRoofGeometry(s: RoofSpec): { tiles: THREE.BufferGeometry; gables: THREE.BufferGeometry | null } {
  const { x0, x1, z0, z1, ridgeX: rx, eaveY: e, ridgeY: r, inset: i } = s;
  const g = Math.min(s.gableY ?? r, r);
  const t = (g - e) / (r - e);
  const xw = x0 + (rx - x0) * t; // west slope at gable height
  const xe = x1 + (rx - x1) * t; // east slope at gable height
  const tiles: number[] = [];
  const A: V3 = [x0, e, z0];
  const B: V3 = [x0, e, z1];
  const C: V3 = [x1, e, z1];
  const D: V3 = [x1, e, z0];
  const wN: V3 = [xw, g, z0 + i];
  const wS: V3 = [xw, g, z1 - i];
  const eN: V3 = [xe, g, z0 + i];
  const eS: V3 = [xe, g, z1 - i];
  const rN: V3 = [rx, r, z0 + i];
  const rS: V3 = [rx, r, z1 - i];
  // west slope
  pushQuad(tiles, A, B, wS, wN);
  pushQuad(tiles, wN, wS, rS, rN);
  // east slope
  pushQuad(tiles, C, D, eN, eS);
  pushQuad(tiles, eS, eN, rN, rS);
  // north + south hips
  pushQuad(tiles, D, A, wN, eN);
  pushQuad(tiles, B, C, eS, wS);
  let gables: THREE.BufferGeometry | null = null;
  if (g < r - 1e-3) {
    const arr: number[] = [];
    pushTri(arr, eN, wN, rN);
    pushTri(arr, wS, eS, rS);
    gables = toGeometry(arr);
  }
  return { tiles: toGeometry(tiles), gables };
}

/** Upturned "dragon-scroll" corner hook: a slim cone pointing outward and up. */
function CornerHook({ position, dx, dz, size, color }: { position: V3; dx: number; dz: number; size: number; color: string }) {
  const quat = useMemo(() => {
    const v = new THREE.Vector3(dx, 1.1, dz).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
  }, [dx, dz]);
  return (
    <mesh position={position} quaternion={quat} castShadow>
      <coneGeometry args={[size * 0.35, size * 1.6, 4]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

interface RoofProps extends RoofSpec {
  color?: string;
  gableColor?: string;
  ridgeColor?: string;
  hookColor?: string;
  /** Size of the corner hooks (m); 0 disables them. */
  hookSize?: number;
  /** Thickness of the ridge beam (m). */
  ridgeSize?: number;
}

export function Roof({
  color = COLORS.tile,
  gableColor = COLORS.stoneLight,
  ridgeColor = COLORS.stone,
  hookColor = COLORS.stoneLight,
  hookSize = 0.5,
  ridgeSize = 0.22,
  ...spec
}: RoofProps) {
  const { x0, x1, z0, z1, ridgeX, ridgeY, eaveY, gableY, inset } = spec;
  const { tiles, gables } = useMemo(
    () => buildRoofGeometry({ x0, x1, z0, z1, ridgeX, ridgeY, eaveY, gableY, inset }),
    [x0, x1, z0, z1, ridgeX, ridgeY, eaveY, gableY, inset],
  );
  useEffect(
    () => () => {
      tiles.dispose();
      gables?.dispose();
    },
    [tiles, gables],
  );
  const ridgeLen = z1 - z0 - inset * 2;
  return (
    <group>
      <mesh geometry={tiles} castShadow receiveShadow>
        <meshStandardMaterial color={color} flatShading side={THREE.DoubleSide} />
      </mesh>
      {gables && (
        <mesh geometry={gables} castShadow>
          <meshStandardMaterial color={gableColor} flatShading side={THREE.DoubleSide} />
        </mesh>
      )}
      {ridgeLen > 0.01 && (
        <mesh position={[ridgeX, ridgeY + ridgeSize * 0.3, (z0 + z1) / 2]} castShadow>
          <boxGeometry args={[ridgeSize, ridgeSize, ridgeLen + ridgeSize]} />
          <meshStandardMaterial color={ridgeColor} flatShading />
        </mesh>
      )}
      {hookSize > 0 &&
        (
          [
            [x0, z0, -1, -1],
            [x1, z0, 1, -1],
            [x0, z1, -1, 1],
            [x1, z1, 1, 1],
          ] as const
        ).map(([x, z, dx, dz]) => (
          <CornerHook
            key={`${dx}${dz}`}
            position={[x + dx * hookSize * 0.25, eaveY + hookSize * 0.45, z + dz * hookSize * 0.25]}
            dx={dx}
            dz={dz}
            size={hookSize}
            color={hookColor}
          />
        ))}
    </group>
  );
}
