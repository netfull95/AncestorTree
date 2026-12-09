/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/ambient-life.tsx
 * @description Ambient life in the grounds: villagers walking slow loops, a yard dog, a cat
 *              napping on the benches/porch and a flock of pigeons (koi live in WaterBasin).
 *              Tracks the player position once per frame for the animals' reactions — from the
 *              optional `player` snapshot if given, otherwise estimated from the follow camera.
 *              v1.1.0: demo worshippers visiting the worship hall (worshippers.tsx).
 * @version 1.1.0
 * @updated 2026-12-09
 */
'use client';

import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { LocalPlayerState } from '../player-state';
import { estimatePlayerXZ, setAmbientPlayer } from './ambient-shared';
import { Pigeons } from './pigeons';
import { Villagers } from './villagers';
import { Worshippers } from './worshippers';
import { YardCat } from './yard-cat';
import { YardDog } from './yard-dog';

const scratch = { x: 0, z: 0 };

function PlayerTracker({ player }: { player?: RefObject<LocalPlayerState> }) {
  // priority -1: run before the animals read the snapshot this frame
  useFrame(({ camera }) => {
    const p = player?.current;
    if (p) {
      setAmbientPlayer(p.x, p.z);
    } else {
      estimatePlayerXZ(camera, scratch);
      setAmbientPlayer(scratch.x, scratch.z);
    }
  }, -1);
  return null;
}

export interface AmbientLifeProps {
  /** Optional local player snapshot (more exact than the camera estimate). */
  player?: RefObject<LocalPlayerState>;
}

export function AmbientLife({ player }: AmbientLifeProps = {}) {
  return (
    <>
      <PlayerTracker player={player} />
      <Villagers />
      <Worshippers />
      <YardDog />
      <YardCat />
      <Pigeons />
    </>
  );
}
