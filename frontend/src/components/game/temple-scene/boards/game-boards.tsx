/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/boards/game-boards.tsx
 * @description 3D notice board (free-standing, small tiled roof, pinned papers; faces west
 *              toward the player's approach point) and gilded honor board ("Bảng vàng") mounted
 *              on the temple's east facade at the south end of the porch. Visual only.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { COLORS, NOTICE_BOARD, TEMPLE } from '../layout-data';
import { Block } from '../primitives';
import { useHonorBoardTexture, useNoticeBoardTexture } from './board-textures';

const WOOD = '#5e4028';
const WOOD_DARK = '#432c1a';

/** Roof slab tilt (rad) and geometry for the notice board's little gable roof. */
const ROOF_TILT = 0.5;
const ROOF_HALF_DEPTH = 0.3;
const ROOF_RIDGE_Y = 2.66;

// ─── Notice board ────────────────────────────────────────────────────────────
// Local frame: +Z = front (rotated to face world −X / west), X = across the board.

function NoticeBoard() {
  const tex = useNoticeBoardTexture();
  const slabY = ROOF_RIDGE_Y - Math.sin(ROOF_TILT) * ROOF_HALF_DEPTH;
  const slabZ = Math.cos(ROOF_TILT) * ROOF_HALF_DEPTH;
  return (
    <group position={[NOTICE_BOARD.x, 0, NOTICE_BOARD.z]} rotation={[0, -Math.PI / 2, 0]}>
      {/* posts on stone footings */}
      {[-0.98, 0.98].map((x) => (
        <group key={x}>
          <Block position={[x, 0.1, 0]} size={[0.3, 0.2, 0.3]} color={COLORS.stone} />
          <Block position={[x, 1.3, 0]} size={[0.12, 2.5, 0.12]} color={WOOD} />
        </group>
      ))}
      {/* backing panel + frame */}
      <Block position={[0, 1.62, -0.01]} size={[1.86, 1.2, 0.08]} color={WOOD_DARK} />
      <mesh position={[0, 1.62, 0.035]}>
        <planeGeometry args={[1.7, 1.06]} />
        <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.12} />
      </mesh>
      {/* ledge under the board */}
      <Block position={[0, 0.99, 0.04]} size={[1.9, 0.05, 0.16]} color={WOOD} />
      {/* small tiled gable roof (ridge along X) */}
      {[-1, 1].map((d) => (
        <mesh key={d} position={[0, slabY, d * slabZ]} rotation={[d * ROOF_TILT, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.06, ROOF_HALF_DEPTH * 2 + 0.04]} />
          <meshStandardMaterial color={COLORS.tile} flatShading />
        </mesh>
      ))}
      <Block position={[0, ROOF_RIDGE_Y + 0.03, 0]} size={[2.4, 0.09, 0.1]} color={COLORS.tileEdge} />
      {/* upturned ridge ends */}
      {[-1.2, 1.2].map((x) => (
        <mesh key={x} position={[x, ROOF_RIDGE_Y + 0.1, 0]} rotation={[0, 0, -Math.sign(x) * 0.6]} castShadow>
          <coneGeometry args={[0.05, 0.22, 4]} />
          <meshStandardMaterial color={COLORS.tileEdge} flatShading />
        </mesh>
      ))}
    </group>
  );
}

// ─── Honor board ─────────────────────────────────────────────────────────────
// Mounted on the east facade between the south door and the south corner, facing east (+X).
// Local frame: +Z = front (world +X), local +X = world −Z.

/** South edge of the southern door frame (door centre + half width). */
const SOUTH_DOOR_EDGE_Z = TEMPLE.doorZ[2] + 0.85;
const HONOR_Z = (SOUTH_DOOR_EDGE_Z + TEMPLE.maxZ) / 2;

function HonorBoard() {
  const tex = useHonorBoardTexture();
  return (
    <group position={[TEMPLE.maxX + 0.02, 0, HONOR_Z]} rotation={[0, Math.PI / 2, 0]}>
      {/* red lacquer backing */}
      <Block position={[0, 2.0, 0.04]} size={[1.62, 1.3, 0.08]} color={COLORS.door} castShadow={false} />
      <mesh position={[0, 2.0, 0.085]}>
        <planeGeometry args={[1.46, 1.1]} />
        <meshStandardMaterial
          map={tex}
          emissive="#ffffff"
          emissiveMap={tex}
          emissiveIntensity={0.3}
          metalness={0.25}
          roughness={0.45}
        />
      </mesh>
      {/* gilded crest on top */}
      <Block position={[0, 2.74, 0.05]} size={[1.1, 0.18, 0.1]} color={COLORS.gold} castShadow={false} />
      <Block position={[0, 2.86, 0.05]} size={[0.5, 0.1, 0.08]} color={COLORS.gold} castShadow={false} />
      <mesh position={[0, 2.97, 0.05]}>
        <icosahedronGeometry args={[0.07, 0]} />
        <meshStandardMaterial color={COLORS.gold} emissive={COLORS.goldDark} emissiveIntensity={0.4} flatShading />
      </mesh>
      {/* gold end caps + bottom rail */}
      {[-0.83, 0.83].map((x) => (
        <Block key={x} position={[x, 2.0, 0.06]} size={[0.06, 1.36, 0.1]} color={COLORS.goldDark} castShadow={false} />
      ))}
      <Block position={[0, 1.31, 0.06]} size={[1.7, 0.08, 0.12]} color={COLORS.goldDark} castShadow={false} />
    </group>
  );
}

export function GameBoards() {
  return (
    <group>
      <NoticeBoard />
      <HonorBoard />
    </group>
  );
}
