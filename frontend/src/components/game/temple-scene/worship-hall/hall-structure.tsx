/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/hall-structure.tsx
 * @description Interior shell of the worship hall: glazed terracotta floor, lacquered columns
 *              on stone bases, wooden frame (tie beams, longitudinal beams, purlins, principal
 *              rafters, king posts, ridge beam) and a wooden lining under the tiled roof (seen
 *              from inside / under the porch). Instanced where possible. Columns dissolve while
 *              they hide the character.
 * @version 1.1.0
 * @updated 2027-01-01
 */
'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ambientWorld } from '../ambient/ambient-shared';
import { viewShare } from '../camera-bounds';
import { TEMPLE, TEMPLE_HALL, TEMPLE_INNER, TEMPLE_ROOF } from '../layout-data';
import { BoxInstances, buildRoofGeometry, type BoxInstance } from '../primitives';
import { seeThrough, type Share } from '../see-through';
import { useYardTexture } from '../textures';
import { HALL_COLORS } from './altar-config';
import { FRAME, LINING_DROP, liningY } from './hall-frame';

const COLUMN_COLOR = '#5c1e12';

// ─── Columns ─────────────────────────────────────────────────────────────────
interface ColumnItem {
  x: number;
  z: number;
  h: number;
}

const COLUMNS: ColumnItem[] = TEMPLE_HALL.columnXs.flatMap((x) =>
  TEMPLE_HALL.columnZs.map((z) => ({ x, z, h: liningY(x, z) })),
);

/** Same order as COLUMNS (west row first); the câu đối fade with the columns that carry them. */
export const COLUMN_SHARES: Share[] = COLUMNS.map(() => ({ value: 1 }));
const DISSOLVE = seeThrough();

function ColumnInstances({ items, r }: { items: ColumnItem[]; r: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shares = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(items.length).fill(1), 1), [items]);
  useFrame(({ camera }) => {
    items.forEach((c, i) => {
      const share = viewShare(camera.position, ambientWorld.player, c.x, c.z);
      if (share === COLUMN_SHARES[i].value) return;
      COLUMN_SHARES[i].value = share;
      shares.setX(i, share);
      shares.needsUpdate = true;
    });
  });
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    items.forEach((c, i) => {
      m.compose(new THREE.Vector3(c.x, c.h / 2, c.z), q, new THREE.Vector3(r, c.h, r));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, r]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} receiveShadow>
      <cylinderGeometry args={[1, 1, 1, 8]}>
        <primitive object={shares} attach="attributes-aShare" />
      </cylinderGeometry>
      <meshStandardMaterial color={COLUMN_COLOR} flatShading roughness={0.55} {...DISSOLVE} />
    </instancedMesh>
  );
}

// ─── Wooden frame ────────────────────────────────────────────────────────────
/** Principal rafters (kèo) on the column lines that are clear of the hips. */
function rafters(): { position: [number, number, number]; len: number; angle: number }[] {
  const { z0, z1, inset } = TEMPLE_ROOF;
  const out: { position: [number, number, number]; len: number; angle: number }[] = [];
  for (const z of TEMPLE_HALL.columnZs) {
    if (z < z0 + inset || z > z1 - inset) continue;
    for (const xa of [TEMPLE_INNER.minX, TEMPLE_INNER.maxX]) {
      const xb = TEMPLE.ridgeX;
      const ya = liningY(xa, z) - 0.1;
      const yb = liningY(xb, z) - 0.12;
      const len = Math.hypot(xb - xa, yb - ya);
      out.push({ position: [(xa + xb) / 2, (ya + yb) / 2, z], len, angle: Math.atan2(yb - ya, xb - xa) });
    }
  }
  return out;
}
const RAFTERS = rafters();

const COLUMN_BASES: BoxInstance[] = COLUMNS.map((c) => ({ position: [c.x, 0.06, c.z], size: [0.46, 0.12, 0.46] }));

// ─── Roof lining (wood) ──────────────────────────────────────────────────────
/**
 * Copy of the roof tiles (+ gable triangles) rendered BackSide in dark wood, a little lower and
 * shrunk toward the centre so it never z-fights with the tiles: visible only from underneath.
 */
function RoofLining() {
  const { x0, x1, z0, z1, inset } = TEMPLE_ROOF;
  const { tiles, gables } = useMemo(
    () => buildRoofGeometry({ x0, x1, z0, z1, inset, ridgeX: TEMPLE.ridgeX, eaveY: TEMPLE.eaveY, gableY: TEMPLE.gableY, ridgeY: TEMPLE.ridgeY }),
    [x0, x1, z0, z1, inset],
  );
  useEffect(
    () => () => {
      tiles.dispose();
      gables?.dispose();
    },
    [tiles, gables],
  );
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  return (
    <group position={[cx, -LINING_DROP, cz]} scale={[0.995, 1, 0.99]}>
      <group position={[-cx, 0, -cz]}>
        <mesh geometry={tiles}>
          <meshStandardMaterial color={HALL_COLORS.wood} flatShading side={THREE.BackSide} />
        </mesh>
        {gables && (
          <mesh geometry={gables}>
            <meshStandardMaterial color={HALL_COLORS.woodDark} flatShading side={THREE.BackSide} />
          </mesh>
        )}
      </group>
    </group>
  );
}

// ─── Floor ───────────────────────────────────────────────────────────────────
const TILE_CELL = 0.9; // glazed terracotta: one texture cell = 2×2 tiles of 0.45 m

function HallFloor() {
  const r = TEMPLE_INNER;
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  const tex = useYardTexture([w / TILE_CELL, d / TILE_CELL]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(r.minX + r.maxX) / 2, 0.014, (r.minZ + r.maxZ) / 2]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={tex} color={HALL_COLORS.floorTint} roughness={0.45} />
    </mesh>
  );
}

export function HallStructure() {
  return (
    <group>
      <HallFloor />
      <ColumnInstances items={COLUMNS} r={TEMPLE_HALL.columnR} />
      <BoxInstances items={COLUMN_BASES} color={HALL_COLORS.stoneBase} castShadow={false} />
      <BoxInstances items={FRAME} color={HALL_COLORS.wood} castShadow={false} />
      {RAFTERS.map((rf, i) => (
        <mesh key={i} position={rf.position} rotation={[0, 0, rf.angle]}>
          <boxGeometry args={[rf.len, 0.16, 0.12]} />
          <meshStandardMaterial color={HALL_COLORS.woodDark} flatShading />
        </mesh>
      ))}
      <RoofLining />
    </group>
  );
}
