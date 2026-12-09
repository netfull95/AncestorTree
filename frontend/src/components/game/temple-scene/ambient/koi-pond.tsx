/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/koi-pond.tsx
 * @description Swimming koi for the stone basin: boid-like wandering (wander + wall avoidance +
 *              separation) with tail wiggle, occasional surface ripples, and fish feeding —
 *              listens to the 'feed-fish' game event, drops pellets on the water, fish rush to
 *              them and eat them with a splash ripple ('fish-ate' event).
 *              4 instanced meshes (body, spot, tail, pellets) + 6 ripple rings.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { emitGameEvent, onGameEvent } from '../game-events';
import { ambientGeometries, damp, flatMat, randRange, shortestAngle } from './ambient-shared';

export interface KoiPondProps {
  /** Water area (world XZ) */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Water surface height */
  surfaceY: number;
  /** Number of fish (6–10) */
  count?: number;
}

const MAX_FISH = 10;
const MAX_PELLETS = 40;
const RIPPLES = 6;
const PELLETS_PER_TOSS = 7;
const PELLET_LIFE = 18;
const EAT_DIST = 0.07;
// kohaku / ogon / white / orange koi
const KOI: [string, string][] = [
  ['#f07828', '#ecece8'],
  ['#ecece8', '#e0482a'],
  ['#e8b634', '#f4d470'],
  ['#f07828', '#f07828'],
  ['#ecece8', '#f07828'],
  ['#f39a3c', '#2a2420'],
  ['#e8b634', '#ecece8'],
  ['#ecece8', '#ecece8'],
  ['#f07828', '#2a2420'],
  ['#e05a2a', '#ecece8'],
];

interface Fish {
  x: number;
  z: number;
  y: number;
  depth: number;
  heading: number;
  speed: number;
  seed: number;
  phase: number;
  bump: number;
  size: number;
}

interface Pellet {
  alive: boolean;
  x: number;
  z: number;
  y: number;
  vy: number;
  age: number;
}

interface Ripple {
  t: number;
  x: number;
  z: number;
  size: number;
}

interface PondState {
  fish: Fish[];
  pellets: Pellet[];
  ripples: Ripple[];
  nextRipple: number;
  ambientTimer: number;
  time: number;
  tosses: { x: number; z: number }[];
}

function createPond(p: KoiPondProps, count: number): PondState {
  const fish: Fish[] = [];
  for (let i = 0; i < count; i++) {
    const depth = randRange(0.07, 0.15);
    fish.push({
      x: randRange(p.minX + 0.2, p.maxX - 0.2),
      z: randRange(p.minZ + 0.2, p.maxZ - 0.2),
      y: p.surfaceY - depth,
      depth,
      heading: Math.random() * Math.PI * 2,
      speed: 0.15,
      seed: Math.random() * 100,
      phase: Math.random() * 6,
      bump: 0,
      size: randRange(0.85, 1.15),
    });
  }
  return {
    fish,
    pellets: Array.from({ length: MAX_PELLETS }, () => ({ alive: false, x: 0, z: 0, y: 0, vy: 0, age: 0 })),
    ripples: Array.from({ length: RIPPLES }, () => ({ t: 1, x: 0, z: 0, size: 1 })),
    nextRipple: 0,
    ambientTimer: 2,
    time: 0,
    tosses: [],
  };
}

function addRipple(s: PondState, x: number, z: number, size: number): void {
  const r = s.ripples[s.nextRipple];
  s.nextRipple = (s.nextRipple + 1) % RIPPLES;
  r.t = 0;
  r.x = x;
  r.z = z;
  r.size = size;
}

function queueToss(s: PondState, x: number, z: number): void {
  s.tosses.push({ x, z });
}

// scratch
const mParent = new THREE.Matrix4();
const mA = new THREE.Matrix4();
const mB = new THREE.Matrix4();
const qTmp = new THREE.Quaternion();
const qIdent = new THREE.Quaternion();
const eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const vTmp = new THREE.Vector3();
const vPos = new THREE.Vector3();
const sTmp = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const ZERO_SCALE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Advance the pond simulation (food, fish, ripples) by dt seconds. */
function simulate(s: PondState, bounds: KoiPondProps, dt: number): void {
  const { minX, maxX, minZ, maxZ, surfaceY } = bounds;
  s.time += dt;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const m = 0.14; // wall margin for the fish

  // ── new food ──
  for (const toss of s.tosses) {
    const tx = Math.min(maxX - 0.15, Math.max(minX + 0.15, toss.x));
    const tz = Math.min(maxZ - 0.15, Math.max(minZ + 0.15, toss.z));
    let spawned = 0;
    for (const p of s.pellets) {
      if (p.alive) continue;
      p.alive = true;
      p.x = Math.min(maxX - 0.05, Math.max(minX + 0.05, tx + randRange(-0.3, 0.3)));
      p.z = Math.min(maxZ - 0.05, Math.max(minZ + 0.05, tz + randRange(-0.3, 0.3)));
      p.y = surfaceY + randRange(0.45, 0.75);
      p.vy = 0;
      p.age = 0;
      if (++spawned >= PELLETS_PER_TOSS) break;
    }
  }
  s.tosses.length = 0;

  // ── pellets ──
  let anyFood = false;
  for (const p of s.pellets) {
    if (!p.alive) continue;
    p.age += dt;
    if (p.y > surfaceY + 0.01) {
      p.vy -= 9.8 * dt;
      p.y += p.vy * dt;
      if (p.y <= surfaceY + 0.01) {
        p.y = surfaceY + 0.01;
        if (Math.random() < 0.35) addRipple(s, p.x, p.z, 0.5);
      }
    } else {
      p.y = surfaceY + 0.01 + Math.sin(s.time * 3 + p.x * 20) * 0.003;
      anyFood = true;
    }
    if (p.age > PELLET_LIFE) p.alive = false;
  }

  // ── fish ──
  for (let i = 0; i < s.fish.length; i++) {
    const f = s.fish[i];
    // wander
    let dx = Math.sin(f.heading + Math.sin(s.time * 0.6 + f.seed) * 0.9);
    let dz = Math.cos(f.heading + Math.sin(s.time * 0.6 + f.seed) * 0.9);
    let targetSpeed = 0.1 + 0.06 * (Math.sin(s.time * 0.3 + f.seed * 2) + 1);
    let turn = 1.6;
    // food: nearest floating pellet
    let best = -1;
    let bestD = Infinity;
    if (anyFood) {
      for (let k = 0; k < s.pellets.length; k++) {
        const p = s.pellets[k];
        if (!p.alive || p.y > surfaceY + 0.02) continue;
        const d = Math.hypot(p.x - f.x, p.z - f.z);
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
    }
    if (best >= 0) {
      const p = s.pellets[best];
      dx = (p.x - f.x) / (bestD || 1);
      dz = (p.z - f.z) / (bestD || 1);
      targetSpeed = bestD > 0.4 ? 0.55 : 0.32;
      turn = 5;
      if (bestD < EAT_DIST * f.size) {
        p.alive = false;
        f.bump = 1;
        addRipple(s, p.x, p.z, 0.9);
        emitGameEvent('fish-ate', { x: p.x, z: p.z });
      }
    }
    // separation
    for (let j = 0; j < s.fish.length; j++) {
      if (j === i) continue;
      const o = s.fish[j];
      const ox = f.x - o.x;
      const oz = f.z - o.z;
      const d = Math.hypot(ox, oz);
      if (d < 0.2 && d > 0.0001) {
        dx += (ox / d) * (0.2 - d) * 4;
        dz += (oz / d) * (0.2 - d) * 4;
      }
    }
    // walls: look ahead and steer to the centre
    const ax = f.x + Math.sin(f.heading) * 0.3;
    const az = f.z + Math.cos(f.heading) * 0.3;
    if (ax < minX + m || ax > maxX - m || az < minZ + m || az > maxZ - m) {
      const toC = Math.hypot(cx - f.x, cz - f.z) || 1;
      dx += ((cx - f.x) / toC) * 2;
      dz += ((cz - f.z) / toC) * 2;
      turn = Math.max(turn, 3.5);
    }
    f.heading += shortestAngle(f.heading, Math.atan2(dx, dz)) * damp(turn, dt);
    f.speed += (targetSpeed - f.speed) * damp(3, dt);
    f.x = Math.min(maxX - m * 0.6, Math.max(minX + m * 0.6, f.x + Math.sin(f.heading) * f.speed * dt));
    f.z = Math.min(maxZ - m * 0.6, Math.max(minZ + m * 0.6, f.z + Math.cos(f.heading) * f.speed * dt));
    f.bump = Math.max(0, f.bump - dt * 2.2);
    const wantY = surfaceY - (best >= 0 ? 0.04 : f.depth) + Math.sin(f.bump * Math.PI) * 0.05;
    f.y += (wantY - f.y) * damp(3, dt);
    f.phase += dt * (5 + f.speed * 22);
  }

  // ambient "fish rising" ripples
  s.ambientTimer -= dt;
  if (s.ambientTimer <= 0) {
    s.ambientTimer = randRange(2.5, 6);
    const f = s.fish[Math.floor(Math.random() * s.fish.length)];
    addRipple(s, f.x + Math.sin(f.heading) * 0.1, f.z + Math.cos(f.heading) * 0.1, 0.6);
    f.bump = 0.7;
  }
  for (const r of s.ripples) r.t = Math.min(1, r.t + dt / 1.4);
}

export function KoiPond(props: KoiPondProps) {
  const { surfaceY } = props;
  const count = Math.min(MAX_FISH, Math.max(1, props.count ?? 8));
  const geo = ambientGeometries();
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const spotRef = useRef<THREE.InstancedMesh>(null);
  const tailRef = useRef<THREE.InstancedMesh>(null);
  const pelletRef = useRef<THREE.InstancedMesh>(null);
  const rippleRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pond = useRef<PondState | null>(null);

  useLayoutEffect(() => {
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const [base, spot] = KOI[i % KOI.length];
      bodyRef.current?.setColorAt(i, c.set(base));
      tailRef.current?.setColorAt(i, c.set(base));
      spotRef.current?.setColorAt(i, c.set(spot));
    }
    for (const r of [bodyRef, tailRef, spotRef]) {
      if (r.current?.instanceColor) r.current.instanceColor.needsUpdate = true;
    }
  }, [count]);

  useEffect(
    () =>
      onGameEvent('feed-fish', ({ x, z }) => {
        if (pond.current) queueToss(pond.current, x, z);
      }),
    [],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (!pond.current) pond.current = createPond(props, count);
    const s = pond.current;
    simulate(s, props, dt);

    // ── write instances ──
    const body = bodyRef.current;
    const spot = spotRef.current;
    const tail = tailRef.current;
    const pel = pelletRef.current;
    if (body && spot && tail) {
      s.fish.forEach((f, i) => {
        const wig = Math.sin(f.phase);
        vPos.set(f.x, f.y, f.z);
        mParent.compose(vPos, qTmp.setFromEuler(eTmp.set(0, f.heading + wig * 0.1, 0)), sTmp.set(f.size, f.size, f.size));
        mA.compose(vTmp.set(0, 0, 0), qIdent, sTmp.set(0.05, 0.035, 0.13));
        body.setMatrixAt(i, mB.multiplyMatrices(mParent, mA));
        mA.compose(vTmp.set(0, 0.022, 0.025), qIdent, sTmp.set(0.03, 0.014, 0.06));
        spot.setMatrixAt(i, mB.multiplyMatrices(mParent, mA));
        // tail: pivot at the back of the body, wiggles around Y
        mA.compose(vTmp.set(0, 0, -0.11), qTmp.setFromEuler(eTmp.set(0, -wig * 0.55, 0)), ONE);
        mB.multiplyMatrices(mParent, mA);
        mA.compose(vTmp.set(0, 0, -0.05), qTmp.setFromEuler(eTmp.set(Math.PI / 2, 0, 0)), sTmp.set(0.06, 0.1, 0.012));
        tail.setMatrixAt(i, mB.multiply(mA));
      });
      body.instanceMatrix.needsUpdate = true;
      spot.instanceMatrix.needsUpdate = true;
      tail.instanceMatrix.needsUpdate = true;
    }
    if (pel) {
      s.pellets.forEach((p, i) => {
        if (!p.alive) {
          pel.setMatrixAt(i, ZERO_SCALE);
          return;
        }
        mA.compose(vTmp.set(p.x, p.y, p.z), qIdent, sTmp.set(0.022, 0.016, 0.022));
        pel.setMatrixAt(i, mA);
      });
      pel.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < RIPPLES; i++) {
      const r = s.ripples[i];
      const mesh = rippleRefs.current[i];
      if (!mesh) continue;
      mesh.visible = r.t < 1;
      if (!mesh.visible) continue;
      const k = 0.03 + r.t * 0.22 * r.size;
      mesh.position.set(r.x, surfaceY + 0.006, r.z);
      mesh.scale.set(k, k, k);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - r.t) * 0.7;
    }
  });

  const white = flatMat('#ffffff');
  return (
    <group>
      <instancedMesh ref={bodyRef} args={[geo.oval, white, count]} frustumCulled={false} />
      <instancedMesh ref={spotRef} args={[geo.oval, white, count]} frustumCulled={false} />
      <instancedMesh ref={tailRef} args={[geo.tri, white, count]} frustumCulled={false} />
      <instancedMesh ref={pelletRef} args={[geo.box, flatMat('#a8703c'), MAX_PELLETS]} frustumCulled={false} />
      {Array.from({ length: RIPPLES }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            rippleRefs.current[i] = el;
          }}
          geometry={geo.ring}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <meshBasicMaterial color="#e8f4ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
