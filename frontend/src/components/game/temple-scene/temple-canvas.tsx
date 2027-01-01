/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/temple-canvas.tsx
 * @description R3F Canvas for the temple grounds: lighting, ground/yard/road, buildings,
 *              props, NPC and the player. Client-only — load via next/dynamic (ssr: false).
 * @version 1.2.0
 * @updated 2027-01-01
 */
'use client';

import type { RefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import type { CharacterConfig } from '../character-config';
import type { ControlState } from './control-state';
import { COLORS, COMPOUND, FRONT_Z, GATE, wz, type InteractionPointId } from './layout-data';
import { Gate, JossFurnace, Kitchen, Perimeter, Temple } from './buildings';
import { Benches, BigTree, Bonsais, OuterTrees, Palms, WaterBasin } from './props';
import { CaretakerNpc } from './caretaker-npc';
import { Player } from './player';
import { JossRitual } from './joss-ritual';
import { AmbientLife } from './ambient/ambient-life';
import { GameBoards } from './boards/game-boards';
import { SouvenirRoom } from './souvenir/souvenir-room';
import { RemotePlayers } from './multiplayer/remote-players';
import type { RemotePlayersStore } from './multiplayer/use-multiplayer';
import type { LocalPlayerState } from './player-state';
import type { JossItemId } from './joss-paper-content';
import { useYardTexture } from './textures';
import { useGameAccess } from './panels/login-gate';
import { OutdoorScene } from './outdoor/outdoor-scene';
import type { OutdoorRuntime } from './outdoor/use-outdoor';
import type { OutdoorSnapshot } from '@/lib/game-outdoor';

const YARD_W = COMPOUND.maxX - COMPOUND.minX;
const YARD_D = COMPOUND.maxZ - COMPOUND.minZ;
const TILE_CELL = 1.2; // one texture cell = 2×2 tiles of 0.6 m
const ROAD_Z0 = 17.3;
const ROAD_Z1 = 24.5;

function Ground() {
  const yard = useYardTexture([YARD_W / TILE_CELL, YARD_D / TILE_CELL]);
  const gardenZ1 = wz(542);
  return (
    <group>
      {/* grass outside the compound */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color={COLORS.grassDark} />
      </mesh>
      {/* terracotta square-tiled yard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <planeGeometry args={[YARD_W, YARD_D]} />
        <meshStandardMaterial map={yard} />
      </mesh>
      {/* garden strip along the west wall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[COMPOUND.minX + 0.75, 0.01, (COMPOUND.minZ + gardenZ1) / 2]} receiveShadow>
        <planeGeometry args={[1.5, gardenZ1 - COMPOUND.minZ]} />
        <meshStandardMaterial color={COLORS.grass} />
      </mesh>
      {/* concrete road + apron into the gate */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, (ROAD_Z0 + ROAD_Z1) / 2]} receiveShadow>
        <planeGeometry args={[160, ROAD_Z1 - ROAD_Z0]} />
        <meshStandardMaterial color={COLORS.road} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[GATE.centerX, 0.008, (FRONT_Z + ROAD_Z0) / 2]} receiveShadow>
        <planeGeometry args={[4.6, ROAD_Z0 - FRONT_Z + 0.1]} />
        <meshStandardMaterial color={COLORS.stone} />
      </mesh>
    </group>
  );
}

export interface TempleCanvasProps {
  config: CharacterConfig;
  controls: RefObject<ControlState>;
  paused: boolean;
  onNearChange: (id: InteractionPointId | null) => void;
  /** Active joss-paper ritual (offerings being burned), if any */
  ritual: { items: JossItemId[]; key: number } | null;
  onRitualComplete: () => void;
  /** Written by the player each frame (multiplayer sync reads it) */
  localPlayer: RefObject<LocalPlayerState>;
  remotePlayers: RefObject<RemotePlayersStore>;
  outdoor: RefObject<OutdoorRuntime>;
  outdoorSnapshot: OutdoorSnapshot | null;
}

export function TempleCanvas({
  config,
  controls,
  paused,
  onNearChange,
  ritual,
  onRitualComplete,
  localPlayer,
  remotePlayers,
  outdoor,
  outdoorSnapshot,
}: TempleCanvasProps) {
  const galleryAllowed = useGameAccess() === 'member';
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.75]}
      camera={{ fov: 55, near: 0.1, far: 220, position: [GATE.centerX, 3.5, 26] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[COLORS.sky]} />
      <fog attach="fog" args={[COLORS.sky, 45, 120]} />
      <hemisphereLight args={['#dcecff', '#4a6a3a', 0.9]} />
      <directionalLight
        position={[14, 26, 12]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
        shadow-camera-left={-42}
        shadow-camera-right={44}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={80}
      />
      <Ground />
      <OutdoorScene player={localPlayer} runtime={outdoor} snapshot={outdoorSnapshot} />
      <Perimeter />
      <Gate />
      <Temple />
      <Kitchen />
      <JossFurnace />
      {ritual && <JossRitual items={ritual.items} ritualKey={ritual.key} onComplete={onRitualComplete} />}
      <WaterBasin />
      <Benches />
      <BigTree player={localPlayer} />
      <Palms />
      <Bonsais />
      <OuterTrees player={localPlayer} />
      <CaretakerNpc />
      <GameBoards />
      <SouvenirRoom canViewGallery={galleryAllowed} />
      <AmbientLife player={localPlayer} />
      <RemotePlayers store={remotePlayers} />
      <Player config={config} controls={controls} paused={paused} onNearChange={onNearChange} localState={localPlayer} outdoor={outdoor} />
    </Canvas>
  );
}
