/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/planted-incense.tsx
 * @description Incense sticks offered by players: they stand in the bát hương of the altar in front of
 *              the player, burn down slowly and disappear. Driven imperatively by plantIncense().
 * @version 1.0.1
 * @updated 2027-01-02
 */
'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { spawnIncensePuff } from '../ambient/worshippers-fx';
import { ALTARS, isInsideTemple } from '../layout-data';
import { HALL_COLORS, OBJECTS, altarAnchors } from '../worship-hall/altar-config';
import { nearestAltar } from './ritual-rules';

const SLOTS = 9;
const BURN_TIME = 90; // s
const BURNT_LENGTH = 0.35; // fraction left when the stick is cleared away
export const LENGTH = OBJECTS.incense.len * 1.1;
/** Origin at the bottom, so the stick burns down from the top. */
export const STICK = new THREE.CylinderGeometry(0.007, 0.007, LENGTH, 5).translate(0, LENGTH / 2, 0);

interface Stick { x: number; y: number; z: number; scale: number; age: number }
const sticks: Stick[] = Array.from({ length: SLOTS }, () => ({ x: 0, y: 0, z: 0, scale: 1, age: BURN_TIME }));
let planted = 0;

/** The player at (x, z) has just offered a stick; it goes into the nearest bowl even when others hold every mat. */
export function plantIncense(x: number, z: number): void {
  const altar = ALTARS[nearestAltar(x, z)];
  if (!isInsideTemple(x, z)) return;
  const [bx, by, bz] = altarAnchors(altar).burner;
  const scale = altar.id === 'center' ? 1 : OBJECTS.sideBurnerScale;
  const s = sticks[planted % SLOTS];
  // golden angle: consecutive sticks never share a place in the bowl
  const angle = planted * 2.4;
  const r = OBJECTS.burner.r * scale * (0.35 + 0.15 * (planted % 3));
  planted += 1;
  s.x = bx + Math.cos(angle) * r;
  s.y = by + (OBJECTS.burner.h - 0.03) * scale;
  s.z = bz + Math.sin(angle) * r;
  s.scale = scale;
  s.age = 0;
  spawnIncensePuff(s.x, s.y + LENGTH * scale, s.z);
}

export function PlantedIncense() {
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    group.current?.children.forEach((g, i) => {
      const s = sticks[i];
      g.visible = s.age < BURN_TIME;
      if (!g.visible) return;
      s.age += dt;
      g.position.set(s.x, s.y, s.z);
      const left = 1 - (1 - BURNT_LENGTH) * (s.age / BURN_TIME);
      g.children[0].scale.y = left;
      g.children[1].position.y = LENGTH * left;
      g.scale.setScalar(s.scale);
    });
  });
  return (
    <group ref={group}>
      {sticks.map((_, i) => (
        <group key={i} visible={false} rotation={[((i % 3) - 1) * 0.1, 0, (((i + 1) % 3) - 1) * 0.1]}>
          <mesh geometry={STICK}><meshStandardMaterial color={HALL_COLORS.incense} roughness={0.8} /></mesh>
          <mesh><sphereGeometry args={[0.014, 6, 4]} /><meshBasicMaterial color={HALL_COLORS.ember} /></mesh>
        </group>
      ))}
    </group>
  );
}
