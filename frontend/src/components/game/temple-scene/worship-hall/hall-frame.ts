/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/hall-frame.ts
 * @description Beams of the worship hall as plain boxes (no React, so the camera test can use them).
 * @version 1.0.0
 * @updated 2027-01-01
 */
import { TEMPLE, TEMPLE_HALL, TEMPLE_INNER, TEMPLE_ROOF, templeRoofY } from '../layout-data';
import type { BoxInstance } from '../primitives';

/** Wooden lining sits this far below the tiles (templeRoofY). */
export const LINING_DROP = 0.07;
const BEAM_T = 0.15;

/** Roof underside height (lining) at (x, z), or the wall-top fallback outside the roof. */
export function liningY(x: number, z: number): number {
  return (templeRoofY(x, z) ?? TEMPLE.wallH) - LINING_DROP;
}

function frameBoxes(): BoxInstance[] {
  const r = TEMPLE_INNER;
  const y = TEMPLE_HALL.beamY;
  const list: BoxInstance[] = [];
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    list.push({ position: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  // tie beams across the hall on every column line + king posts up to the ridge
  for (const z of TEMPLE_HALL.columnZs) {
    add(r.minX, r.maxX, y, y + BEAM_T, z - BEAM_T / 2, z + BEAM_T / 2);
    const top = liningY(TEMPLE.ridgeX, z) - 0.05;
    add(TEMPLE.ridgeX - 0.07, TEMPLE.ridgeX + 0.07, y + BEAM_T, top, z - 0.07, z + 0.07);
  }
  // longitudinal beams on the column rows
  for (const x of TEMPLE_HALL.columnXs) {
    add(x - BEAM_T / 2, x + BEAM_T / 2, y + BEAM_T, y + BEAM_T * 2, r.minZ, r.maxZ);
  }
  // purlins (xà gồ) under the lining, cut where the hips come down
  const { eaveY: e, gableY: g } = TEMPLE;
  const { z0, z1, inset } = TEMPLE_ROOF;
  for (const x of [-8.4, -6.9, -5.4, -2.4, -0.9, 0.6, 1.4]) {
    const yTop = liningY(x, (z0 + z1) / 2);
    const dz = ((yTop + 0.05 - e) / (g - e)) * inset;
    const za = Math.max(r.minZ, z0 + dz);
    const zb = Math.min(r.maxZ, z1 - dz);
    if (zb - za > 0.5) add(x - 0.06, x + 0.06, yTop - 0.11, yTop, za, zb);
  }
  // ridge beam between the gable triangles
  const ry = liningY(TEMPLE.ridgeX, (z0 + z1) / 2);
  add(TEMPLE.ridgeX - 0.09, TEMPLE.ridgeX + 0.09, ry - 0.18, ry, z0 + inset + 0.05, z1 - inset - 0.05);
  return list;
}
export const FRAME = frameBoxes();
