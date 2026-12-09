/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/buildings.tsx
 * @description Low-poly buildings of the temple grounds: main temple (hip-and-gable roof,
 *              east porch; hollow walk-in worship hall with 3 open doorways — interior in
 *              worship-hall/), kitchen (hollow walk-in souvenir room with roof cut-away), joss-paper
 *              furnace, gate, perimeter walls + front fence.
 *              Dimensions follow draw_khuon_vien.py / draw_mat_dung.py / draw_cong.py.
 * @version 1.2.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  COLORS,
  COMPOUND,
  CORNER,
  CORNER_SEGMENTS,
  FENCE_HEIGHT,
  FRONT_THICK,
  FRONT_Z,
  FURNACE,
  GATE,
  KITCHEN,
  KITCHEN_DOORWAY,
  KITCHEN_DOOR_XS,
  KITCHEN_INNER,
  KITCHEN_ROOF,
  KITCHEN_WALLS,
  KITCHEN_WALL_T,
  TEMPLE,
  TEMPLE_DOORWAY,
  TEMPLE_ROOF,
  TEMPLE_WALLS,
  TEMPLE_WALL_T,
  WALL_THICK,
  cornerPoint,
  kitchenRoofY,
  templeRoofY,
  wx,
} from './layout-data';
import { Block, BoxInstances, BoxMinMax, Roof, type BoxInstance } from './primitives';
import { usePanelTexture, useSignTexture, type PanelKind } from './textures';
import { WorshipHall } from './worship-hall/worship-hall';

// ─── Main temple ─────────────────────────────────────────────────────────────

/** Roof underside height above a given X on the east slope (for porch columns). */
const eastRoofY = (x: number) =>
  TEMPLE.eaveY + ((TEMPLE_ROOF.x1 - x) / (TEMPLE_ROOF.x1 - TEMPLE.ridgeX)) * (TEMPLE.ridgeY - TEMPLE.eaveY);

/**
 * Vertical infill between the wall top and the roof underside along a straight wall line
 * (the roof sits above the 3.8 m walls; the old solid body hid that gap). Double-sided strip
 * sampled along the line so it follows the hips and slopes.
 */
function RoofInfill({ from, to, y0, color }: { from: [number, number]; to: [number, number]; y0: number; color: string }) {
  const geom = useMemo(() => {
    const steps = 48;
    const pos: number[] = [];
    const at = (t: number): [number, number, number] => {
      const x = from[0] + (to[0] - from[0]) * t;
      const z = from[1] + (to[1] - from[1]) * t;
      return [x, z, Math.max(y0, (templeRoofY(x, z) ?? y0) - 0.02)];
    };
    for (let i = 0; i < steps; i++) {
      const [ax, az, ay] = at(i / steps);
      const [bx, bz, by] = at((i + 1) / steps);
      pos.push(ax, y0, az, bx, y0, bz, bx, by, bz, ax, y0, az, bx, by, bz, ax, ay, az);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }, [from, to, y0]);
  useEffect(() => () => geom.dispose(), [geom]);
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color={color} side={THREE.DoubleSide} />
    </mesh>
  );
}

const T_HALF = TEMPLE_WALL_T / 2;
/** Wall centre lines (north, south, west, east) for the roof infill. */
const INFILL_LINES: [[number, number], [number, number]][] = [
  [[TEMPLE.minX, TEMPLE.minZ + T_HALF], [TEMPLE.maxX, TEMPLE.minZ + T_HALF]],
  [[TEMPLE.minX, TEMPLE.maxZ - T_HALF], [TEMPLE.maxX, TEMPLE.maxZ - T_HALF]],
  [[TEMPLE.minX + T_HALF, TEMPLE.minZ], [TEMPLE.minX + T_HALF, TEMPLE.maxZ]],
  [[TEMPLE.maxX - T_HALF, TEMPLE.minZ], [TEMPLE.maxX - T_HALF, TEMPLE.maxZ]],
];

/** East-facade wall segments (between the doorways) for the plinth. */
const FACADE_SEGMENTS = TEMPLE_WALLS.filter(([x0]) => Math.abs(x0 - (TEMPLE.maxX - TEMPLE_WALL_T)) < 1e-6);

export function Temple() {
  const { minX, maxX, minZ, maxZ, wallH, ridgeX, ridgeY } = TEMPLE;
  const t = TEMPLE_WALL_T;
  const door = TEMPLE_DOORWAY;
  const colH = eastRoofY(TEMPLE.columnX);
  const gableZs = [TEMPLE_ROOF.z0 + TEMPLE_ROOF.inset, TEMPLE_ROOF.z1 - TEMPLE_ROOF.inset];
  const midZ = (minZ + maxZ) / 2;
  const P = 0.06; // plinth overhang outside the wall face
  return (
    <group>
      {/* hollow shell: wall slabs (east facade split around the 3 doorways) + lintels + infill to the roof */}
      {TEMPLE_WALLS.map(([x0, x1, z0, z1], i) => (
        <BoxMinMax key={i} min={[x0, 0, z0]} max={[x1, wallH, z1]} color={COLORS.cream} />
      ))}
      {TEMPLE.doorZ.map((z) => (
        <BoxMinMax key={z} min={[maxX - t, door.h, z - door.halfW]} max={[maxX, wallH, z + door.halfW]} color={COLORS.cream} />
      ))}
      {INFILL_LINES.map(([a, b], i) => (
        <RoofInfill key={i} from={a} to={b} y0={wallH - 0.01} color={COLORS.cream} />
      ))}
      {/* plinth around the outside, broken at the doorways */}
      <BoxMinMax min={[minX - P, 0, minZ - P]} max={[maxX + P, 0.3, minZ + 0.02]} color={COLORS.stoneDark} castShadow={false} />
      <BoxMinMax min={[minX - P, 0, maxZ - 0.02]} max={[maxX + P, 0.3, maxZ + P]} color={COLORS.stoneDark} castShadow={false} />
      <BoxMinMax min={[minX - P, 0, minZ]} max={[minX + 0.02, 0.3, maxZ]} color={COLORS.stoneDark} castShadow={false} />
      {FACADE_SEGMENTS.map(([, , z0, z1]) => (
        <BoxMinMax key={z0} min={[maxX - 0.02, 0, z0]} max={[maxX + P, 0.3, z1]} color={COLORS.stoneDark} castShadow={false} />
      ))}
      {/* frieze above the facade, under the porch roof */}
      <BoxMinMax min={[maxX - 0.1, wallH, minZ]} max={[maxX + 0.02, 4.4, maxZ]} color={COLORS.doorDark} />
      {/* porch floor (terracotta) + stone step */}
      <BoxMinMax min={[maxX, 0, minZ]} max={[TEMPLE.porchMaxX - 0.3, 0.06, maxZ]} color={COLORS.porchFloor} castShadow={false} />
      <BoxMinMax min={[TEMPLE.porchMaxX - 0.3, 0, minZ]} max={[TEMPLE.porchMaxX, 0.04, maxZ]} color={COLORS.stone} castShadow={false} />
      {/* three red double doors on the east facade, swung fully open against the inner wall face */}
      {TEMPLE.doorZ.map((z) => (
        <group key={z}>
          {/* dark frame + lintel trim on the outside, low stone threshold */}
          <BoxMinMax min={[maxX - 0.02, 0, z - door.halfW - 0.12]} max={[maxX + 0.08, door.h + 0.12, z - door.halfW]} color={COLORS.doorDark} castShadow={false} />
          <BoxMinMax min={[maxX - 0.02, 0, z + door.halfW]} max={[maxX + 0.08, door.h + 0.12, z + door.halfW + 0.12]} color={COLORS.doorDark} castShadow={false} />
          <BoxMinMax min={[maxX - 0.02, door.h, z - door.halfW - 0.12]} max={[maxX + 0.08, door.h + 0.14, z + door.halfW + 0.12]} color={COLORS.doorDark} castShadow={false} />
          <BoxMinMax min={[maxX - t - 0.02, 0, z - door.halfW]} max={[maxX + 0.1, 0.035, z + door.halfW]} color={COLORS.stone} castShadow={false} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Block
                position={[maxX - t - 0.03, door.h / 2 + 0.02, z + s * door.halfW * 1.5]}
                size={[0.05, door.h - 0.06, door.halfW - 0.03]}
                color={COLORS.door}
                castShadow={false}
              />
              <Block position={[maxX - t - 0.065, 1.45, z + s * (door.halfW + 0.12)]} size={[0.03, 0.12, 0.08]} color={COLORS.gold} castShadow={false} />
            </group>
          ))}
        </group>
      ))}
      {/* round dark-grey porch columns */}
      {TEMPLE.columnZ.map((z) => (
        <mesh key={z} position={[TEMPLE.columnX, colH / 2, z]} castShadow>
          <cylinderGeometry args={[0.16, 0.19, colH, 8]} />
          <meshStandardMaterial color={COLORS.stoneDarker} flatShading />
        </mesh>
      ))}
      {/* red window on the south gable wall (faces the gate) */}
      <BoxMinMax min={[ridgeX - 0.6, 1.3, maxZ]} max={[ridgeX + 0.6, 2.5, maxZ + 0.06]} color={COLORS.door} castShadow={false} />
      <BoxMinMax min={[ridgeX - 0.03, 1.3, maxZ + 0.06]} max={[ridgeX + 0.03, 2.5, maxZ + 0.08]} color={COLORS.doorDark} castShadow={false} />
      {/* roof */}
      <Roof
        {...TEMPLE_ROOF}
        ridgeX={ridgeX}
        eaveY={TEMPLE.eaveY}
        gableY={TEMPLE.gableY}
        ridgeY={ridgeY}
        hookSize={0.55}
        ridgeSize={0.3}
      />
      {/* yellow plaque + vent on the south gable triangle */}
      <Block position={[ridgeX, 7.0, gableZs[1] + 0.04]} size={[0.85, 0.5, 0.06]} color="#e8c450" castShadow={false} />
      {[-0.25, 0, 0.25].map((dx) => (
        <Block key={dx} position={[ridgeX + dx, 7.0, gableZs[1] + 0.08]} size={[0.12, 0.22, 0.02]} color="#962820" castShadow={false} />
      ))}
      <Block position={[ridgeX, 6.45, gableZs[1] + 0.04]} size={[0.32, 0.2, 0.05]} color={COLORS.stoneDark} castShadow={false} />
      {/* ridge-end posts */}
      {gableZs.map((z) => (
        <Block key={z} position={[ridgeX, ridgeY + 0.35, z]} size={[0.28, 0.75, 0.28]} color={COLORS.stone} />
      ))}
      {/* two dragons facing the pearl on the ridge */}
      <mesh position={[ridgeX, ridgeY + 0.55, midZ]} castShadow>
        <icosahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color={COLORS.gold} flatShading emissive={COLORS.goldDark} emissiveIntensity={0.3} />
      </mesh>
      {[-1, 1].map((d) => (
        <group key={d} position={[ridgeX, ridgeY + 0.35, midZ + d * 1.4]} rotation={[d * 0.35, 0, 0]}>
          <Block position={[0, 0, 0]} size={[0.16, 0.22, 1.6]} color={COLORS.stoneDarker} />
          <Block position={[0, 0.2, -d * 0.75]} size={[0.2, 0.26, 0.3]} color={COLORS.stoneDarker} />
        </group>
      ))}
      {/* walk-in worship hall: floor, columns, roof frame, three altars, incense smoke, lights */}
      <WorshipHall />
    </group>
  );
}

// ─── Kitchen along the back wall = walk-in souvenir room ─────────────────────
const KITCHEN_EYE_Y = 1.4; // follow-camera target height (player.tsx EYE_HEIGHT)
const CUTAWAY_MARGIN = 0.15;

/**
 * Hides the roof (and its interior beams) when the follow camera looks at a player inside the
 * room from outside / above the roof — a dollhouse cut-away so the roof never hides the player.
 * The camera target is where the view ray crosses the eye-height plane.
 */
function useKitchenCutaway() {
  const roof = useRef<THREE.Group>(null);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const g = roof.current;
    if (!g) return;
    camera.getWorldDirection(dir);
    let targetInside = false;
    if (dir.y < -0.01) {
      const t = (KITCHEN_EYE_Y - camera.position.y) / dir.y;
      const x = camera.position.x + dir.x * t;
      const z = camera.position.z + dir.z * t;
      const r = KITCHEN_INNER;
      targetInside =
        x > r.minX - CUTAWAY_MARGIN && x < r.maxX + CUTAWAY_MARGIN && z > r.minZ - CUTAWAY_MARGIN && z < r.maxZ + CUTAWAY_MARGIN;
    }
    const ceil = kitchenRoofY(camera.position.x, camera.position.z);
    const cameraInside = ceil !== null && camera.position.y < ceil;
    const visible = !(targetInside && !cameraInside);
    if (g.visible !== visible) g.visible = visible;
  });
  return roof;
}

export function Kitchen() {
  const { minX, maxX, minZ, maxZ, wallH } = KITCHEN;
  const t = KITCHEN_WALL_T;
  const d = KITCHEN_DOORWAY;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const halfLen = (maxX - minX) / 2 + KITCHEN_ROOF.overhang;
  const halfDepth = (maxZ - minZ) / 2 + KITCHEN_ROOF.overhang;
  const inner = KITCHEN_INNER;
  const doorL = d.x - d.halfW;
  const doorR = d.x + d.halfW;
  const roofRef = useKitchenCutaway();
  return (
    <group>
      {/* hollow shell: wall slabs (south wall split around the doorway) + lintel */}
      {KITCHEN_WALLS.map(([x0, x1, z0, z1], i) => (
        <BoxMinMax key={i} min={[x0, 0, z0]} max={[x1, wallH, z1]} color={COLORS.cream} />
      ))}
      <BoxMinMax min={[doorL, d.h, maxZ - t]} max={[doorR, wallH, maxZ]} color={COLORS.cream} />
      {/* stone plinth along the facade, broken by a low threshold at the doorway */}
      <BoxMinMax min={[minX - 0.05, 0, maxZ - 0.1]} max={[doorL, 0.25, maxZ + 0.05]} color={COLORS.stoneDark} castShadow={false} />
      <BoxMinMax min={[doorR, 0, maxZ - 0.1]} max={[maxX + 0.05, 0.25, maxZ + 0.05]} color={COLORS.stoneDark} castShadow={false} />
      <BoxMinMax min={[doorL, 0, maxZ - t - 0.02]} max={[doorR, 0.035, maxZ + 0.12]} color={COLORS.stone} castShadow={false} />
      {/* painted (closed) doors; the walk-in doorway gets a frame and two leaves swung inward */}
      {KITCHEN_DOOR_XS.filter((x) => Math.abs(x - d.x) > 0.01).map((x) => (
        <BoxMinMax key={x} min={[x - 0.45, 0.25, maxZ]} max={[x + 0.45, 2.3, maxZ + 0.06]} color={COLORS.door} castShadow={false} />
      ))}
      <BoxMinMax min={[doorL - 0.12, 0, maxZ - 0.02]} max={[doorL, d.h + 0.12, maxZ + 0.08]} color={COLORS.doorDark} castShadow={false} />
      <BoxMinMax min={[doorR, 0, maxZ - 0.02]} max={[doorR + 0.12, d.h + 0.12, maxZ + 0.08]} color={COLORS.doorDark} castShadow={false} />
      <BoxMinMax min={[doorL - 0.12, d.h, maxZ - 0.02]} max={[doorR + 0.12, d.h + 0.14, maxZ + 0.08]} color={COLORS.doorDark} castShadow={false} />
      {[
        [doorL, -1],
        [doorR, 1],
      ].map(([hx, side]) => (
        // leaves swung fully open, resting against the inner face of the south wall
        <group key={side} position={[hx, 0, maxZ - t - 0.04]} rotation={[0, side * -(Math.PI - 0.06), 0]}>
          <Block position={[(-side * d.halfW) / 2, d.h / 2 + 0.02, 0]} size={[d.halfW - 0.02, d.h - 0.06, 0.05]} color={COLORS.door} castShadow={false} />
        </group>
      ))}
      {/* interior: polished terracotta floor + soft warm light */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(inner.minX + inner.maxX) / 2, 0.012, (inner.minZ + inner.maxZ) / 2]} receiveShadow>
        <planeGeometry args={[inner.maxX - inner.minX, inner.maxZ - inner.minZ]} />
        <meshStandardMaterial color="#b97a54" />
      </mesh>
      <BoxMinMax min={[inner.minX, wallH - 0.25, inner.minZ]} max={[inner.maxX, wallH, inner.minZ + 0.06]} color={COLORS.doorDark} castShadow={false} />
      <BoxMinMax min={[inner.minX, wallH - 0.25, inner.maxZ - 0.06]} max={[inner.maxX, wallH, inner.maxZ]} color={COLORS.doorDark} castShadow={false} />
      {[-5.5, 0.5, 5.6].map((x) => (
        <pointLight key={x} position={[x, 3.0, cz]} color="#ffd8a8" intensity={5} distance={8} decay={1.4} />
      ))}
      {/* roof (ridge runs east–west → rotate a Z-ridge roof by 90°) + exposed beams inside */}
      <group ref={roofRef}>
        <group position={[cx, 0, cz]} rotation={[0, Math.PI / 2, 0]}>
          <Roof
            x0={-halfDepth}
            x1={halfDepth}
            z0={-halfLen}
            z1={halfLen}
            ridgeX={0}
            eaveY={KITCHEN_ROOF.eaveY}
            ridgeY={KITCHEN_ROOF.ridgeY}
            inset={KITCHEN_ROOF.inset}
            color={COLORS.tileOld}
            hookSize={0.5}
          />
        </group>
        <BoxMinMax min={[inner.minX + 1.2, KITCHEN_ROOF.ridgeY - 0.32, cz - 0.08]} max={[inner.maxX - 1.2, KITCHEN_ROOF.ridgeY - 0.16, cz + 0.08]} color={COLORS.trunk} castShadow={false} />
        {[-7.6, -3.8, 0, 3.8, 7.6].map((dx) => (
          <BoxMinMax key={dx} min={[cx + dx - 0.07, wallH - 0.05, inner.minZ]} max={[cx + dx + 0.07, wallH + 0.1, inner.maxZ]} color={COLORS.trunk} castShadow={false} />
        ))}
      </group>
    </group>
  );
}

// ─── Joss-paper furnace (two-tier mini pagoda) ───────────────────────────────
export function JossFurnace() {
  return (
    <group position={[FURNACE.x, 0, FURNACE.z]}>
      <Block position={[0, 1.4, 0]} size={[1.1, 2.8, 1.0]} color={COLORS.stoneLight} />
      <Block position={[0, 0.12, 0]} size={[1.2, 0.24, 1.1]} color={COLORS.stone} />
      {/* mouth facing south with a glowing fire */}
      <Block position={[0, 1.85, 0.5]} size={[0.7, 0.9, 0.04]} color={COLORS.ink} castShadow={false} />
      <mesh position={[0, 1.6, 0.53]}>
        <boxGeometry args={[0.42, 0.36, 0.02]} />
        <meshStandardMaterial color="#f07820" emissive="#f07820" emissiveIntensity={0.8} flatShading />
      </mesh>
      <Roof x0={-0.95} x1={0.95} z0={-0.9} z1={0.9} ridgeX={0} eaveY={2.8} ridgeY={3.3} inset={0.6} hookSize={0.25} ridgeSize={0.1} />
      <Block position={[0, 3.6, 0]} size={[0.7, 1.0, 0.65]} color={COLORS.stoneLight} />
      <Roof x0={-0.75} x1={0.75} z0={-0.7} z1={0.7} ridgeX={0} eaveY={4.1} ridgeY={4.5} inset={0.5} hookSize={0.2} ridgeSize={0.08} />
      <mesh position={[0, 4.65, 0]}>
        <icosahedronGeometry args={[0.12, 0]} />
        <meshStandardMaterial color={COLORS.stoneLight} flatShading />
      </mesh>
      <mesh position={[0, 4.85, 0]}>
        <coneGeometry args={[0.05, 0.18, 4]} />
        <meshStandardMaterial color={COLORS.gold} flatShading />
      </mesh>
    </group>
  );
}

// ─── Gate ────────────────────────────────────────────────────────────────────
const LEAF_LEN = 2.25;
const LEAF_H = 2.6;
const LEAF_OPEN = (80 * Math.PI) / 180;

function leafBars(dir: 1 | -1): BoxInstance[] {
  const bars: BoxInstance[] = [];
  for (let i = 0; i <= 13; i++) {
    const x = dir * (0.04 + (i * (LEAF_LEN - 0.08)) / 13);
    bars.push({ position: [x, LEAF_H / 2 + 0.05, 0], size: [0.035, LEAF_H, 0.035] });
  }
  for (const y of [0.15, 0.9, 1.9, LEAF_H]) {
    bars.push({ position: [(dir * LEAF_LEN) / 2, y, 0], size: [LEAF_LEN, 0.06, 0.05] });
  }
  return bars;
}
const LEFT_LEAF = leafBars(1);
const RIGHT_LEAF = leafBars(-1);

/** Navy couplet marks on the white pillar panels (both faces of both pillars). */
const COUPLET_MARKS: BoxInstance[] = [-2.65, 2.65].flatMap((x) =>
  [-0.42, 0.42].flatMap((z) =>
    Array.from({ length: 7 }, (_, i) => ({
      position: [x, 0.7 + i * 0.4, z] as [number, number, number],
      size: [0.22, 0.2, 0.02] as [number, number, number],
    })),
  ),
);

export function Gate() {
  const sign = useSignTexture('NHÀ THỜ HỌ PHAN');
  const pillarX = (GATE.leftPillar.maxX + GATE.leftPillar.minX) / 2 - GATE.centerX;
  const rel = (px: number) => wx(px) - GATE.centerX;
  return (
    <group position={[GATE.centerX, 0, GATE.z]}>
      {/* two big grey pillars with white couplet panels */}
      {[pillarX, -pillarX].map((x) => (
        <group key={x}>
          <Block position={[x, 1.9, 0]} size={[0.8, 3.8, 0.8]} color={COLORS.stone} />
          <Block position={[x, 2.0, 0]} size={[0.5, 3.2, 0.82]} color="#e4e6e4" />
        </group>
      ))}
      <BoxInstances items={COUPLET_MARKS} color="#222c60" castShadow={false} />
      {/* gold iron gate, swung open inward */}
      <group position={[-2.25, 0, 0]} rotation={[0, LEAF_OPEN, 0]}>
        <BoxInstances items={LEFT_LEAF} color={COLORS.gold} />
      </group>
      <group position={[2.25, 0, 0]} rotation={[0, -LEAF_OPEN, 0]}>
        <BoxInstances items={RIGHT_LEAF} color={COLORS.gold} />
      </group>
      {/* lower roof tier (ridge along X) */}
      <group rotation={[0, Math.PI / 2, 0]}>
        <Roof x0={-0.95} x1={0.95} z0={-3.55} z1={3.55} ridgeX={0} eaveY={3.8} ridgeY={4.35} inset={0.9} hookSize={0.5} ridgeSize={0.14} />
      </group>
      {/* middle band with the sign + rosette blocks */}
      <Block position={[0, 4.7, 0]} size={[4.9, 0.85, 0.6]} color={COLORS.stoneLight} />
      {[-2.0, 2.0].map((x) => (
        <Block key={x} position={[x, 4.7, 0.31]} size={[0.6, 0.6, 0.04]} color={COLORS.stone} castShadow={false} />
      ))}
      <mesh position={[0, 4.7, 0.31]}>
        <planeGeometry args={[3.1, 0.58]} />
        <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.25} />
      </mesh>
      {/* upper roof tier */}
      <group rotation={[0, Math.PI / 2, 0]}>
        <Roof x0={-0.75} x1={0.75} z0={-2.95} z1={2.95} ridgeX={0} eaveY={5.1} ridgeY={5.65} inset={0.7} hookSize={0.4} ridgeSize={0.18} />
      </group>
      {/* ridge-end posts + gold sun */}
      {[-2.25, 2.25].map((x) => (
        <Block key={x} position={[x, 5.95, 0]} size={[0.25, 0.65, 0.25]} color={COLORS.stone} />
      ))}
      <mesh position={[0, 6.1, 0]} castShadow>
        <icosahedronGeometry args={[0.24, 0]} />
        <meshStandardMaterial color={COLORS.gold} flatShading emissive={COLORS.goldDark} emissiveIntensity={0.4} />
      </mesh>
      {/* lotus-bud pillar + relief wing on the left */}
      <Block position={[(rel(338) + rel(352)) / 2, 1.5, 0.15]} size={[0.7, 3.0, 0.7]} color={COLORS.stone} />
      <Block position={[(rel(338) + rel(352)) / 2, 3.05, 0.15]} size={[0.9, 0.15, 0.9]} color={COLORS.stoneLight} />
      <mesh position={[(rel(338) + rel(352)) / 2, 3.65, 0.15]} castShadow>
        <coneGeometry args={[0.28, 1.1, 6]} />
        <meshStandardMaterial color="#dee2e4" flatShading />
      </mesh>
      <BoxMinMax min={[rel(352), 0, -0.05]} max={[rel(378), 2.4, 0.3]} color={COLORS.stone} />
      <BoxMinMax min={[rel(355), 0.3, 0.3]} max={[rel(375), 2.1, 0.33]} color="#e4e6e4" castShadow={false} />
      {/* small right pillar */}
      <BoxMinMax min={[rel(504), 0, -0.05]} max={[rel(514), 2.6, 0.45]} color={COLORS.stone} />
    </group>
  );
}

// ─── Perimeter walls + front fence ───────────────────────────────────────────
const POST_SPACING = 1.8;

function wallPosts(): BoxInstance[] {
  const { minX, maxX, minZ } = COMPOUND;
  const posts: BoxInstance[] = [];
  const size: [number, number, number] = [0.5, FENCE_HEIGHT + 0.2, 0.5];
  for (let x = minX; x <= maxX + 0.01; x += POST_SPACING) {
    posts.push({ position: [x, size[1] / 2, minZ - WALL_THICK / 2], size });
  }
  for (let z = minZ + POST_SPACING; z < FRONT_Z; z += POST_SPACING) {
    if (z < CORNER.cz) posts.push({ position: [minX - WALL_THICK / 2, size[1] / 2, z], size });
    posts.push({ position: [maxX + WALL_THICK / 2, size[1] / 2, z], size });
  }
  return posts;
}
const WALL_POSTS = wallPosts();

const PANEL_KINDS: PanelKind[] = ['village', 'flowers', 'hills', 'flowers', 'waterfall'];

function FencePanel({ kind, x, width }: { kind: PanelKind; x: number; width: number }) {
  const tex = usePanelTexture(kind);
  return (
    <mesh position={[x, 1.0, FRONT_Z + FRONT_THICK + 0.005]}>
      <planeGeometry args={[width, 1.4]} />
      <meshStandardMaterial map={tex} />
    </mesh>
  );
}

function CornerArc() {
  const segs = Array.from({ length: CORNER_SEGMENTS }, (_, i) => {
    const [ax, az] = cornerPoint(i);
    const [bx, bz] = cornerPoint(i + 1);
    const len = Math.hypot(bx - ax, bz - az) + 0.05;
    const angle = Math.atan2(-(bz - az), bx - ax);
    return { x: (ax + bx) / 2, z: (az + bz) / 2, len, angle };
  });
  return (
    <>
      {segs.map((s, i) => (
        <Block key={i} position={[s.x, FENCE_HEIGHT / 2, s.z]} size={[s.len, FENCE_HEIGHT, FRONT_THICK]} rotationY={s.angle} color={COLORS.stone} />
      ))}
    </>
  );
}

export function Perimeter() {
  const { minX, maxX, minZ } = COMPOUND;
  const fenceStart = CORNER.cx;
  const fenceEnd = wx(338);
  const panelCount = PANEL_KINDS.length;
  const slot = (fenceEnd - fenceStart) / panelCount;
  return (
    <group>
      {/* yellow side + back walls */}
      <BoxMinMax min={[minX - WALL_THICK, 0, minZ - WALL_THICK]} max={[maxX + WALL_THICK, FENCE_HEIGHT, minZ]} color={COLORS.wallYellow} />
      <BoxMinMax min={[minX - WALL_THICK, 0, minZ]} max={[minX, FENCE_HEIGHT, CORNER.cz]} color={COLORS.wallYellow} />
      <BoxMinMax min={[maxX, 0, minZ]} max={[maxX + WALL_THICK, FENCE_HEIGHT, FRONT_Z + FRONT_THICK]} color={COLORS.wallYellow} />
      <BoxInstances items={WALL_POSTS} color={COLORS.stone} />
      {/* grey front fence with painted landscape panels (road side) */}
      <BoxMinMax min={[fenceStart, 0, FRONT_Z]} max={[fenceEnd, FENCE_HEIGHT, FRONT_Z + FRONT_THICK]} color={COLORS.stone} />
      <BoxMinMax min={[fenceStart, FENCE_HEIGHT, FRONT_Z - 0.05]} max={[fenceEnd, FENCE_HEIGHT + 0.1, FRONT_Z + FRONT_THICK + 0.05]} color={COLORS.stoneLight} />
      {PANEL_KINDS.map((kind, i) => (
        <FencePanel key={i} kind={kind} x={fenceStart + slot * (i + 0.5)} width={slot - 0.3} />
      ))}
      <CornerArc />
      {/* short fence right of the gate */}
      <BoxMinMax min={[wx(514), 0, FRONT_Z]} max={[maxX + WALL_THICK, FENCE_HEIGHT, FRONT_Z + FRONT_THICK]} color={COLORS.stone} />
    </group>
  );
}
