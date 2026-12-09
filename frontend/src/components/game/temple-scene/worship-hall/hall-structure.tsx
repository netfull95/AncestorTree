/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/hall-structure.tsx
 * @description Interior shell of the worship hall: glazed terracotta floor, lacquered columns
 *              on stone bases, wooden frame (tie beams, longitudinal beams, purlins, principal
 *              rafters, king posts, ridge beam) and a wooden lining under the tiled roof (seen
 *              from inside / under the porch). Instanced where possible.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TEMPLE, TEMPLE_HALL, TEMPLE_INNER, TEMPLE_ROOF, templeRoofY } from '../layout-data';
import { BoxInstances, buildRoofGeometry, type BoxInstance } from '../primitives';
import { useYardTexture } from '../textures';
import { HALL_COLORS } from './altar-config';

/** Wooden lining sits this far below the tiles (templeRoofY). */
const LINING_DROP = 0.07;
const COLUMN_COLOR = '#5c1e12';
const BEAM_T = 0.15;

/** Roof underside height (lining) at (x, z), or the wall-top fallback outside the roof. */
function liningY(x: number, z: number): number {
  return (templeRoofY(x, z) ?? TEMPLE.wallH) - LINING_DROP;
}

// ─── Columns ─────────────────────────────────────────────────────────────────
interface ColumnItem {
  x: number;
  z: number;
  h: number;
}

const COLUMNS: ColumnItem[] = TEMPLE_HALL.columnXs.flatMap((x) =>
  TEMPLE_HALL.columnZs.map((z) => ({ x, z, h: liningY(x, z) })),
);

function ColumnInstances({ items, r }: { items: ColumnItem[]; r: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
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
      <cylinderGeometry args={[1, 1, 1, 8]} />
      <meshStandardMaterial color={COLUMN_COLOR} flatShading roughness={0.55} />
    </instancedMesh>
  );
}

// ─── Wooden frame ────────────────────────────────────────────────────────────
function frameBoxes(): BoxInstance[] {
  const r = TEMPLE_INNER;
  const y = TEMPLE_HALL.beamY;
  const list: BoxInstance[] = [];
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    list.push({ position: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  // tie beams across the hall on every column line + king posts up to the ridge
  for (const z of TEMPLE_HALL.columnZs) {
    add(r.minX, r.maxX, y, y + BEAM_T, z - BEAM_T / 2, z + BEAM_T / 2);
    const top = liningY(TEMPLE.ridgeX, z) - 0.05;
    add(TEMPLE.ridgeX - 0.07, TEMPLE.ridgeX + 0.07, y + BEAM_T, top, z - 0.07, z + 0.07);
  }
  // longitudinal beams on the column rows
  for (const x of TEMPLE_HALL.columnXs) {
    add(x - BEAM_T / 2, x + BEAM_T / 2, y + BEAM_T, y + BEAM_T * 2, r.minZ, r.maxZ);
  }
  // purlins (xà gồ) under the lining, cut where the hips come down
  const { eaveY: e, gableY: g } = TEMPLE;
  const { z0, z1, inset } = TEMPLE_ROOF;
  for (const x of [-8.4, -6.9, -5.4, -2.4, -0.9, 0.6, 1.4]) {
    const yTop = liningY(x, (z0 + z1) / 2);
    const dz = ((yTop + 0.05 - e) / (g - e)) * inset;
    const za = Math.max(r.minZ, z0 + dz);
    const zb = Math.min(r.maxZ, z1 - dz);
    if (zb - za > 0.5) add(x - 0.06, x + 0.06, yTop - 0.11, yTop, za, zb);
  }
  // ridge beam between the gable triangles
  const ry = liningY(TEMPLE.ridgeX, (z0 + z1) / 2);
  add(TEMPLE.ridgeX - 0.09, TEMPLE.ridgeX + 0.09, ry - 0.18, ry, z0 + inset + 0.05, z1 - inset - 0.05);
  return list;
}
const FRAME = frameBoxes();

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
