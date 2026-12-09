/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/pigeons.tsx
 * @description Small flock of pigeons pecking on the yard. When the player (or the dog) comes
 *              within ~2.5 m they take off, circle above the yard and land at another spot.
 *              Rendered as 5 instanced meshes (body, head, tail, 2 wings) — 5 draw calls total.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { templeRoofY } from '../layout-data';
import { PIGEON_SPOTS } from './ambient-paths';
import { ambientGeometries, ambientWorld, blockedAt, damp, flatMat, randRange, shortestAngle } from './ambient-shared';

const COUNT = 7;
const SCARE_PLAYER = 2.5;
const SCARE_DOG = 1.6;
const FLY_HEIGHT = 5;
const BODY_COLORS = ['#8a8e98', '#8a8e98', '#9aa0aa', '#e6e4de', '#7a6e66', '#8a8e98', '#a4a8b0'];
const HEAD_COLORS = ['#4e5666', '#4e5666', '#5a6274', '#d8d6d0', '#5e544c', '#4e5666', '#56607a'];

type FlockMode = 'ground' | 'flying' | 'landing';

interface Bird {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  heading: number;
  /** Ground target offset around the spot centre */
  gx: number;
  gz: number;
  /** Pecking timer (s) — > 0 while pecking in place */
  peck: number;
  flap: number;
  angle: number;
  radius: number;
  landed: boolean;
}

interface Flock {
  mode: FlockMode;
  spot: number;
  timer: number;
  cx: number;
  cz: number;
  birds: Bird[];
  time: number;
}

function groundOffset(spot: number): [number, number] {
  const [sx, sz] = PIGEON_SPOTS[spot];
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.9;
    const x = sx + Math.cos(a) * r;
    const z = sz + Math.sin(a) * r;
    if (!blockedAt(x, z, 0.1)) return [x, z];
  }
  return [sx, sz];
}

function createFlock(): Flock {
  const birds: Bird[] = [];
  for (let i = 0; i < COUNT; i++) {
    const [x, z] = groundOffset(0);
    birds.push({
      pos: new THREE.Vector3(x, 0, z),
      vel: new THREE.Vector3(),
      heading: Math.random() * Math.PI * 2,
      gx: x,
      gz: z,
      peck: Math.random() * 2,
      flap: Math.random() * 6,
      angle: (i / COUNT) * Math.PI * 2,
      radius: randRange(2.4, 3.6),
      landed: true,
    });
  }
  return { mode: 'ground', spot: 0, timer: 0, cx: 0, cz: 0, birds, time: 0 };
}

function takeOff(f: Flock): void {
  let next = Math.floor(Math.random() * (PIGEON_SPOTS.length - 1));
  if (next >= f.spot) next += 1;
  f.spot = next;
  const [sx, sz] = PIGEON_SPOTS[next];
  f.cx = sx;
  f.cz = sz;
  f.mode = 'flying';
  f.timer = randRange(5, 8);
  for (const b of f.birds) {
    b.landed = false;
    b.angle = Math.atan2(b.pos.z - sz, b.pos.x - sx);
    b.vel.set(randRange(-0.5, 0.5), randRange(2.5, 3.5), randRange(-0.5, 0.5));
    [b.gx, b.gz] = groundOffset(next);
  }
}

const desired = new THREE.Vector3();

function updateBird(f: Flock, b: Bird, i: number, dt: number): void {
  if (f.mode === 'ground' || b.landed) {
    // wander a few steps, then peck
    if (b.peck > 0) {
      b.peck -= dt;
    } else {
      const dx = b.gx - b.pos.x;
      const dz = b.gz - b.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) {
        b.peck = randRange(1, 3.5);
        const [sx, sz] = PIGEON_SPOTS[f.spot];
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.9;
        if (!blockedAt(sx + Math.cos(a) * r, sz + Math.sin(a) * r, 0.1)) {
          b.gx = sx + Math.cos(a) * r;
          b.gz = sz + Math.sin(a) * r;
        }
      } else {
        const step = Math.min(d, 0.35 * dt);
        b.pos.x += (dx / d) * step;
        b.pos.z += (dz / d) * step;
        b.heading += shortestAngle(b.heading, Math.atan2(dx, dz)) * damp(10, dt);
      }
    }
    b.pos.y = 0;
    b.vel.set(0, 0, 0);
    return;
  }
  if (f.mode === 'flying') {
    b.angle += dt * (0.9 + (i % 3) * 0.1);
    desired.set(
      f.cx + Math.cos(b.angle) * b.radius,
      FLY_HEIGHT + Math.sin(b.angle * 2 + i) * 0.5,
      f.cz + Math.sin(b.angle) * b.radius,
    );
  } else {
    desired.set(b.gx, 0, b.gz);
  }
  const roof = templeRoofY(b.pos.x, b.pos.z);
  if (roof !== null) desired.y = Math.max(desired.y, roof + 1.2);
  // critically-damped-ish spring towards the desired point
  b.vel.x += ((desired.x - b.pos.x) * 2.2 - b.vel.x * 1.7) * dt;
  b.vel.y += ((desired.y - b.pos.y) * 2.2 - b.vel.y * 1.7) * dt;
  b.vel.z += ((desired.z - b.pos.z) * 2.2 - b.vel.z * 1.7) * dt;
  const sp = b.vel.length();
  if (sp > 5) b.vel.multiplyScalar(5 / sp);
  b.pos.addScaledVector(b.vel, dt);
  if (b.pos.y < 0) b.pos.y = 0;
  if (Math.hypot(b.vel.x, b.vel.z) > 0.2) b.heading += shortestAngle(b.heading, Math.atan2(b.vel.x, b.vel.z)) * damp(6, dt);
  if (f.mode === 'landing' && Math.hypot(desired.x - b.pos.x, desired.z - b.pos.z) < 0.15 && b.pos.y < 0.08) {
    b.landed = true;
    b.peck = randRange(0.5, 2);
  }
}

// scratch objects for matrix composition
const mParent = new THREE.Matrix4();
const mLocal = new THREE.Matrix4();
const mA = new THREE.Matrix4();
const mOut = new THREE.Matrix4();
const qTmp = new THREE.Quaternion();
const qIdent = new THREE.Quaternion();
const eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const vTmp = new THREE.Vector3();
const sTmp = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

function setLocal(mesh: THREE.InstancedMesh, i: number, ox: number, oy: number, oz: number, sx: number, sy: number, sz: number): void {
  mLocal.compose(vTmp.set(ox, oy, oz), qIdent, sTmp.set(sx, sy, sz));
  mOut.multiplyMatrices(mParent, mLocal);
  mesh.setMatrixAt(i, mOut);
}

function setWing(mesh: THREE.InstancedMesh, i: number, side: number, flapAngle: number): void {
  mA.compose(vTmp.set(side * 0.045, 0.14, 0.01), qTmp.setFromEuler(eTmp.set(0, 0, side * flapAngle)), ONE);
  mLocal.compose(vTmp.set(side * 0.08, 0, 0), qIdent, sTmp.set(0.16, 0.012, 0.11));
  mOut.multiplyMatrices(mParent, mA).multiply(mLocal);
  mesh.setMatrixAt(i, mOut);
}

export function Pigeons() {
  const geo = ambientGeometries();
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const tailRef = useRef<THREE.InstancedMesh>(null);
  const wingLRef = useRef<THREE.InstancedMesh>(null);
  const wingRRef = useRef<THREE.InstancedMesh>(null);
  const flock = useRef<Flock | null>(null);

  useLayoutEffect(() => {
    const c = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      bodyRef.current?.setColorAt(i, c.set(BODY_COLORS[i % BODY_COLORS.length]));
      tailRef.current?.setColorAt(i, c.set(HEAD_COLORS[i % HEAD_COLORS.length]));
      headRef.current?.setColorAt(i, c.set(HEAD_COLORS[i % HEAD_COLORS.length]));
      wingLRef.current?.setColorAt(i, c.set(BODY_COLORS[i % BODY_COLORS.length]));
      wingRRef.current?.setColorAt(i, c.set(BODY_COLORS[i % BODY_COLORS.length]));
    }
    for (const r of [bodyRef, headRef, tailRef, wingLRef, wingRRef]) {
      if (r.current?.instanceColor) r.current.instanceColor.needsUpdate = true;
    }
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (!flock.current) flock.current = createFlock();
    const f = flock.current;
    f.time += dt;

    // ── flock state ──
    if (f.mode === 'ground') {
      const p = ambientWorld.player;
      const dog = ambientWorld.dog;
      for (const b of f.birds) {
        if (
          (p.inYard && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < SCARE_PLAYER) ||
          Math.hypot(dog.x - b.pos.x, dog.z - b.pos.z) < SCARE_DOG
        ) {
          takeOff(f);
          break;
        }
      }
    } else if (f.mode === 'flying') {
      f.timer -= dt;
      if (f.timer <= 0) f.mode = 'landing';
    } else if (f.birds.every((b) => b.landed)) {
      f.mode = 'ground';
    }

    const body = bodyRef.current;
    const head = headRef.current;
    const tail = tailRef.current;
    const wl = wingLRef.current;
    const wr = wingRRef.current;
    if (!body || !head || !tail || !wl || !wr) return;

    f.birds.forEach((b, i) => {
      updateBird(f, b, i, dt);
      const airborne = !b.landed;
      const climbing = airborne ? Math.max(-0.5, Math.min(0.5, -b.vel.y * 0.12)) : 0;
      // pecking: quick head dips
      const peckDip = !airborne && b.peck > 0 ? Math.max(0, Math.sin(f.time * 9 + i)) : 0;
      const bob = !airborne && b.peck <= 0 ? Math.sin(f.time * 14 + i) * 0.015 : 0;
      mParent.compose(b.pos, qTmp.setFromEuler(eTmp.set(climbing + peckDip * 0.25, b.heading, 0)), ONE);
      setLocal(body, i, 0, 0.1, 0, 0.085, 0.08, 0.14);
      setLocal(tail, i, 0, 0.12, -0.14, 0.06, 0.015, 0.1);
      setLocal(head, i, 0, 0.18 - peckDip * 0.05, 0.1 + bob + peckDip * 0.03, 0.05, 0.055, 0.06);
      if (airborne) b.flap += dt * 22;
      if (airborne) {
        const flapAngle = Math.sin(b.flap) * 0.9;
        setWing(wl, i, 1, flapAngle);
        setWing(wr, i, -1, flapAngle);
      } else {
        // folded along the body
        setLocal(wl, i, 0.06, 0.125, -0.03, 0.03, 0.06, 0.16);
        setLocal(wr, i, -0.06, 0.125, -0.03, 0.03, 0.06, 0.16);
      }
    });
    for (const m of [body, head, tail, wl, wr]) m.instanceMatrix.needsUpdate = true;
  });

  const mat = flatMat('#ffffff');
  return (
    <group>
      <instancedMesh ref={bodyRef} args={[geo.ball, mat, COUNT]} frustumCulled={false} castShadow />
      <instancedMesh ref={headRef} args={[geo.ball, mat, COUNT]} frustumCulled={false} />
      <instancedMesh ref={tailRef} args={[geo.box, mat, COUNT]} frustumCulled={false} />
      <instancedMesh ref={wingLRef} args={[geo.box, mat, COUNT]} frustumCulled={false} />
      <instancedMesh ref={wingRRef} args={[geo.box, mat, COUNT]} frustumCulled={false} />
    </group>
  );
}
