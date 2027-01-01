/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/layout-data.ts
 * @description World layout for the 3D temple grounds: palette, plan → world mapping,
 *              collision boxes and interaction points. Derived from
 *              docs/04-build/game-art/draw_khuon_vien.py (plan) + draw_mat_dung.py (heights).
 *              v1.2.0: walkable temple interior (worship hall with 3 altars): wall-segment
 *              colliders with 3 open doorways, interior columns, altar footprints,
 *              WORSHIP_SPOTS, refined isInsideTemple.
 * @version 1.2.1
 * @updated 2027-01-01
 */

// ─── Palette (sampled from the pixel-art scripts) ───────────────────────────
export const COLORS = {
  sky: '#96c4ec',
  road: '#b0aa9e',
  grassDark: '#285c30',
  grass: '#3e803c',
  grassLight: '#68a84c',
  brick: '#c06046',
  brickDark: '#aa503c',
  brickLight: '#d47858',
  stone: '#969ca2',
  stoneLight: '#bac0c4',
  stoneDark: '#6a6e74',
  stoneDarker: '#565860',
  tile: '#d6623e',
  tileDark: '#ac462e',
  tileEdge: '#823222',
  tileOld: '#b85c40',
  cream: '#eee0be',
  creamDark: '#cebc94',
  wallYellow: '#e2c478',
  door: '#963428',
  doorDark: '#6e241c',
  gold: '#e8b634',
  goldDark: '#a8781e',
  ink: '#241c1a',
  water: '#3470be',
  fish: '#f07828',
  potBlue: '#466e96',
  jar: '#80604a',
  trunk: '#6e5438',
  palmTrunk: '#968c78',
  net: '#286e50',
  porchFloor: '#d68060',
  gateIron: '#3c4a3a',
  skin: '#e0b48c',
  white: '#ecece8',
} as const;

// ─── Plan → world mapping ────────────────────────────────────────────────────
/** 1 plan pixel = 0.05 m. */
export const PX = 0.05;
/** Plan centre of the compound (x 40..536, y 40..702). */
const PLAN_CX = 288;
const PLAN_CY = 371;

/** Plan x (px) → world X (m). East = +X. */
export function wx(px: number): number {
  return (px - PLAN_CX) * PX;
}

/** Plan y (px) → world Z (m). South / road = +Z. */
export function wz(py: number): number {
  return (py - PLAN_CY) * PX;
}

// ─── Key dimensions (metres, world space) ────────────────────────────────────
export const COMPOUND = { minX: wx(40), maxX: wx(536), minZ: wz(40), maxZ: wz(702) };
export const FENCE_HEIGHT = 2.0;
export const WALL_THICK = 0.4;
/** Front fence line (inner face) and thickness. */
export const FRONT_Z = wz(702);
export const FRONT_THICK = 0.3;

export const TEMPLE = {
  minX: wx(96),
  maxX: wx(326), // east facade wall
  minZ: wz(210),
  maxZ: wz(496), // south gable wall
  wallH: 3.8,
  porchMaxX: wx(372),
  eaveY: 3.6,
  gableY: 6.1,
  ridgeY: 8.3,
  ridgeX: wx(210),
  /** Door centres along the east facade (Z). */
  doorZ: [-4.78, -0.7, 3.2],
  /** Porch column centres along Z. */
  columnZ: [-6.9, -2.65, 1.25, 5.15],
  columnX: wx(356),
};

/** Temple roof eave extents (ridge runs north–south, porch roof extends east). */
export const TEMPLE_ROOF = {
  x0: TEMPLE.minX - 0.6,
  x1: TEMPLE.porchMaxX + 0.2,
  z0: TEMPLE.minZ - 0.8,
  z1: TEMPLE.maxZ + 0.8,
  inset: 2.3,
};

// ─── Temple interior = worship hall (3 gian, 3 altars on the west wall facing the doors) ──
/** Wall thickness of the hollow temple shell. */
export const TEMPLE_WALL_T = 0.25;
/** The three east-facade doorways (open gaps centred on TEMPLE.doorZ). */
export const TEMPLE_DOORWAY = { halfW: 0.85, h: 2.9 };
/** Inner floor rectangle of the worship hall (inside the wall faces). */
export const TEMPLE_INNER = {
  minX: TEMPLE.minX + TEMPLE_WALL_T,
  maxX: TEMPLE.maxX - TEMPLE_WALL_T,
  minZ: TEMPLE.minZ + TEMPLE_WALL_T,
  maxZ: TEMPLE.maxZ - TEMPLE_WALL_T,
};
/**
 * Interior column grid: two rows along X (symmetric about the ridge) × the porch column lines
 * along Z, which also mark the 3 bays. The west row (columnXs[0]) flanks the altars and carries
 * the hoành phi / câu đối of the central altar.
 */
export const TEMPLE_HALL = {
  columnXs: [TEMPLE.ridgeX - 3.0, TEMPLE.ridgeX + 3.0],
  columnZs: TEMPLE.columnZ,
  columnR: 0.17,
  /** Height of the tie beams between the columns / walls. */
  beamY: 3.6,
};

export type AltarId = 'center' | 'left' | 'right';

export interface AltarSpec {
  id: AltarId;
  /** Centre of the altar along Z (aligned with a doorway / bay). */
  z: number;
  /** Front edge (east) of the altar platform; the back sits against TEMPLE_INNER.minX. */
  frontX: number;
  /** Half width (Z) of the altar tables. */
  halfW: number;
  /** Half width (Z) of the collider (central altar also covers the pair of cranes). */
  collideHalfW: number;
}

/**
 * The three altars, seen from a worshipper facing west: central (largest, ancestors' shrine)
 * in the middle bay, "left" = south bay (+Z), "right" = north bay (−Z).
 * Visual details (tiers, ritual objects) live in worship-hall/altar-config.ts.
 */
export const ALTARS: Record<AltarId, AltarSpec> = {
  center: { id: 'center', z: TEMPLE.doorZ[1], frontX: TEMPLE_INNER.minX + 2.05, halfW: 1.2, collideHalfW: 1.72 },
  left: { id: 'left', z: TEMPLE.doorZ[2], frontX: TEMPLE_INNER.minX + 1.45, halfW: 0.9, collideHalfW: 1.0 },
  right: { id: 'right', z: TEMPLE.doorZ[0], frontX: TEMPLE_INNER.minX + 1.45, halfW: 0.9, collideHalfW: 1.0 },
};

export interface WorshipSpot {
  altar: AltarId;
  x: number;
  z: number;
  /** Heading (rotation.y) for a character model facing +Z at 0: −π/2 faces west (the altar). */
  rotY: number;
  /** true = the main spot right in front of the altar (on the mat at the central altar). */
  primary: boolean;
}

/** Facing west, toward the altars. */
const FACE_ALTAR = -Math.PI / 2;

/**
 * Places to stand / bow / kneel in front of each altar (players, NPCs): one primary spot
 * plus two second-row spots behind it. All are clear of colliders.
 */
export const WORSHIP_SPOTS: WorshipSpot[] = (Object.values(ALTARS) as AltarSpec[]).flatMap((a) => {
  const px = a.frontX + (a.id === 'center' ? 1.1 : 0.8);
  const side = a.id === 'center' ? 0.65 : 0.55;
  return [
    { altar: a.id, x: px, z: a.z, rotY: FACE_ALTAR, primary: true },
    { altar: a.id, x: px + 0.85, z: a.z - side, rotY: FACE_ALTAR, primary: false },
    { altar: a.id, x: px + 0.85, z: a.z + side, rotY: FACE_ALTAR, primary: false },
  ];
});

/** Primary worship spot of an altar. */
export function primaryWorshipSpot(altar: AltarId): WorshipSpot {
  return WORSHIP_SPOTS.find((s) => s.altar === altar && s.primary) ?? WORSHIP_SPOTS[0];
}

/**
 * true when (x, z) is inside the worship hall (walkable interior of the main temple, porch
 * excluded). Ritual rules use it: no jumping / waving inside, vái & quỳ lạy instead.
 */
export function isInsideTemple(x: number, z: number): boolean {
  const r = TEMPLE_INNER;
  return x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;
}

/** Wall segments of the hollow temple (east facade split around the three doorways). */
function templeWallBoxes(): [number, number, number, number][] {
  const { minX, maxX, minZ, maxZ } = TEMPLE;
  const t = TEMPLE_WALL_T;
  const hw = TEMPLE_DOORWAY.halfW;
  const list: [number, number, number, number][] = [
    [minX, maxX, minZ, minZ + t], // north
    [minX, maxX, maxZ - t, maxZ], // south (gable, faces the gate)
    [minX, minX + t, minZ + t, maxZ - t], // west (behind the altars)
  ];
  let z = minZ + t;
  for (const dz of [...TEMPLE.doorZ].sort((a, b) => a - b)) {
    list.push([maxX - t, maxX, z, dz - hw]); // east facade between doorways
    z = dz + hw;
  }
  list.push([maxX - t, maxX, z, maxZ - t]);
  return list;
}
export const TEMPLE_WALLS = templeWallBoxes();

/** Height of the temple roof surface above (x, z), or null outside its footprint. */
export function templeRoofY(x: number, z: number): number | null {
  const { x0, x1, z0, z1, inset } = TEMPLE_ROOF;
  if (x < x0 || x > x1 || z < z0 || z > z1) return null;
  const { eaveY: e, ridgeY: r, gableY: g, ridgeX: rx } = TEMPLE;
  const side = x < rx ? e + ((x - x0) / (rx - x0)) * (r - e) : e + ((x1 - x) / (x1 - rx)) * (r - e);
  const hip = e + (Math.min(z - z0, z1 - z) / inset) * (g - e);
  return Math.min(side, hip);
}

export const KITCHEN = { minX: wx(92), maxX: wx(448), minZ: wz(64), maxZ: wz(172), wallH: 3.4 };

/**
 * The kitchen building doubles as the walk-in souvenir room (phòng lưu niệm).
 * Hollow shell: thin walls, one open doorway in the south wall — the 8th of the 9 painted
 * doors (plan x=394, world X≈5.3), just east of the temple porch so it faces the open yard
 * (the central doors sit behind the temple, in a 1.9 m alley). Roof: east–west ridge, eave/ridge heights below; the interior is open to
 * the roof underside (no flat ceiling).
 */
export const KITCHEN_WALL_T = 0.2;
export const KITCHEN_ROOF = { eaveY: 3.2, ridgeY: 5.2, overhang: 0.4, inset: 1.3 };
/** Painted door centres (X) along the south facade (plan x = 114 + 40·i). */
export const KITCHEN_DOOR_XS: number[] = Array.from({ length: 9 }, (_, i) => wx(114 + i * 40));
/** The walk-in doorway (gap in the south wall). */
export const KITCHEN_DOORWAY = { x: KITCHEN_DOOR_XS[7], halfW: 0.75, h: 2.5 };
/** Inner floor rectangle of the souvenir room. */
export const KITCHEN_INNER = {
  minX: KITCHEN.minX + KITCHEN_WALL_T,
  maxX: KITCHEN.maxX - KITCHEN_WALL_T,
  minZ: KITCHEN.minZ + KITCHEN_WALL_T,
  maxZ: KITCHEN.maxZ - KITCHEN_WALL_T,
};

/**
 * Height of the kitchen roof underside above (x, z) when (x, z) is inside the room, else null.
 * Hip roof with the ridge along X; used as the "ceiling" for follow-camera clearance
 * (same contract as templeRoofY).
 */
export function kitchenRoofY(x: number, z: number): number | null {
  const r = KITCHEN_INNER;
  if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) return null;
  const { eaveY: e, ridgeY: top, overhang: o, inset } = KITCHEN_ROOF;
  const z0 = KITCHEN.minZ - o;
  const z1 = KITCHEN.maxZ + o;
  const x0 = KITCHEN.minX - o;
  const x1 = KITCHEN.maxX + o;
  const halfD = (z1 - z0) / 2;
  const slope = 1 - Math.abs(z - (z0 + z1) / 2) / halfD; // 0 at eave, 1 at ridge line
  const hip = Math.min(x - x0, x1 - x) / inset; // ≥1 away from the hip ends
  return e + Math.min(slope, hip) * (top - e) - 0.08; // minus tile thickness margin
}

/** Roof-underside lookup for the follow camera: temple roof or kitchen roof. */
export function roofUndersideY(x: number, z: number): number | null {
  // The worship hall has no flat ceiling: the camera ceiling is the roof itself (its wooden
  // lining sits ≤ 0.07 m below templeRoofY; player.tsx keeps a 0.25 m margin).
  return templeRoofY(x, z) ?? kitchenRoofY(x, z);
}

/** Souvenir-room furniture footprints (world space) — shared by the scene and the colliders. */
export const SOUVENIR = {
  /** Display tables (centre X, Z) with half sizes. */
  tables: [
    { x: 1.4, z: -12.65, hx: 1.1, hz: 0.45 },
    { x: -4.6, z: -12.65, hx: 1.1, hz: 0.45 },
  ],
  /** Guestbook desk against the east wall, right of the doorway. */
  desk: { x: KITCHEN.maxX - KITCHEN_WALL_T - 0.4, z: -12.7, hx: 0.38, hz: 0.75 },
} as const;

/** Wall segments of the hollow kitchen (south wall split around the doorway). */
function kitchenWallBoxes(): [number, number, number, number][] {
  const { minX, maxX, minZ, maxZ } = KITCHEN;
  const t = KITCHEN_WALL_T;
  const d = KITCHEN_DOORWAY;
  return [
    [minX, maxX, minZ, minZ + t], // north
    [minX, minX + t, minZ, maxZ], // west
    [maxX - t, maxX, minZ, maxZ], // east
    [minX, d.x - d.halfW, maxZ - t, maxZ], // south, west of the doorway
    [d.x + d.halfW, maxX, maxZ - t, maxZ], // south, east of the doorway
  ];
}
export const KITCHEN_WALLS = kitchenWallBoxes();

export const GATE = {
  leftPillar: { minX: wx(378), maxX: wx(394) },
  rightPillar: { minX: wx(484), maxX: wx(500) },
  centerX: wx(439),
  z: wz(706),
};

export const FURNACE = { x: wx(112), z: wz(590) };
/** Notice board stands just inside the gate, east side (placement chosen for the game, not in the real site). */
export const NOTICE_BOARD = { x: wx(512), z: wz(650) };
export const BIG_TREE = { x: wx(200), z: wz(645) };
export const PALMS: [number, number, number][] = [
  [wx(352), wz(664), 8.2],
  [wx(322), wz(630), 8.8],
  [wx(360), wz(600), 7.8],
];
export const BONSAI: [number, number][] = [
  [wx(400), wz(260)],
  [wx(400), wz(420)],
  [wx(470), wz(600)],
];
export const BASIN = { minX: wx(486), maxX: wx(530), minZ: wz(300), maxZ: wz(372), h: 0.7 };
export const JAR = { x: wx(500), z: wz(290), r: 0.5 };
export const BENCH_Z = wz(530);
export const BENCH_XS: number[] = Array.from({ length: 8 }, (_, i) => wx(100 + i * 30));
export const NPC_POS: [number, number] = [6.3, 13.4];

/** Player spawn: on the road outside the gate, facing north (−Z). */
export const SPAWN: [number, number] = [GATE.centerX, 20.5];

/** Rounded front-left corner of the fence (centre + radius). */
export const CORNER = { cx: COMPOUND.minX + 1.2, cz: FRONT_Z - 1.2, r: 1.2 };

// ─── Collisions ──────────────────────────────────────────────────────────────
export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function box(minX: number, maxX: number, minZ: number, maxZ: number): Aabb {
  return { minX, maxX, minZ, maxZ };
}

function around(x: number, z: number, half: number): Aabb {
  return box(x - half, x + half, z - half, z + half);
}

/** Points on the rounded corner arc, from the west wall end (i=0) to the front fence start (i=N). */
export const CORNER_SEGMENTS = 5;
export function cornerPoint(i: number): [number, number] {
  const a = Math.PI + (i / CORNER_SEGMENTS) * (Math.PI / 2); // west → south-west → south
  return [CORNER.cx + Math.cos(a) * CORNER.r, CORNER.cz - Math.sin(a) * CORNER.r];
}

function buildColliders(): Aabb[] {
  const { minX, maxX, minZ } = COMPOUND;
  const list: Aabb[] = [
    // perimeter walls (back, west — stops at the rounded corner — east)
    box(minX - WALL_THICK, maxX + WALL_THICK, minZ - WALL_THICK, minZ),
    box(minX - WALL_THICK, minX, minZ, CORNER.cz),
    box(maxX, maxX + WALL_THICK, minZ, FRONT_Z + FRONT_THICK),
    // front fence: left part (from the corner to the lotus pillar)
    box(CORNER.cx, wx(338), FRONT_Z, FRONT_Z + FRONT_THICK),
    // lotus pillar + relief wing + gate pillars + right pillar + short right fence
    box(wx(338), wx(352), FRONT_Z - 0.1, FRONT_Z + 0.6),
    box(wx(352), wx(378), FRONT_Z, FRONT_Z + 0.35),
    box(GATE.leftPillar.minX, GATE.leftPillar.maxX, FRONT_Z - 0.2, FRONT_Z + 0.6),
    box(GATE.rightPillar.minX, GATE.rightPillar.maxX, FRONT_Z - 0.2, FRONT_Z + 0.6),
    box(wx(500), maxX, FRONT_Z, FRONT_Z + FRONT_THICK),
    // buildings
    // kitchen = walk-in souvenir room: hollow walls + doorway gap, display tables, guestbook desk
    ...KITCHEN_WALLS.map(([x0, x1, z0, z1]) => box(x0, x1, z0, z1)),
    ...SOUVENIR.tables.map((t) => box(t.x - t.hx, t.x + t.hx, t.z - t.hz, t.z + t.hz)),
    box(SOUVENIR.desk.x - SOUVENIR.desk.hx, SOUVENIR.desk.x + SOUVENIR.desk.hx, SOUVENIR.desk.z - SOUVENIR.desk.hz, SOUVENIR.desk.z + SOUVENIR.desk.hz),
    // temple = walk-in worship hall: wall segments (3 doorway gaps), interior columns, altars
    ...TEMPLE_WALLS.map(([x0, x1, z0, z1]) => box(x0, x1, z0, z1)),
    ...TEMPLE_HALL.columnXs.flatMap((x) => TEMPLE_HALL.columnZs.map((z) => around(x, z, TEMPLE_HALL.columnR + 0.03))),
    ...(Object.values(ALTARS) as AltarSpec[]).map((a) => box(TEMPLE_INNER.minX, a.frontX, a.z - a.collideHalfW, a.z + a.collideHalfW)),
    // basin + jar
    box(BASIN.minX, BASIN.maxX, BASIN.minZ, BASIN.maxZ),
    around(JAR.x, JAR.z, JAR.r),
    // joss-paper furnace
    box(FURNACE.x - 0.6, FURNACE.x + 0.6, FURNACE.z - 0.5, FURNACE.z + 0.5),
    // notice board (two posts + panel, faces west)
    box(NOTICE_BOARD.x - 0.15, NOTICE_BOARD.x + 0.15, NOTICE_BOARD.z - 1.05, NOTICE_BOARD.z + 1.05),
    // tree trunks, palms, bonsai, NPC
    around(BIG_TREE.x, BIG_TREE.z, 0.4),
    ...PALMS.map(([x, z]) => around(x, z, 0.15)),
    ...BONSAI.map(([x, z]) => around(x, z, 0.35)),
    around(NPC_POS[0], NPC_POS[1], 0.3),
    // stone benches (slab + brick block)
    ...BENCH_XS.map((x) => box(x, x + 1.5, BENCH_Z, BENCH_Z + 0.45)),
    // porch columns
    ...TEMPLE.columnZ.map((z) => around(TEMPLE.columnX, z, 0.2)),
  ];
  // rounded corner arc segments
  for (let i = 0; i <= CORNER_SEGMENTS; i++) {
    const [x, z] = cornerPoint(i);
    list.push(around(x, z, 0.25));
  }
  return list;
}

export const COLLIDERS: Aabb[] = buildColliders();

/** Outer limits of the walkable world (grass + road around the compound). */
export const WORLD_BOUNDS: Aabb = { minX: COMPOUND.minX - 23, maxX: COMPOUND.maxX + 28, minZ: -21, maxZ: 25 };

// ─── Interaction points ──────────────────────────────────────────────────────
export type InteractionPointId =
  | 'npc-gate'
  | 'incense'
  | 'altar-left'
  | 'altar-right'
  | 'joss-furnace'
  | 'fish-basin'
  | 'notice-board'
  | 'honor-board'
  | 'souvenir-room'
  | 'guestbook';


export interface InteractionPoint {
  id: InteractionPointId;
  label: string;
  x: number;
  z: number;
  /** Activation radius (m) measured from the player's feet. */
  radius: number;
}

export const INTERACTION_POINTS: InteractionPoint[] = [
  { id: 'npc-gate', label: 'Cụ từ', x: NPC_POS[0], z: NPC_POS[1], radius: 1.6 },
  // inside the worship hall, on the primary worship spot of each altar
  { id: 'incense', label: 'Thắp hương', x: primaryWorshipSpot('center').x, z: primaryWorshipSpot('center').z, radius: 1.5 },
  { id: 'altar-left', label: 'Ban thờ bên trái', x: primaryWorshipSpot('left').x, z: primaryWorshipSpot('left').z, radius: 1.3 },
  { id: 'altar-right', label: 'Ban thờ bên phải', x: primaryWorshipSpot('right').x, z: primaryWorshipSpot('right').z, radius: 1.3 },
  { id: 'joss-furnace', label: 'Lò hóa vàng', x: FURNACE.x, z: FURNACE.z + 0.9, radius: 1.5 },
  { id: 'fish-basin', label: 'Ang nước & bể cá', x: BASIN.minX - 0.7, z: (BASIN.minZ + BASIN.maxZ) / 2, radius: 1.6 },
  { id: 'notice-board', label: 'Bảng tin', x: NOTICE_BOARD.x - 1.0, z: NOTICE_BOARD.z, radius: 1.5 },
  { id: 'honor-board', label: 'Bảng vàng', x: TEMPLE.maxX + 0.7, z: TEMPLE.maxZ - 0.4, radius: 1.4 },
  // inside the souvenir room: photo exhibition (main display table) + guestbook desk
  { id: 'souvenir-room', label: 'Ảnh lưu niệm', x: SOUVENIR.tables[0].x, z: SOUVENIR.tables[0].z, radius: 1.9 },
  { id: 'guestbook', label: 'Sổ lưu bút', x: SOUVENIR.desk.x - 0.95, z: SOUVENIR.desk.z, radius: 1.4 },
];

// ─── Camera blockers (keep the follow camera out of walls) ───────────────────
export interface CameraBlocker extends Aabb {
  /** Height (m) up to which the box blocks the camera. */
  h: number;
  /** Height (m) it starts from (default: the floor). */
  y0?: number;
}

export const CAMERA_BLOCKERS: CameraBlocker[] = [
  // temple / worship hall: wall slabs (same 4.6 m as the old solid body, the roof check above
  // that is done by roofUndersideY) + the lintels: the camera may follow the player out through an
  // open door (constrainTempleCamera keeps it inside while the player is).
  ...TEMPLE_WALLS.map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ, h: 4.6 })),
  // altars (central altar up to the shrine crest) keep the camera from clipping into them
  ...(Object.values(ALTARS) as AltarSpec[]).map((a) => ({
    minX: TEMPLE_INNER.minX,
    maxX: a.frontX,
    minZ: a.z - a.halfW,
    maxZ: a.z + a.halfW,
    h: a.id === 'center' ? 2.9 : 2.1,
  })),
  ...TEMPLE.doorZ.map((z) => ({
    minX: TEMPLE.maxX - TEMPLE_WALL_T,
    maxX: TEMPLE.maxX,
    minZ: z - TEMPLE_DOORWAY.halfW,
    maxZ: z + TEMPLE_DOORWAY.halfW,
    y0: TEMPLE_DOORWAY.h,
    h: 4.6,
  })),
  // kitchen / souvenir room: wall slabs only (doorway left open) so the camera can follow inside;
  // the roof underside is handled by kitchenRoofY / roofUndersideY.
  ...KITCHEN_WALLS.map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ, h: KITCHEN.wallH + 0.2 })),
  // Doorway: CameraBlocker has no min height, so the lintel is modelled as a full-height slab.
  // Effect: once the player is inside, the camera is pulled into the room instead of peering
  // through the door opening from the yard (the camera only goes close-up while crossing it).
  {
    minX: KITCHEN_DOORWAY.x - KITCHEN_DOORWAY.halfW,
    maxX: KITCHEN_DOORWAY.x + KITCHEN_DOORWAY.halfW,
    minZ: KITCHEN.maxZ - KITCHEN_WALL_T,
    maxZ: KITCHEN.maxZ,
    h: KITCHEN.wallH + 0.2,
  },
  { minX: COMPOUND.minX - WALL_THICK, maxX: COMPOUND.maxX + WALL_THICK, minZ: COMPOUND.minZ - WALL_THICK, maxZ: COMPOUND.minZ, h: FENCE_HEIGHT },
  { minX: COMPOUND.minX - WALL_THICK, maxX: COMPOUND.minX, minZ: COMPOUND.minZ, maxZ: FRONT_Z, h: FENCE_HEIGHT },
  { minX: COMPOUND.maxX, maxX: COMPOUND.maxX + WALL_THICK, minZ: COMPOUND.minZ, maxZ: FRONT_Z, h: FENCE_HEIGHT },
  { minX: COMPOUND.minX, maxX: GATE.leftPillar.maxX, minZ: FRONT_Z, maxZ: FRONT_Z + FRONT_THICK, h: FENCE_HEIGHT },
  { minX: GATE.rightPillar.minX, maxX: COMPOUND.maxX, minZ: FRONT_Z, maxZ: FRONT_Z + FRONT_THICK, h: FENCE_HEIGHT },
];
