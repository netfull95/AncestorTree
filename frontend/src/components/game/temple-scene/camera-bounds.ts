/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/camera-bounds.ts
 * @description Keep an indoor camera inside the hall walls and below its roof.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { TEMPLE, TEMPLE_INNER, roofUndersideY } from './layout-data';

/** Mutable vector helper, matching the frame-loop control helpers without allocations. */
export function constrainTempleCamera<T extends { x: number; y: number; z: number }>(point: T): T {
  const margin = 0.3;
  point.x = Math.max(TEMPLE_INNER.minX + margin, Math.min(TEMPLE_INNER.maxX - margin, point.x));
  point.z = Math.max(TEMPLE_INNER.minZ + margin, Math.min(TEMPLE_INNER.maxZ - margin, point.z));
  point.y = Math.max(0.4, Math.min((roofUndersideY(point.x, point.z) ?? TEMPLE.eaveY) - margin, point.y));
  return point;
}
