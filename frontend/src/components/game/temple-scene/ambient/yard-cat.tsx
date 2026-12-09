/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/yard-cat.tsx
 * @description Low-poly grey cat (9 meshes) that naps curled up on the stone benches / temple
 *              porch, watches the player when they come close, and now and then hops down and
 *              strolls to another resting spot along the lane in front of the benches.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { CAT_SPOTS } from './ambient-paths';
import { ambientGeometries, ambientWorld, damp, flatMat, randRange, shortestAngle } from './ambient-shared';

const COAT = '#6e6964';
const COAT_LIGHT = '#d8d2c8';
const WALK_SPEED = 0.55;
const HOP_TIME = 0.45;

interface RoutePoint {
  x: number;
  y: number;
  z: number;
}

interface CatState {
  spot: number;
  resting: boolean;
  timer: number;
  route: RoutePoint[];
  seg: number;
  segT: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  curl: number;
  phase: number;
  time: number;
}

const LEGS: [number, number, number][] = [
  [0.045, 0.11, 0],
  [-0.045, 0.11, Math.PI],
  [0.045, -0.11, Math.PI],
  [-0.045, -0.11, 0],
];

function initialState(): CatState {
  const s = CAT_SPOTS[0];
  return { spot: 0, resting: true, timer: 18, route: [], seg: 0, segT: 0, x: s.x, y: s.y, z: s.z, heading: 0.4, curl: 1, phase: 0, time: 0 };
}

function startTrip(s: CatState): void {
  let next = Math.floor(Math.random() * (CAT_SPOTS.length - 1));
  if (next >= s.spot) next += 1;
  const from = CAT_SPOTS[s.spot];
  const to = CAT_SPOTS[next];
  s.route = [
    { x: s.x, y: s.y, z: s.z },
    { x: from.ax, y: 0, z: from.az },
    { x: to.ax, y: 0, z: to.az },
    { x: to.x, y: to.y, z: to.z },
  ];
  s.spot = next;
  s.seg = 0;
  s.segT = 0;
  s.resting = false;
}

/** Advance along the route; hops (arc) on segments with a height change. Returns true when done. */
function advance(s: CatState, dt: number): boolean {
  const a = s.route[s.seg];
  const b = s.route[s.seg + 1];
  if (!b) return true;
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const hop = Math.abs(b.y - a.y) > 0.15;
  const dur = hop ? HOP_TIME : Math.max(0.05, len / WALK_SPEED);
  s.segT = Math.min(1, s.segT + dt / dur);
  const t = s.segT;
  s.x = a.x + (b.x - a.x) * t;
  s.z = a.z + (b.z - a.z) * t;
  s.y = a.y + (b.y - a.y) * t + (hop ? Math.sin(Math.PI * t) * 0.22 : 0);
  if (len > 0.02) s.heading += shortestAngle(s.heading, Math.atan2(b.x - a.x, b.z - a.z)) * damp(hop ? 20 : 8, dt);
  if (t >= 1) {
    s.seg += 1;
    s.segT = 0;
  }
  return s.seg >= s.route.length - 1;
}

export function YardCat() {
  const geo = ambientGeometries();
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const state = useRef<CatState>(initialState());

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = state.current;
    s.time += dt;
    let walking = false;
    let lookYaw = 0;
    if (s.resting) {
      s.timer -= dt;
      if (s.timer <= 0) startTrip(s);
      // lift the head and watch the player when they come close
      const p = ambientWorld.player;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < 2.2) {
        lookYaw = Math.max(-1.1, Math.min(1.1, shortestAngle(s.heading, Math.atan2(p.x - s.x, p.z - s.z))));
      }
    } else {
      walking = true;
      if (advance(s, dt)) {
        s.resting = true;
        s.timer = randRange(20, 45);
      }
    }
    const wantCurl = s.resting && s.timer > 1.2 ? 1 : 0;
    s.curl += (wantCurl - s.curl) * damp(3, dt);
    if (walking) s.phase += dt * 11;
    const walk = walking ? 1 - s.curl : 0;

    if (root.current) {
      root.current.position.set(s.x, s.y, s.z);
      root.current.rotation.y = s.heading;
    }
    if (torso.current) torso.current.position.y = -0.105 * s.curl;
    if (body.current) body.current.scale.y = 0.13 * (1 + Math.sin(s.time * 2.2) * 0.05 * s.curl);
    if (head.current) {
      const watching = lookYaw !== 0 ? 1 : 0;
      head.current.rotation.x = 0.35 * s.curl * (1 - watching) + Math.sin(s.phase * 2) * 0.05 * walk;
      head.current.rotation.y = lookYaw !== 0 ? lookYaw : 0.7 * s.curl;
      head.current.position.y = 0.29 - 0.03 * s.curl * (1 - watching);
    }
    if (tail.current) {
      tail.current.rotation.x = 0.9 * (1 - s.curl) + Math.sin(s.time * 1.3) * 0.08;
      tail.current.rotation.y = 1.7 * s.curl + Math.sin(s.time * (walking ? 3 : 0.8)) * 0.25;
    }
    for (let i = 0; i < 4; i++) {
      const leg = legs.current[i];
      if (!leg) continue;
      leg.rotation.x = (i < 2 ? -1.5 : 1.5) * s.curl + Math.sin(s.phase + LEGS[i][2]) * 0.55 * walk;
      leg.scale.y = 1 - 0.8 * s.curl; // tucked under the body while curled up
    }
  });

  const coat = flatMat(COAT);
  const light = flatMat(COAT_LIGHT);
  return (
    <group ref={root}>
      <group ref={torso}>
        <mesh ref={body} geometry={geo.box} material={coat} position={[0, 0.2, 0]} scale={[0.13, 0.13, 0.34]} castShadow />
        <group ref={head} position={[0, 0.29, 0.19]}>
          <mesh geometry={geo.box} material={coat} scale={[0.13, 0.11, 0.12]} castShadow />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.cone} material={coat} position={[sx * 0.04, 0.08, -0.01]} scale={[0.03, 0.06, 0.025]} />
          ))}
        </group>
        <group ref={tail} position={[0, 0.23, -0.16]}>
          <mesh geometry={geo.box} material={coat} position={[0, 0, -0.14]} scale={[0.03, 0.03, 0.28]} />
        </group>
        {LEGS.map(([x, z], i) => (
          <group
            key={i}
            ref={(el) => {
              legs.current[i] = el;
            }}
            position={[x, 0.14, z]}
          >
            <mesh geometry={geo.box} material={light} position={[0, -0.07, 0]} scale={[0.04, 0.14, 0.04]} />
          </group>
        ))}
      </group>
    </group>
  );
}
