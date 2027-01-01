/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/nearby-label.tsx
 * @description World-anchored label that only exists while the player is close.
 * @version 1.0.0
 * @updated 2027-01-01
 */
'use client';
import { useState, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { PlayerAction } from '../../character-config';
import type { LocalPlayerState } from '../player-state';

const PLAYING = new Set<PlayerAction>(['pull', 'push', 'swing']);

/** Distance follows the avatar, so zooming the camera out never reveals distant labels. */
export function NearbyLabel({ player, x, z, position, range = 8, fixedSize, untilPlaying, children }: {
  player: RefObject<LocalPlayerState>; x: number; z: number;
  position: [number, number, number]; range?: number;
  /** Keep the size on screen: a close camera would blow the label up over the whole phone */
  fixedSize?: boolean;
  /** Signposts only help on the way there; in a game they would cover it */
  untilPlaying?: boolean; children: ReactNode;
}) {
  const [near, setNear] = useState(false);
  useFrame(() => {
    const p = player.current;
    const next = Math.hypot(p.x - x, p.z - z) <= range && !(untilPlaying && PLAYING.has(p.action));
    if (next !== near) setNear(next);
  });
  return near ? <Html position={position} center distanceFactor={fixedSize ? undefined : 12} occlude={!fixedSize} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
    {children}
  </Html> : null;
}
