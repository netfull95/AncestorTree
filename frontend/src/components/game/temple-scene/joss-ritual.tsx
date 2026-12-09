/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/joss-ritual.tsx
 * @description 3D joss-paper burning at the furnace: offerings arc into the furnace mouth one
 *              by one, the fire flares, embers rise and smoke drifts from the top. Driven by
 *              useFrame (no per-frame React state); calls onComplete once the fire dies down.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FURNACE } from './layout-data';
import { FIRE_TAIL_SECONDS, ITEM_BURN_SECONDS, JOSS_ITEMS, type JossItem, type JossItemId } from './joss-paper-content';

const MOUTH = new THREE.Vector3(FURNACE.x, 1.75, FURNACE.z + 0.4);
const LAUNCH = new THREE.Vector3(FURNACE.x + 0.25, 1.15, FURNACE.z + 1.45);
const CHIMNEY_Y = 4.85;
const FLIGHT = 1.1;
const EMBERS = 48;
const SMOKE = 8;

function OfferingMesh({ item }: { item: JossItem }) {
  if (item.shape === 'ingot') {
    return (
      <group>
        <mesh castShadow>
          <cylinderGeometry args={[0.09, 0.13, 0.08, 6]} />
          <meshStandardMaterial color={item.color} metalness={0.4} roughness={0.5} flatShading />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.1, 0.02, 0.06]} />
          <meshStandardMaterial color={item.accent} flatShading />
        </mesh>
      </group>
    );
  }
  if (item.shape === 'clothes') {
    return (
      <group>
        <mesh castShadow>
          <boxGeometry args={[0.2, 0.26, 0.015]} />
          <meshStandardMaterial color={item.color} flatShading side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.36, 0.06, 0.016]} />
          <meshStandardMaterial color={item.color} flatShading side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.1, 0.01]}>
          <boxGeometry args={[0.06, 0.04, 0.004]} />
          <meshStandardMaterial color={item.accent} flatShading />
        </mesh>
      </group>
    );
  }
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.3, 0.2, 0.008]} />
        <meshStandardMaterial color={item.color} flatShading side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, 0.006]}>
        <boxGeometry args={[0.13, 0.1, 0.004]} />
        <meshStandardMaterial color={item.accent} metalness={0.5} roughness={0.4} flatShading />
      </mesh>
    </group>
  );
}

export interface JossRitualProps {
  items: JossItemId[];
  /** Changes for every new ritual so timing restarts */
  ritualKey: number;
  onComplete: () => void;
}

export function JossRitual({ items, ritualKey, onComplete }: JossRitualProps) {
  const offerings = useMemo(
    () => items.map((id) => JOSS_ITEMS.find((it) => it.id === id)).filter((it): it is JossItem => !!it),
    [items],
  );
  const start = useRef<number | null>(null);
  const done = useRef(false);
  const intensity = useRef(0);
  const offeringRefs = useRef<(THREE.Group | null)[]>([]);
  const flameRefs = useRef<(THREE.Mesh | null)[]>([]);
  const light = useRef<THREE.PointLight>(null);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const embers = useRef<THREE.Points>(null);
  const emberPositions = useMemo(() => new Float32Array(EMBERS * 3).fill(-100), []);
  const emberState = useMemo(
    () => Array.from({ length: EMBERS }, () => ({ life: 0, vx: 0, vy: 0, vz: 0 })),
    [],
  );
  const smokeState = useMemo(() => Array.from({ length: SMOKE }, (_, i) => ({ age: i * 0.45 })), []);

  useEffect(() => {
    start.current = null;
    done.current = false;
  }, [ritualKey]);

  const total = offerings.length * ITEM_BURN_SECONDS + FIRE_TAIL_SECONDS;

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const now = clock.getElapsedTime();
    if (start.current === null) start.current = now;
    const t = now - start.current;

    // Offerings: arc from in front of the furnace into the mouth, then vanish in the fire.
    offerings.forEach((_, i) => {
      const g = offeringRefs.current[i];
      if (!g) return;
      const local = t - i * ITEM_BURN_SECONDS;
      if (local < 0 || local > FLIGHT + 0.35) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const u = Math.min(1, local / FLIGHT);
      g.position.lerpVectors(LAUNCH, MOUTH, u);
      g.position.y += Math.sin(Math.PI * u) * 0.55;
      g.rotation.set(u * 2.2, u * 3.1, u * 0.8);
      const shrink = local > FLIGHT ? 1 - (local - FLIGHT) / 0.35 : 1;
      g.scale.setScalar(Math.max(0.01, shrink));
    });

    // Fire intensity: idle glow → flare while burning → dies down.
    const burning = t < offerings.length * ITEM_BURN_SECONDS + 0.8;
    const target = burning ? 1 : 0;
    intensity.current += (target - intensity.current) * (1 - Math.exp(-(burning ? 3 : 1.2) * dt));
    const k = intensity.current;
    flameRefs.current.forEach((m, i) => {
      if (!m) return;
      const flicker = 1 + 0.28 * Math.sin(now * (11 + i * 2.3) + i * 1.7);
      m.scale.set(1, Math.max(0.05, (0.15 + 0.85 * k) * flicker), 1);
      m.visible = k > 0.03;
    });
    if (light.current) light.current.intensity = k * (5 + Math.sin(now * 17) * 1.2);

    // Embers rising from the mouth and the chimney.
    const pos = embers.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    emberState.forEach((e, i) => {
      if (!pos) return;
      if (e.life <= 0) {
        if (k > 0.1 && Math.random() < k * 0.25) {
          const fromTop = Math.random() < 0.45;
          pos.setXYZ(
            i,
            FURNACE.x + (Math.random() - 0.5) * 0.3,
            fromTop ? CHIMNEY_Y : MOUTH.y + 0.1,
            fromTop ? FURNACE.z : MOUTH.z + 0.05,
          );
          e.life = 1.2 + Math.random() * 1.2;
          e.vx = (Math.random() - 0.5) * 0.4;
          e.vy = 0.8 + Math.random() * 0.8;
          e.vz = fromTop ? (Math.random() - 0.5) * 0.4 : 0.15 + Math.random() * 0.25;
        } else {
          pos.setXYZ(i, 0, -100, 0);
        }
        return;
      }
      e.life -= dt;
      pos.setXYZ(i, pos.getX(i) + e.vx * dt, pos.getY(i) + e.vy * dt, pos.getZ(i) + e.vz * dt);
    });
    if (pos) pos.needsUpdate = true;

    // Smoke puffs from the top, only while there is fire.
    smokeState.forEach((s, i) => {
      const m = smokeRefs.current[i];
      if (!m) return;
      s.age += dt;
      if (s.age > 3.6) s.age -= 3.6;
      const a = s.age / 3.6;
      m.position.set(FURNACE.x + Math.sin(a * 4 + i) * 0.25 + a * 0.6, CHIMNEY_Y + a * 3, FURNACE.z - a * 0.4);
      m.scale.setScalar(0.15 + a * 0.6);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.opacity = k * 0.45 * (1 - a);
      m.visible = mat.opacity > 0.01;
    });

    if (!done.current && t > total) {
      done.current = true;
      onComplete();
    }
  });

  return (
    <group>
      {offerings.map((item, i) => (
        <group
          key={`${ritualKey}-${i}`}
          ref={(el) => {
            offeringRefs.current[i] = el;
          }}
          visible={false}
        >
          <OfferingMesh item={item} />
        </group>
      ))}

      {/* flames in the furnace mouth */}
      <group position={[MOUTH.x, 1.42, MOUTH.z + 0.08]}>
        {[-0.18, -0.06, 0.06, 0.18, 0].map((x, i) => (
          <mesh
            key={x + i}
            position={[x, 0.25, i === 4 ? 0.04 : 0]}
            ref={(el) => {
              flameRefs.current[i] = el;
            }}
          >
            <coneGeometry args={[i === 4 ? 0.09 : 0.11, 0.6, 5]} />
            <meshStandardMaterial
              color={i === 4 ? '#ffe27a' : '#ff8a1c'}
              emissive={i === 4 ? '#ffd24a' : '#ff6a10'}
              emissiveIntensity={1.6}
              flatShading
            />
          </mesh>
        ))}
      </group>
      <pointLight ref={light} position={[MOUTH.x, MOUTH.y, MOUTH.z + 0.5]} color="#ff9a3c" distance={7} intensity={0} />

      <points ref={embers} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[emberPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#ffb347" size={0.07} sizeAttenuation transparent opacity={0.9} depthWrite={false} />
      </points>

      {smokeState.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            smokeRefs.current[i] = el;
          }}
          visible={false}
        >
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#d8d8dc" transparent opacity={0} depthWrite={false} flatShading />
        </mesh>
      ))}
    </group>
  );
}
