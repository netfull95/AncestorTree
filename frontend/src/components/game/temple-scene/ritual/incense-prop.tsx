/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/incense-prop.tsx
 * @description The lit incense stick in the character's clasped hands, from lighting it until it is
 *              offered into the bát hương (planted-incense.tsx). Follows the real hands, so it fits
 *              every age and never floats in front of the face.
 * @version 1.1.0
 * @updated 2027-01-01
 */
'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { INCENSE_LIT_AT, INCENSE_PLANTED_AT, ritualPoseAt, ss, type RitualPose } from '../../character/character-actions';
import { findChibiHands, type ChibiHands } from '../ambient/worshippers-fx';
import { HALL_COLORS } from '../worship-hall/altar-config';
import { LENGTH, STICK, plantIncense } from './planted-incense';

/** Part of the stick below the hands (m) */
const GRIP = 0.06;
const hand = new THREE.Vector3();
const pose: RitualPose = { clasp: 0, bow: 0, kneel: 0, prost: 0 };

export function IncenseProp() {
  const group = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0);
  const hands = useRef<ChibiHands | null>(null);
  const offered = useRef(false);
  useFrame((_, dt) => {
    const t = elapsed.current += Math.min(dt, 0.1);
    const g = group.current;
    if (!g?.parent) return;
    hands.current ??= findChibiHands(g.parent);
    if (hands.current) {
      g.parent.worldToLocal(hands.current.armL.end.getWorldPosition(hand));
      g.position.set(0, hand.y - GRIP, hand.z + 0.03);
    }
    g.rotation.x = 0.12 + ritualPoseAt('incense', t, pose).bow * 0.5 + ss(6.6, 7.8, t) * 0.4;
    if (!offered.current && t >= INCENSE_PLANTED_AT) {
      offered.current = true;
      g.visible = false;
      g.parent.getWorldPosition(hand);
      plantIncense(hand.x, hand.z);
    }
    if (flame.current) {
      flame.current.visible = t < INCENSE_LIT_AT;
      flame.current.scale.y = 1 + Math.sin(t * 30) * 0.15;
    }
    smoke.current?.children.forEach((p, i) => {
      const u = ((t * 0.5 + i / 6) % 1);
      p.position.set(Math.sin(t * 2 + i) * 0.04 * u, LENGTH + u * 0.45, Math.cos(i + t) * 0.025 * u);
      p.scale.setScalar(0.4 + u);
      (p as THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>).material.opacity = (1 - u) * 0.18;
    });
  });
  return <group ref={group}>
    <mesh geometry={STICK}><meshStandardMaterial color={HALL_COLORS.incense} roughness={0.8} /></mesh>
    <mesh position={[0, LENGTH, 0]}><sphereGeometry args={[0.014, 6, 4]} /><meshBasicMaterial color={HALL_COLORS.ember} /></mesh>
    <mesh ref={flame} position={[0, LENGTH + 0.035, 0]}><coneGeometry args={[0.02, 0.08, 6]} /><meshBasicMaterial color="#ffc65a" /></mesh>
    <group ref={smoke}>{Array.from({ length: 6 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.035, 6, 4]} /><meshBasicMaterial color="#e6ded3" transparent opacity={0.15} depthWrite={false} /></mesh>)}</group>
  </group>;
}
