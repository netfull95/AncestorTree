/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/foliage.tsx
 * @description Low-poly canopy that fades while it stands between the camera and the character: the
 *              chase camera cannot be parked elsewhere, and pulling it in would override the zoom.
 * @version 1.0.0
 * @updated 2027-01-01
 */
'use client';

import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { blocksView } from './camera-bounds';
import type { LocalPlayerState } from './player-state';

const FADED = 0.04;
const centre = new THREE.Vector3();
const eye = new THREE.Vector3();

export function Foliage({ position, radius, color, player }: {
  position: [number, number, number]; radius: number; color: string; player: RefObject<LocalPlayerState>;
}) {
  const mesh = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>(null);
  useFrame(({ camera }, dt) => {
    const m = mesh.current;
    if (!m) return;
    const p = player.current;
    const wanted = blocksView(camera.position, eye.set(p.x, p.y + 1.4, p.z), centre.setFromMatrixPosition(m.matrixWorld), radius) ? FADED : 1;
    if (m.material.opacity === wanted) return;
    const next = m.material.opacity + (wanted - m.material.opacity) * (1 - Math.exp(-10 * dt));
    m.material.opacity = Math.abs(next - wanted) < 0.01 ? wanted : next;
    m.material.depthWrite = m.material.opacity === 1;
  });
  return (
    <mesh ref={mesh} position={position} castShadow receiveShadow>
      <icosahedronGeometry args={[radius, 0]} />
      <meshStandardMaterial color={color} flatShading transparent />
    </mesh>
  );
}
