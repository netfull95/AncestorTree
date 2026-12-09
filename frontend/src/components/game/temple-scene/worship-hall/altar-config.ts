/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/altar-config.ts
 * @description Tweakable constants for the worship hall (gian thờ) inside the main temple:
 *              palette, tier sizes of the central / side altars, placement of the ritual
 *              objects, hoành phi / câu đối boards, lights and incense smoke. Footprints
 *              (position, front edge, width) live in layout-data.ts → ALTARS so colliders and
 *              worship spots stay in sync. PLACEHOLDER shapes — to be adjusted once the user
 *              describes the real altars.
 * @version 1.0.0
 * @updated 2026-12-09
 */

import { ALTARS, TEMPLE_HALL, TEMPLE_INNER, type AltarId, type AltarSpec } from '../layout-data';

export type Vec3 = [number, number, number];

// ─── Palette ─────────────────────────────────────────────────────────────────
export const HALL_COLORS = {
  lacquer: '#8e1c14', // sơn son
  lacquerDark: '#561009',
  lacquerBlack: '#1e1310', // sơn then
  wood: '#4e3020',
  woodDark: '#35200f',
  gold: '#e2b23a', // thếp vàng
  goldDark: '#a77a22',
  bronze: '#8a6a34', // đồng
  bronzeDark: '#5a4320',
  ash: '#cfc6b6',
  candle: '#c8241c',
  flame: '#ffcf5a',
  flameCore: '#fff1b0',
  incense: '#a8322a',
  ember: '#ff5a1e',
  floorTint: '#b8866c',
  mat: '#a72a26',
  matBorder: '#d8a43a',
  stoneBase: '#6a6e74',
  wallInner: '#e6d3a4',
  backdrop: '#7c1a12',
  smoke: [0.86, 0.85, 0.83] as Vec3,
} as const;

// ─── Central altar (ban thờ chính: thờ tổ) ───────────────────────────────────
/** Offsets along X are measured from the back wall (TEMPLE_INNER.minX) toward the doors. */
export const CENTER_ALTAR = {
  platformH: 0.12,
  /** Back high table (cung thờ) carrying the shrine. */
  cung: { depth: 1.2, h: 1.35, halfW: 1.15 },
  /** Shrine cabinet (khám thờ) on the cung, with ancestor tablets (bài vị) inside. */
  kham: { x0: 0.05, depth: 0.72, h: 1.3, halfW: 0.62 },
  /** Front incense table (hương án), lower. */
  huongAn: { x0: 1.25, h: 0.95, halfW: 1.2 },
  /** Ritual objects (x offset from the back wall, z offset from the altar centre). */
  burner: { x: 1.0 }, // bát hương on the cung
  vases: { x: 0.98, dz: 0.88 }, // lọ hoa either side, on the cung
  cups: { x: 0.95, dz: 0.45 }, // chén nước
  censer: { x: 1.65 }, // đỉnh đồng in the middle of the hương án
  fruit: { x: 1.65, dz: 0.6 }, // mâm ngũ quả
  candles: { x: 1.65, dz: 1.0 }, // chân nến
  /** Pair of cranes on turtles (hạc chầu), standing on the floor either side of the hương án. */
  cranes: { x: 1.8, dz: 1.5 },
  /** Kneeling mat (chiếu) in front of the altar: offset from the front edge, size. */
  mat: { dx0: 0.45, depth: 1.0, halfW: 0.5 },
  /** Hoành phi on the west column row, above the altar. */
  hoanhPhi: { y0: 3.0, h: 0.55, halfW: 1.6, tilt: 0.16 },
  /** Câu đối on the two flanking columns. */
  cauDoi: { y0: 0.7, h: 2.1, w: 0.3 },
  /** Red lacquered backdrop panel on the back wall. */
  backdrop: { y0: 0.12, h: 3.1, halfW: 1.45 },
} as const;

// ─── Side altars (ban thờ hai bên) ───────────────────────────────────────────
export const SIDE_ALTAR = {
  platformH: 0.1,
  table: { depth: 1.35, h: 1.15, halfW: 0.9 },
  shrine: { x0: 0.05, depth: 0.5, h: 0.8, halfW: 0.4 },
  burner: { x: 0.8 },
  vases: { x: 0.35, dz: 0.68 },
  candles: { x: 1.05, dz: 0.58 },
  fruit: { x: 1.12 },
  /** Small hoành phi on the back wall above the altar. */
  hoanhPhi: { y0: 2.35, h: 0.38, halfW: 0.75 },
} as const;

// ─── Ritual object sizes ─────────────────────────────────────────────────────
export const OBJECTS = {
  burner: { r: 0.14, h: 0.2 }, // bát hương (central); side ones scaled 0.8
  sideBurnerScale: 0.8,
  incense: { len: 0.34, count: 5, sideCount: 3 },
  censer: { r: 0.17, h: 0.5 },
  candle: { r: 0.035, h: 0.22, standH: 0.3 },
  vase: { r: 0.09, h: 0.42 },
  fruit: { r: 0.17 },
  crane: { height: 1.45 },
} as const;

// ─── Lights / smoke ──────────────────────────────────────────────────────────
/** Warm point lights (no shadows) — one per altar keeps the global light count low. */
export const HALL_LIGHTS: { altar: AltarId; dx: number; y: number; intensity: number; distance: number }[] = [
  { altar: 'center', dx: 1.3, y: 2.7, intensity: 7, distance: 8 },
  { altar: 'left', dx: 1.1, y: 2.5, intensity: 4, distance: 6 },
  { altar: 'right', dx: 1.1, y: 2.5, intensity: 4, distance: 6 },
];

export const SMOKE = {
  /** Particles per source (bát hương / đỉnh). */
  perSource: 42,
  /** Seconds a puff lives. */
  life: 6,
  /** Rise speed (m/s), slows with age. */
  rise: 0.42,
  /** Lateral curl amplitude (m) at the end of life. */
  curl: 0.32,
  /** Slow drift toward the open doors (east, m/s). */
  driftX: 0.05,
  /** Point size (m) at birth / end of life. */
  size0: 0.07,
  size1: 0.85,
  /** Peak opacity. */
  alpha: 0.48,
} as const;

// ─── Derived world positions ─────────────────────────────────────────────────
export const BACK_X = TEMPLE_INNER.minX;

/** Top of the incense in a burner (where the smoke starts). */
function stickTop(x: number, y: number, z: number, scale: number): Vec3 {
  return [x, y + (OBJECTS.burner.h + OBJECTS.incense.len * 0.85) * scale, z];
}

/** World anchor points of an altar's ritual objects. */
export function altarAnchors(spec: AltarSpec) {
  const z = spec.z;
  if (spec.id === 'center') {
    const c = CENTER_ALTAR;
    const cungTop = c.platformH + c.cung.h;
    const anTop = c.platformH + c.huongAn.h;
    const burner: Vec3 = [BACK_X + c.burner.x, cungTop, z];
    const censer: Vec3 = [BACK_X + c.censer.x, anTop, z];
    return {
      burner,
      censer,
      smoke: [stickTop(...burner, 1), [censer[0], censer[1] + OBJECTS.censer.h + 0.05, censer[2]] as Vec3],
    };
  }
  const s = SIDE_ALTAR;
  const top = s.platformH + s.table.h;
  const burner: Vec3 = [BACK_X + s.burner.x, top, z];
  return { burner, censer: null, smoke: [stickTop(...burner, OBJECTS.sideBurnerScale)] };
}

/** All smoke sources in the hall. */
export const SMOKE_SOURCES: Vec3[] = (Object.values(ALTARS) as AltarSpec[]).flatMap((a) => altarAnchors(a).smoke);

/** Z of the two west-row columns flanking the central altar (carry the câu đối). */
export const CENTER_FLANK_COLUMNS: number[] = TEMPLE_HALL.columnZs.filter((cz) => Math.abs(cz - ALTARS.center.z) < 2.5);
