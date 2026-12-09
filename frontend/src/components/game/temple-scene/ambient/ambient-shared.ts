/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/ambient-shared.ts
 * @description Shared helpers for the ambient life (villagers, animals, koi): unit geometries,
 *              flat-shaded materials cache, walkability checks against the layout colliders,
 *              player-position estimate from the follow camera, and small math utilities.
 * @version 1.0.0
 * @updated 2026-12-03
 */

import * as THREE from 'three';
import { COLLIDERS, COMPOUND, type Aabb } from '../layout-data';

// ─── Shared unit geometries (scaled per mesh — never disposed, live for the page) ──────────
let geoCache: {
  box: THREE.BoxGeometry;
  ball: THREE.IcosahedronGeometry;
  cone: THREE.ConeGeometry;
  tri: THREE.ConeGeometry;
  ring: THREE.RingGeometry;
  oval: THREE.SphereGeometry;
} | null = null;

export function ambientGeometries() {
  if (!geoCache) {
    geoCache = {
      box: new THREE.BoxGeometry(1, 1, 1),
      ball: new THREE.IcosahedronGeometry(1, 0),
      cone: new THREE.ConeGeometry(1, 1, 4),
      tri: new THREE.ConeGeometry(1, 1, 3),
      ring: new THREE.RingGeometry(0.82, 1, 16),
      oval: new THREE.SphereGeometry(1, 6, 4),
    };
  }
  return geoCache;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();

/** Flat-shaded standard material, cached by colour (shared across all ambient meshes). */
export function flatMat(color: string): THREE.MeshStandardMaterial {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 });
    matCache.set(color, m);
  }
  return m;
}

// ─── Walkability ────────────────────────────────────────────────────────────
/** Inner yard limits (m), a little inside the perimeter walls. */
export const YARD: Aabb = {
  minX: COMPOUND.minX + 0.4,
  maxX: COMPOUND.maxX - 0.4,
  minZ: COMPOUND.minZ + 0.4,
  maxZ: COMPOUND.maxZ - 0.4,
};

/** True if a circle of radius r at (x, z) overlaps any collider or leaves the yard. */
export function blockedAt(x: number, z: number, r: number): boolean {
  if (x - r < YARD.minX || x + r > YARD.maxX || z - r < YARD.minZ || z + r > YARD.maxZ) return true;
  for (const c of COLLIDERS) {
    if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
  }
  return false;
}

/** True if the straight segment a→b stays clear (sampled every ~0.25 m). */
export function segmentClear(ax: number, az: number, bx: number, bz: number, r: number): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (blockedAt(ax + (bx - ax) * t, az + (bz - az) * t, r)) return false;
  }
  return true;
}

/** Open yard areas animals may wander in (front yard, east yard). */
export const WANDER_ZONES: Aabb[] = [
  { minX: -8.0, maxX: 10.5, minZ: 9.0, maxZ: 15.8 },
  { minX: 4.6, maxX: 9.4, minZ: -9.2, maxZ: 4.4 },
];

/** Random clear point inside one of the zones (falls back to the zone centre). */
export function randomClearPoint(zones: Aabb[], r: number, rand: () => number = Math.random): [number, number] {
  for (let i = 0; i < 24; i++) {
    const zone = zones[Math.floor(rand() * zones.length)];
    const x = zone.minX + rand() * (zone.maxX - zone.minX);
    const z = zone.minZ + rand() * (zone.maxZ - zone.minZ);
    if (!blockedAt(x, z, r)) return [x, z];
  }
  const z0 = zones[0];
  return [(z0.minX + z0.maxX) / 2, (z0.minZ + z0.maxZ) / 2];
}

// ─── Player position ────────────────────────────────────────────────────────
/** Eye height used by the follow camera's look target (player.tsx EYE_HEIGHT). */
const CAM_TARGET_Y = 1.4;
const fwd = new THREE.Vector3();

/**
 * Estimate the player's feet position from the follow camera: the camera looks at a point
 * 1.4 m above the player's feet, so intersect the view ray with that plane.
 */
export function estimatePlayerXZ(camera: THREE.Camera, out: { x: number; z: number }): void {
  camera.getWorldDirection(fwd);
  const p = camera.position;
  if (fwd.y < -0.02 && p.y > CAM_TARGET_Y) {
    const t = (CAM_TARGET_Y - p.y) / fwd.y;
    out.x = p.x + fwd.x * t;
    out.z = p.z + fwd.z * t;
  } else {
    out.x = p.x + fwd.x * 5.5;
    out.z = p.z + fwd.z * 5.5;
  }
}

// ─── Math ───────────────────────────────────────────────────────────────────
export function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Frame-rate independent exponential approach factor. */
export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

export function randRange(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

// ─── Shared world snapshot (one canvas per page; written once per frame) ─────
export interface AmbientPoint {
  x: number;
  z: number;
}

export const ambientWorld: { player: AmbientPoint & { inYard: boolean }; dog: AmbientPoint } = {
  player: { x: 0, z: 100, inYard: false },
  dog: { x: 0, z: 100 },
};

export function setAmbientPlayer(x: number, z: number): void {
  ambientWorld.player.x = x;
  ambientWorld.player.z = z;
  ambientWorld.player.inYard = x > YARD.minX && x < YARD.maxX && z > YARD.minZ && z < YARD.maxZ;
}

export function setAmbientDog(x: number, z: number): void {
  ambientWorld.dog.x = x;
  ambientWorld.dog.z = z;
}
