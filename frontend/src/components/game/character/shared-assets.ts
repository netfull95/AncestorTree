/**
 * @project AncestorTree
 * @file src/components/game/character/shared-assets.ts
 * @description Shared low-poly geometries, fixed-colour materials and a disposable
 *              per-colour material hook for the 3D character model.
 *              Unit-sized geometries are scaled per mesh, so they are created once
 *              and shared by every character instance (never disposed).
 * @version 1.0.0
 * @updated 2026-12-02
 */
'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/** Fixed colours mirrored from docs/04-build/game-art/draw_nhan_vat.py */
export const FIXED_COLORS = {
  skin: '#f0c8a0',
  skinDark: '#d6aa82',
  hair: '#241e1c',
  gray: '#c4c4ca',
  grayDark: '#96969e',
  eye: '#281e1e',
  mouth: '#be6e64',
  blush: '#eca096',
  shoe: '#362a26',
  whitePants: '#eeeef0',
  cane: '#785432',
  khan: '#22285a',
  khanLight: '#30387e',
  ribbon: '#dc3c3c',
} as const;

export type FixedColorKey = keyof typeof FIXED_COLORS;

export interface SharedGeometries {
  box: THREE.BoxGeometry;
  /** Low-poly sphere (icosahedron, detail 1) */
  ball: THREE.IcosahedronGeometry;
  /** Upper ~60% of a sphere — hair cap */
  cap: THREE.SphereGeometry;
  /** 8-sided cylinder */
  cylinder: THREE.CylinderGeometry;
  /** 8-sided frustum (top radius 0.6, bottom 1) — skirt */
  frustum: THREE.CylinderGeometry;
  /** 5-sided cone — beard */
  cone: THREE.ConeGeometry;
}

let geometries: SharedGeometries | null = null;
let fixedMaterials: Record<FixedColorKey, THREE.MeshStandardMaterial> | null = null;

function makeMaterial(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0 });
}

/** Lazily created unit geometries shared by all characters. */
export function getSharedGeometries(): SharedGeometries {
  if (!geometries) {
    geometries = {
      box: new THREE.BoxGeometry(1, 1, 1),
      ball: new THREE.IcosahedronGeometry(1, 1),
      cap: new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.6),
      cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
      frustum: new THREE.CylinderGeometry(0.6, 1, 1, 8),
      cone: new THREE.ConeGeometry(1, 1, 5),
    };
  }
  return geometries;
}

/** Lazily created materials for colours that never change (skin, hair, shoes...). */
export function getFixedMaterials(): Record<FixedColorKey, THREE.MeshStandardMaterial> {
  if (!fixedMaterials) {
    const entries = (Object.keys(FIXED_COLORS) as FixedColorKey[]).map(
      (key) => [key, makeMaterial(FIXED_COLORS[key])] as const,
    );
    fixedMaterials = Object.fromEntries(entries) as Record<FixedColorKey, THREE.MeshStandardMaterial>;
  }
  return fixedMaterials;
}

/** Returns `color` multiplied by `factor` (clamped) as a hex string. */
export function shade(color: string, factor: number): string {
  const c = new THREE.Color(color).multiplyScalar(factor);
  c.r = Math.min(1, c.r);
  c.g = Math.min(1, c.g);
  c.b = Math.min(1, c.b);
  return `#${c.getHexString()}`;
}

/**
 * Material for a config-driven colour. Re-created only when the colour changes;
 * the previous instance is disposed on change/unmount.
 */
export function useColorMaterial(color: string): THREE.MeshStandardMaterial {
  const material = useMemo(() => makeMaterial(color), [color]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}
