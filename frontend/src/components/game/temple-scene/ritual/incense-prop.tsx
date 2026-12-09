/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/incense-prop.tsx
 * @description Lit incense follows the preparation, bowing and offering sequence.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function IncenseProp() {
  const group = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0);
  useFrame((_, dt) => {
    const t = elapsed.current += Math.min(dt, 0.1);
    if (group.current) {
      const raise = THREE.MathUtils.smoothstep(t, 1, 2);
      const offer = THREE.MathUtils.smoothstep(t, 6.6, 8.3);
      const bow = t >= 3 && t < 6.6 ? Math.sin(((t - 3) % 1.2) / 1.2 * Math.PI) : 0;
      group.current.position.set(0, 0.95 + raise * 0.4 - bow * 0.16 - offer * 0.35, 0.38 + offer * 0.42 + bow * 0.12);
      group.current.rotation.x = bow * 0.3;
      group.current.visible = t < 8.5;
    }
    if (flame.current) { flame.current.visible = t < 1.3; flame.current.scale.y = 1 + Math.sin(t * 30) * 0.15; }
    smoke.current?.children.forEach((p, i) => {
      const u = ((t * 0.5 + i / 6) % 1);
      p.position.set(Math.sin(t * 2 + i) * 0.04 * u, 0.28 + u * 0.45, Math.cos(i + t) * 0.025 * u);
      p.scale.setScalar(0.4 + u);
      (p as THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>).material.opacity = (1 - u) * 0.18;
    });
  });
  return <group ref={group}>
    <mesh><cylinderGeometry args={[0.008, 0.008, 0.55, 6]} /><meshStandardMaterial color="#a55232" /></mesh>
    <mesh position={[0, 0.275, 0]}><sphereGeometry args={[0.015, 6, 4]} /><meshBasicMaterial color="#ff9d42" /></mesh>
    <mesh ref={flame} position={[0, 0.31, 0]}><coneGeometry args={[0.025, 0.09, 6]} /><meshBasicMaterial color="#ffc65a" /></mesh>
    <group ref={smoke}>{Array.from({ length: 6 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.035, 6, 4]} /><meshBasicMaterial color="#e6ded3" transparent opacity={0.15} depthWrite={false} /></mesh>)}</group>
  </group>;
}
