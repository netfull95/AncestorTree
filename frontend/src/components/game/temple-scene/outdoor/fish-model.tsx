/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/fish-model.tsx
 * @description Recognisable stylised fish, rod, line and basket for local fishing animations.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';
import { useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FISH_SPECIES, type FishId } from '@/lib/game-local-fishing';
import type { OutdoorRuntime } from './use-outdoor';

export function FishModel({ species = 'carp' }: { species?: FishId }) {
  const fish = FISH_SPECIES.find(f => f.id === species)!;
  const ray = fish.shape === 'ray', shark = fish.shape === 'shark';
  const tail = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (tail.current) tail.current.rotation.y = Math.sin(clock.elapsedTime * 8) * 0.25; });
  return <group>
    <mesh scale={ray ? [0.55, 0.07, 0.4] : shark ? [0.19, 0.2, 0.64] : [0.2, species === 'crucian' ? 0.3 : 0.24, 0.48]}>
      {ray ? <octahedronGeometry args={[1]} /> : <sphereGeometry args={[1, 14, 10]} />}<meshStandardMaterial color={fish.color} roughness={0.4} metalness={0.15} />
    </mesh>
    {!ray && <mesh position={[0, -0.09, 0.09]} scale={[0.155, 0.12, shark ? 0.49 : 0.35]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#e4dfc4" /></mesh>}
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * (ray ? 0.09 : 0.15), ray ? 0.065 : 0.08, ray ? 0.22 : shark ? 0.44 : 0.31]}><sphereGeometry args={[0.045, 8, 6]} /><meshStandardMaterial color="#f1e5bc" /></mesh>
      <mesh position={[side * (ray ? 0.095 : 0.18), ray ? 0.09 : 0.085, ray ? 0.24 : shark ? 0.46 : 0.33]}><sphereGeometry args={[0.022, 8, 6]} /><meshBasicMaterial color="#171c22" /></mesh>
      {!ray && <>
        <mesh position={[side * 0.25, -0.015, 0.02]} rotation={[0.5, 0, side * -1.1]} scale={[0.11, 0.3, 0.035]}><coneGeometry args={[1, 1, 3]} /><meshStandardMaterial color={fish.color} side={THREE.DoubleSide} /></mesh>
        {[0, 1, 2].map(i => <mesh key={i} position={[side * 0.19, 0, 0.2 - i * 0.035]} scale={[0.008, 0.1, 0.012]}><sphereGeometry args={[1, 5, 4]} /><meshStandardMaterial color="#4b5655" /></mesh>)}
      </>}
    </group>)}
    {!ray && <mesh position={[0, shark ? 0.29 : 0.24, -0.09]} scale={[0.04, shark ? 0.32 : 0.18, 0.28]}><coneGeometry args={[1, 1, 3]} /><meshStandardMaterial color={fish.color} side={THREE.DoubleSide} /></mesh>}
    <group ref={tail} position={[0, 0, ray ? -0.3 : -0.45]}>
      {ray ? <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.025, 0.7, 6]} /><meshStandardMaterial color={fish.color} /></mesh>
        : <mesh position={[0, 0, -0.16]} rotation={[0, 0, Math.PI / 2]} scale={[0.22, 0.055, 0.23]}><coneGeometry args={[1, 1, 3]} /><meshStandardMaterial color={fish.color} side={THREE.DoubleSide} /></mesh>}
    </group>
    {!ray && !shark && [-1, 1].flatMap(side => [0, 1, 2, 3].map(i => <mesh key={`${side}-${i}`} position={[side * 0.195, 0.02, 0.1 - i * 0.11]} rotation={[0, Math.PI / 2, 0]}><ringGeometry args={[0.035, 0.043, 8, 1, 0, Math.PI]} /><meshStandardMaterial color="#d8d7b8" side={THREE.DoubleSide} /></mesh>))}
  </group>;
}
export function FishBasket() {
  return <group position={[0.55, 0.18, 0]}>
    <mesh><cylinderGeometry args={[0.26, 0.2, 0.34, 12, 1, true]} /><meshStandardMaterial color="#9e703b" side={THREE.DoubleSide} /></mesh>
    {[0, 1, 2, 3].map(i => <mesh key={i} position={[0, -0.12 + i * 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22 + i * 0.01, 0.012, 4, 12]} /><meshStandardMaterial color="#d1ac6e" /></mesh>)}
    <mesh position={[0, 0.26, 0]}><torusGeometry args={[0.23, 0.018, 5, 12, Math.PI]} /><meshStandardMaterial color="#b2864f" /></mesh>
  </group>;
}
export function FishingProp({ runtime, storing = false }: { runtime?: RefObject<OutdoorRuntime>; storing?: boolean }) {
  const rod = useRef<THREE.Group>(null), fish = useRef<THREE.Group>(null);
  const line = useRef<THREE.Mesh>(null);
  const [species, setSpecies] = useState<FishId>('carp');
  const elapsed = useRef(0);
  const start = useRef(new THREE.Vector3()), end = useRef(new THREE.Vector3()), up = useRef(new THREE.Vector3(0, 1, 0));
  useFrame((_, dt) => {
    elapsed.current += Math.min(dt, 0.1);
    const local = runtime?.current.fishing;
    const active = local ? local.player.holding : true;
    const selected = local?.hooked ?? local?.landed ?? 'carp';
    if (species !== selected) setSpecies(selected);
    const progress = local?.player.progress ?? (elapsed.current % 12) / 12;
    const landed = !!local?.landed;
    if (rod.current) { rod.current.rotation.x = 0.65 + (active ? Math.sin(elapsed.current * 5) * 0.09 : 0); rod.current.visible = !storing; }
    const cast = local ? !!local.player.biteAt : true;
    if (fish.current) {
      fish.current.visible = storing || landed || (cast && (local ? Date.now() >= local.player.biteAt : true));
      const store = storing ? Math.min(1, elapsed.current / 1.8) : 0;
      fish.current.position.set(storing ? store * 0.55 : Math.sin(elapsed.current * 9) * 0.06, storing ? 1 - store * 0.8 : landed ? 0.9 : 0.08 + progress * 0.65, storing ? 0.4 * (1 - store) : landed ? 0.5 : 3.4 - progress * 2.8);
      fish.current.rotation.set(0, Math.sin(elapsed.current * 6) * 0.2, storing ? store * Math.PI / 2 : 0);
    }
    if (line.current) {
      line.current.visible = cast && !landed && !storing;
      start.current.set(0, 2.7, 1.5); end.current.set(0, 0.1 + progress * 0.65, 3.4 - progress * 2.8);
      line.current.position.copy(start.current).add(end.current).multiplyScalar(0.5);
      const length = start.current.distanceTo(end.current);
      line.current.scale.y = length;
      line.current.quaternion.setFromUnitVectors(up.current, end.current.sub(start.current).normalize());
    }
  });
  return <>
    <group ref={rod} position={[0, 1.05, 0.35]} rotation={[0.65, 0, 0]}><mesh position={[0, 1, 0]}><cylinderGeometry args={[0.018, 0.035, 2, 6]} /><meshStandardMaterial color="#765b32" /></mesh><mesh position={[0.06, 0.15, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.08, 10]} /><meshStandardMaterial color="#777b7b" /></mesh></group>
    <mesh ref={line}><cylinderGeometry args={[0.005, 0.005, 1, 4]} /><meshBasicMaterial color="#f1ead9" /></mesh>
    <group ref={fish} scale={0.75}><FishModel species={species} /></group>
    <FishBasket />
  </>;
}
export function ReleasedFish() {
  const ref = useRef<THREE.Group>(null), elapsed = useRef(0);
  useFrame((_, dt) => {
    const t = elapsed.current += Math.min(dt, 0.1);
    if (ref.current) { ref.current.position.set(0, Math.max(0.06, 0.8 - Math.max(0, t - 0.7) * 0.55), 0.45 + Math.max(0, t - 0.7) * 0.7); ref.current.visible = t < 2.5; }
  });
  return <group ref={ref} scale={0.7}><FishModel species="crucian" /></group>;
}
