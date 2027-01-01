/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/altars.tsx
 * @description The three altars of the worship hall (all against the west wall, facing the
 *              doors). Central altar (thờ tổ): platform, cung thờ with the khám thờ (ngai +
 *              bài vị), hương án with đỉnh đồng / mâm ngũ quả / candles, pair of hạc, kneeling
 *              mat, hoành phi on the column row above and câu đối on the flanking columns.
 *              Side altars: smaller table, small shrine, bát hương, candles, vases, fruit and a
 *              small hoành phi on the wall. PLACEHOLDER layout — sizes in altar-config.ts.
 * @version 1.1.0
 * @updated 2027-01-01
 */
'use client';

import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { TEMPLE_HALL, type AltarSpec } from '../layout-data';
import { BoxMinMax } from '../primitives';
import { seeThrough, type Share } from '../see-through';
import { BACK_X, CENTER_ALTAR, CENTER_FLANK_COLUMNS, HALL_COLORS, SIDE_ALTAR, altarAnchors } from './altar-config';
import { COLUMN_SHARES } from './hall-structure';
import { useBaiViTexture, useCauDoiTexture, useHoanhPhiTexture } from './hall-textures';
import { Candle, CraneOnTurtle, Censer, Cup, FruitTray, IncenseBurner, Vase } from './ritual-objects';

/** Box from min/max corners without shadow casting (the hall is inside the roof shadow). */
function B({ min, max, color }: { min: [number, number, number]; max: [number, number, number]; color: string }) {
  return <BoxMinMax min={min} max={max} color={color} castShadow={false} />;
}

const SOLID: Share = { value: 1 };

/** Vertical textured board facing +X (east). */
function BoardEast({ x, y, z, w, h, map, tilt = 0, share = SOLID }: { x: number; y: number; z: number; w: number; h: number; map: THREE.Texture; tilt?: number; share?: Share }) {
  const dissolve = useMemo(() => seeThrough(share), [share]);
  return (
    <group position={[x, y, z]} rotation={[0, 0, tilt]}>
      <mesh position={[-0.025, 0, 0]}>
        <boxGeometry args={[0.04, h + 0.04, w + 0.04]} />
        <meshStandardMaterial color={HALL_COLORS.goldDark} flatShading {...dissolve} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]} position={[0.0, 0, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.18} roughness={0.6} {...dissolve} />
      </mesh>
    </group>
  );
}

/** Ancestor tablet (bài vị) on a small stand, facing east. */
function BaiVi({ x, y, z, h, map }: { x: number; y: number; z: number; h: number; map: THREE.Texture }) {
  const w = h * 0.33;
  return (
    <group position={[x, y, z]}>
      <B min={[-0.05, 0, -w * 0.7]} max={[0.05, 0.04, w * 0.7]} color={HALL_COLORS.gold} />
      <B min={[-0.02, 0.04, -w / 2]} max={[0.0, 0.04 + h, w / 2]} color={HALL_COLORS.lacquer} />
      <mesh position={[0.001, 0.04 + h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[w * 0.92, h * 0.94]} />
        <meshStandardMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.15} />
      </mesh>
      {/* rounded crown */}
      <mesh position={[-0.01, 0.04 + h, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[w / 2, w / 2, 0.03, 8, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={HALL_COLORS.gold} flatShading />
      </mesh>
    </group>
  );
}

/** Shrine cabinet (khám) open toward +X, from back x0 to x1, base y0, half width hw, height h. */
function Shrine({ x0, x1, y0, z, hw, h, tablets }: { x0: number; x1: number; y0: number; z: number; hw: number; h: number; tablets: number }) {
  const baiVi = useBaiViTexture(tablets * 31 + 7);
  const t = 0.04;
  const top = y0 + h;
  const depth = x1 - x0;
  return (
    <group>
      {/* base, back, sides, roof slab with a stepped crest */}
      <B min={[x0, y0, z - hw]} max={[x1 + 0.03, y0 + 0.08, z + hw]} color={HALL_COLORS.lacquerDark} />
      <B min={[x0, y0, z - hw]} max={[x0 + t, top, z + hw]} color={HALL_COLORS.lacquer} />
      <B min={[x0, y0, z - hw]} max={[x1, top, z - hw + t]} color={HALL_COLORS.lacquer} />
      <B min={[x0, y0, z + hw - t]} max={[x1, top, z + hw]} color={HALL_COLORS.lacquer} />
      <B min={[x0 - 0.02, top, z - hw - 0.04]} max={[x1 + 0.05, top + 0.06, z + hw + 0.04]} color={HALL_COLORS.lacquerDark} />
      <B min={[x0 + depth * 0.2, top + 0.06, z - hw * 0.7]} max={[x1 - depth * 0.1, top + 0.14, z + hw * 0.7]} color={HALL_COLORS.gold} />
      <B min={[x0 + depth * 0.35, top + 0.14, z - hw * 0.25]} max={[x1 - depth * 0.25, top + 0.24, z + hw * 0.25]} color={HALL_COLORS.gold} />
      {/* gold front frame + "cửa võng" drape band across the top of the opening */}
      <B min={[x1 - 0.02, y0 + 0.08, z - hw]} max={[x1 + 0.02, top, z - hw + 0.06]} color={HALL_COLORS.gold} />
      <B min={[x1 - 0.02, y0 + 0.08, z + hw - 0.06]} max={[x1 + 0.02, top, z + hw]} color={HALL_COLORS.gold} />
      <B min={[x1 - 0.02, top - h * 0.16, z - hw]} max={[x1 + 0.02, top, z + hw]} color={HALL_COLORS.gold} />
      <B min={[x1 - 0.015, top - h * 0.24, z - hw * 0.8]} max={[x1 + 0.015, top - h * 0.16, z - hw * 0.45]} color={HALL_COLORS.goldDark} />
      <B min={[x1 - 0.015, top - h * 0.24, z + hw * 0.45]} max={[x1 + 0.015, top - h * 0.16, z + hw * 0.8]} color={HALL_COLORS.goldDark} />
      {/* dark interior back panel so the tablets read */}
      <B min={[x0 + t, y0 + 0.08, z - hw + t]} max={[x0 + t + 0.01, top - 0.02, z + hw - t]} color={HALL_COLORS.lacquerBlack} />
      {/* ngai (throne) + tablets */}
      {tablets >= 3 && (
        <group>
          <B min={[x0 + 0.08, y0 + 0.08, z - 0.22]} max={[x0 + 0.38, y0 + 0.3, z + 0.22]} color={HALL_COLORS.gold} />
          <B min={[x0 + 0.08, y0 + 0.3, z - 0.22]} max={[x0 + 0.14, y0 + 0.85, z + 0.22]} color={HALL_COLORS.gold} />
          <B min={[x0 + 0.08, y0 + 0.3, z - 0.24]} max={[x0 + 0.36, y0 + 0.45, z - 0.2]} color={HALL_COLORS.goldDark} />
          <B min={[x0 + 0.08, y0 + 0.3, z + 0.2]} max={[x0 + 0.36, y0 + 0.45, z + 0.24]} color={HALL_COLORS.goldDark} />
        </group>
      )}
      {tablets >= 3 ? (
        <>
          <BaiVi x={x0 + 0.24} y={y0 + 0.3} z={z} h={0.5} map={baiVi} />
          <BaiVi x={x0 + 0.42} y={y0 + 0.08} z={z - hw * 0.62} h={0.4} map={baiVi} />
          <BaiVi x={x0 + 0.42} y={y0 + 0.08} z={z + hw * 0.62} h={0.4} map={baiVi} />
        </>
      ) : (
        <BaiVi x={x0 + depth * 0.5} y={y0 + 0.08} z={z} h={h * 0.62} map={baiVi} />
      )}
    </group>
  );
}

/** Lacquered table body: top slab, gold trim band, recessed dark front panel, plinth. */
function AltarTable({ x0, x1, y0, h, z, hw }: { x0: number; x1: number; y0: number; h: number; z: number; hw: number }) {
  const top = y0 + h;
  return (
    <group>
      <B min={[x0, y0, z - hw + 0.04]} max={[x1 - 0.04, top - 0.07, z + hw - 0.04]} color={HALL_COLORS.lacquer} />
      <B min={[x0, top - 0.07, z - hw]} max={[x1 + 0.03, top, z + hw]} color={HALL_COLORS.lacquerDark} />
      <B min={[x1 - 0.04, top - 0.16, z - hw + 0.04]} max={[x1 - 0.02, top - 0.08, z + hw - 0.04]} color={HALL_COLORS.gold} />
      <B min={[x1 - 0.05, y0 + 0.14, z - hw + 0.18]} max={[x1 - 0.03, top - 0.24, z + hw - 0.18]} color={HALL_COLORS.lacquerDark} />
      <B min={[x1 - 0.06, y0 + 0.18, z - hw + 0.22]} max={[x1 - 0.025, top - 0.28, z - hw + 0.26]} color={HALL_COLORS.goldDark} />
      <B min={[x1 - 0.06, y0 + 0.18, z + hw - 0.26]} max={[x1 - 0.025, top - 0.28, z + hw - 0.22]} color={HALL_COLORS.goldDark} />
      <B min={[x0, y0, z - hw]} max={[x1, y0 + 0.08, z + hw]} color={HALL_COLORS.woodDark} />
    </group>
  );
}

// ─── Central altar ───────────────────────────────────────────────────────────
const BOARD_SHARE: Share = { value: 1 };

export function CentralAltar({ spec }: { spec: AltarSpec }) {
  const c = CENTER_ALTAR;
  const z = spec.z;
  const b = BACK_X;
  const p = c.platformH;
  const cungX1 = b + c.cung.depth;
  const cungTop = p + c.cung.h;
  const anX0 = b + c.huongAn.x0;
  const anTop = p + c.huongAn.h;
  const { burner, censer } = altarAnchors(spec);
  const hoanhPhi = useHoanhPhiTexture(1907, 4);
  const cauDoiL = useCauDoiTexture(311, 7);
  const cauDoiR = useCauDoiTexture(733, 7);
  const colX = TEMPLE_HALL.columnXs[0];
  const colR = TEMPLE_HALL.columnR;
  const hp = c.hoanhPhi;
  const boardX = colX + colR + 0.06;
  useFrame(({ camera }) => {
    // Walking away from the altar, the camera passes behind the board: its back would fill the picture.
    BOARD_SHARE.value = Math.min(1, Math.max(0, (camera.position.x - boardX - 0.2) / 0.4));
  });
  return (
    <group>
      {/* red lacquer backdrop on the back wall */}
      <B min={[b, c.backdrop.y0, z - c.backdrop.halfW]} max={[b + 0.025, c.backdrop.y0 + c.backdrop.h, z + c.backdrop.halfW]} color={HALL_COLORS.backdrop} />
      <B min={[b, c.backdrop.y0 + c.backdrop.h - 0.12, z - c.backdrop.halfW]} max={[b + 0.035, c.backdrop.y0 + c.backdrop.h, z + c.backdrop.halfW]} color={HALL_COLORS.goldDark} />
      {/* platform (bệ) */}
      <B min={[b, 0, z - c.huongAn.halfW - 0.1]} max={[spec.frontX, p, z + c.huongAn.halfW + 0.1]} color={HALL_COLORS.wood} />
      {/* cung thờ + khám thờ */}
      <AltarTable x0={b} x1={cungX1} y0={p} h={c.cung.h} z={z} hw={c.cung.halfW} />
      <Shrine x0={b + c.kham.x0} x1={b + c.kham.x0 + c.kham.depth} y0={cungTop} z={z} hw={c.kham.halfW} h={c.kham.h} tablets={3} />
      <IncenseBurner position={burner} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Vase position={[b + c.vases.x, cungTop, z + s * c.vases.dz]} flip={s < 0} />
          <Cup position={[b + c.cups.x, cungTop, z + s * c.cups.dz]} />
        </group>
      ))}
      {/* hương án */}
      <AltarTable x0={anX0} x1={spec.frontX} y0={p} h={c.huongAn.h} z={z} hw={c.huongAn.halfW} />
      {censer && <Censer position={censer} />}
      {[-1, 1].map((s) => (
        <group key={s}>
          <FruitTray position={[b + c.fruit.x, anTop, z + s * c.fruit.dz]} />
          <Candle position={[b + c.candles.x, anTop, z + s * c.candles.dz]} phase={s * 1.7} />
        </group>
      ))}
      {/* hạc chầu pair on the floor */}
      {[-1, 1].map((s) => (
        <CraneOnTurtle key={s} position={[b + c.cranes.x, 0, z + s * c.cranes.dz]} />
      ))}
      {/* kneeling mat (chiếu) */}
      <B min={[spec.frontX + c.mat.dx0, 0, z - c.mat.halfW]} max={[spec.frontX + c.mat.dx0 + c.mat.depth, 0.025, z + c.mat.halfW]} color={HALL_COLORS.matBorder} />
      <B min={[spec.frontX + c.mat.dx0 + 0.06, 0.02, z - c.mat.halfW + 0.06]} max={[spec.frontX + c.mat.dx0 + c.mat.depth - 0.06, 0.03, z + c.mat.halfW - 0.06]} color={HALL_COLORS.mat} />
      {/* hoành phi hung from the beam on the west column row (top tilted toward the hall) */}
      <BoardEast x={boardX} y={hp.y0 + hp.h / 2} z={z} w={hp.halfW * 2} h={hp.h} map={hoanhPhi} tilt={hp.tilt} share={BOARD_SHARE} />
      {/* câu đối on the flanking columns (left = south) */}
      {CENTER_FLANK_COLUMNS.map((cz) => (
        <BoardEast
          key={cz}
          x={colX + colR + 0.035}
          y={c.cauDoi.y0 + c.cauDoi.h / 2}
          z={cz}
          w={c.cauDoi.w}
          h={c.cauDoi.h}
          map={cz > z ? cauDoiL : cauDoiR}
          share={COLUMN_SHARES[TEMPLE_HALL.columnZs.indexOf(cz)]}
        />
      ))}
    </group>
  );
}

// ─── Side altar ──────────────────────────────────────────────────────────────
export function SideAltar({ spec, seed }: { spec: AltarSpec; seed: number }) {
  const s = SIDE_ALTAR;
  const z = spec.z;
  const b = BACK_X;
  const top = s.platformH + s.table.h;
  const { burner } = altarAnchors(spec);
  const board = useHoanhPhiTexture(seed, 3);
  return (
    <group>
      <B min={[b, 0, z - s.table.halfW - 0.08]} max={[spec.frontX, s.platformH, z + s.table.halfW + 0.08]} color={HALL_COLORS.wood} />
      <AltarTable x0={b} x1={b + s.table.depth} y0={s.platformH} h={s.table.h} z={z} hw={s.table.halfW} />
      <Shrine x0={b + s.shrine.x0} x1={b + s.shrine.x0 + s.shrine.depth} y0={top} z={z} hw={s.shrine.halfW} h={s.shrine.h} tablets={1} />
      <IncenseBurner position={burner} scale={0.8} />
      <FruitTray position={[b + s.fruit.x, top, z]} scale={0.8} />
      {[-1, 1].map((d) => (
        <group key={d}>
          <Vase position={[b + s.vases.x, top, z + d * s.vases.dz]} flip={d < 0} />
          <Candle position={[b + s.candles.x, top, z + d * s.candles.dz]} phase={seed * 0.1 + d} />
        </group>
      ))}
      <BoardEast x={b + 0.05} y={s.hoanhPhi.y0 + s.hoanhPhi.h / 2} z={z} w={s.hoanhPhi.halfW * 2} h={s.hoanhPhi.h} map={board} />
    </group>
  );
}
