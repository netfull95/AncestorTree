/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/yard-dog.tsx
 * @description Low-poly yellow yard dog (10 meshes): wanders the open yard, sometimes trots
 *              after the player for a while, lies down to rest. Procedural leg swing, head bob
 *              and tail wag in useFrame; stays clear of buildings via the layout colliders.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import {
  ambientGeometries,
  ambientWorld,
  blockedAt,
  damp,
  flatMat,
  randRange,
  randomClearPoint,
  segmentClear,
  setAmbientDog,
  shortestAngle,
  WANDER_ZONES,
} from './ambient-shared';

const FUR = '#c8964e';
const FUR_DARK = '#8a6034';
const RADIUS = 0.25;

type DogMode = 'idle' | 'walk' | 'follow' | 'lie';

interface DogState {
  mode: DogMode;
  timer: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  heading: number;
  speed: number;
  phase: number;
  lie: number;
  wag: number;
  time: number;
}

const LEGS: [number, number, number][] = [
  // x, z, phase offset (diagonal pairs move together)
  [0.09, 0.2, 0],
  [-0.09, 0.2, Math.PI],
  [0.09, -0.2, Math.PI],
  [-0.09, -0.2, 0],
];

function pickNext(s: DogState): void {
  const p = ambientWorld.player;
  const r = Math.random();
  const near = p.inYard && Math.hypot(p.x - s.x, p.z - s.z) < 9;
  if (r < 0.25) {
    s.mode = 'lie';
    s.timer = randRange(8, 16);
  } else if (near && r < 0.6) {
    s.mode = 'follow';
    s.timer = randRange(9, 16);
  } else {
    for (let i = 0; i < 8; i++) {
      const [x, z] = randomClearPoint(WANDER_ZONES, RADIUS);
      if (segmentClear(s.x, s.z, x, z, RADIUS)) {
        s.mode = 'walk';
        s.tx = x;
        s.tz = z;
        s.timer = 25;
        return;
      }
    }
    s.mode = 'idle';
    s.timer = randRange(1, 3);
  }
}

/** Step towards (tx, tz); returns false when blocked. */
function stepTowards(s: DogState, tx: number, tz: number, step: number): boolean {
  const dx = tx - s.x;
  const dz = tz - s.z;
  const d = Math.hypot(dx, dz) || 1;
  const nx = s.x + (dx / d) * step;
  const nz = s.z + (dz / d) * step;
  if (!blockedAt(nx, nz, RADIUS)) {
    s.x = nx;
    s.z = nz;
  } else if (!blockedAt(nx, s.z, RADIUS)) {
    s.x = nx;
  } else if (!blockedAt(s.x, nz, RADIUS)) {
    s.z = nz;
  } else {
    return false;
  }
  return true;
}

export function YardDog() {
  const geo = ambientGeometries();
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const state = useRef<DogState>({
    mode: 'idle',
    timer: 2,
    x: -1.0,
    z: 13.0,
    tx: -1.0,
    tz: 13.0,
    heading: 0.6,
    speed: 0,
    phase: 0,
    lie: 0,
    wag: 2,
    time: 0,
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = state.current;
    const p = ambientWorld.player;
    s.time += dt;
    s.timer -= dt;
    let speed = 0;
    let face = s.heading;
    let wantLie = 0;
    let wagRate = 2.5;

    switch (s.mode) {
      case 'idle':
        if (s.timer <= 0) pickNext(s);
        break;
      case 'lie':
        wantLie = 1;
        if (s.timer <= 0) {
          s.mode = 'idle';
          s.timer = randRange(0.8, 2);
        }
        break;
      case 'walk': {
        const d = Math.hypot(s.tx - s.x, s.tz - s.z);
        if (d < 0.2 || s.timer <= 0) {
          s.mode = 'idle';
          s.timer = randRange(1.5, 4.5);
        } else {
          speed = 0.9;
          face = Math.atan2(s.tx - s.x, s.tz - s.z);
        }
        break;
      }
      case 'follow': {
        const d = Math.hypot(p.x - s.x, p.z - s.z);
        if (!p.inYard || s.timer <= 0 || d > 14) {
          s.mode = 'idle';
          s.timer = randRange(1, 3);
        } else {
          face = Math.atan2(p.x - s.x, p.z - s.z);
          wagRate = 9;
          if (d > 1.7) speed = d > 3.5 ? 2.1 : 1.1;
        }
        break;
      }
    }

    // Only move once roughly facing the target (no moonwalking).
    s.heading += shortestAngle(s.heading, face) * damp(6, dt);
    if (speed > 0 && Math.abs(shortestAngle(s.heading, face)) < 0.9) {
      const tx = s.mode === 'follow' ? p.x : s.tx;
      const tz = s.mode === 'follow' ? p.z : s.tz;
      if (!stepTowards(s, tx, tz, speed * dt)) {
        s.mode = 'idle';
        s.timer = randRange(0.6, 1.5);
        speed = 0;
      }
    } else {
      speed = 0;
    }
    s.speed += (speed - s.speed) * damp(8, dt);
    s.lie += (wantLie - s.lie) * damp(2.5, dt);
    s.wag += (wagRate - s.wag) * damp(3, dt);
    s.phase += dt * s.speed * 9;
    setAmbientDog(s.x, s.z);

    // ── pose ──
    const walk = Math.min(1, s.speed / 0.8);
    if (root.current) {
      root.current.position.set(s.x, 0, s.z);
      root.current.rotation.y = s.heading;
    }
    if (torso.current) {
      torso.current.position.y = -0.27 * s.lie + Math.abs(Math.sin(s.phase)) * 0.025 * walk;
      torso.current.rotation.x = Math.sin(s.phase * 2) * 0.03 * walk;
    }
    if (head.current) {
      head.current.rotation.x = 0.28 * s.lie + Math.sin(s.phase * 2) * 0.06 * walk + Math.sin(s.time * 0.7) * 0.05;
      head.current.rotation.y = s.lie > 0.5 ? 0 : Math.sin(s.time * 0.45) * 0.35 * (1 - walk);
    }
    if (tail.current) {
      tail.current.rotation.y = Math.sin(s.time * s.wag) * (s.lie > 0.5 ? 0.15 : 0.55);
      tail.current.rotation.x = 0.75 - 0.6 * s.lie;
    }
    for (let i = 0; i < 4; i++) {
      const leg = legs.current[i];
      if (!leg) continue;
      const fold = (i < 2 ? -1.45 : 1.45) * s.lie;
      leg.rotation.x = fold + Math.sin(s.phase + LEGS[i][2]) * 0.6 * walk * (1 - s.lie);
      if (i >= 2) leg.scale.y = 1 - 0.55 * s.lie; // hind legs tucked
    }
  });

  const fur = flatMat(FUR);
  const dark = flatMat(FUR_DARK);
  return (
    <group ref={root}>
      <group ref={torso}>
        <mesh geometry={geo.box} material={fur} position={[0, 0.42, 0]} scale={[0.26, 0.24, 0.6]} castShadow />
        <group ref={head} position={[0, 0.6, 0.32]}>
          <mesh geometry={geo.box} material={fur} scale={[0.2, 0.19, 0.22]} castShadow />
          <mesh geometry={geo.box} material={dark} position={[0, -0.035, 0.15]} scale={[0.11, 0.09, 0.13]} />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.cone} material={dark} position={[sx * 0.07, 0.13, -0.04]} scale={[0.045, 0.1, 0.035]} />
          ))}
        </group>
        <group ref={tail} position={[0, 0.5, -0.29]}>
          <mesh geometry={geo.box} material={fur} position={[0, 0, -0.12]} scale={[0.05, 0.05, 0.25]} />
        </group>
        {LEGS.map(([x, z], i) => (
          <group
            key={i}
            ref={(el) => {
              legs.current[i] = el;
            }}
            position={[x, 0.32, z]}
          >
            <mesh geometry={geo.box} material={fur} position={[0, -0.16, 0]} scale={[0.08, 0.32, 0.08]} castShadow />
          </group>
        ))}
      </group>
    </group>
  );
}
