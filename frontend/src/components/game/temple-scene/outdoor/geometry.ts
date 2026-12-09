/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/geometry.ts
 * @description Pure activity transforms and outdoor collision geometry.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { POND, PLAYGROUND, STATIONS, DUCK_COUNT, duckPosition, inPond, type OutdoorSnapshot, type StationId } from '@/lib/game-outdoor';
export const OUTDOOR_BENCHES = [-12, -3, 8].map(z => ({ x: POND.maxX + 2.7, z }));
export const OUTDOOR_TREES = [-13, -4, 6, 14].flatMap(z => [{ x: POND.maxX + 4, z }, { x: PLAYGROUND.minX - 3.8, z }]);
export const OUTDOOR_COLLIDERS = [
  ...OUTDOOR_BENCHES.map(b => ({ minX: b.x - 0.4, maxX: b.x + 0.4, minZ: b.z - 1, maxZ: b.z + 1 })),
  ...OUTDOOR_TREES.map(b => ({ minX: b.x - 0.25, maxX: b.x + 0.25, minZ: b.z - 0.25, maxZ: b.z + 0.25 })),
  ...[-2, 2].map(dx => ({ minX: STATIONS.swing.x + dx - 0.2, maxX: STATIONS.swing.x + dx + 0.2, minZ: STATIONS.swing.z - 0.2, maxZ: STATIONS.swing.z + 0.2 })),
];
export function swingAngle(snapshot: OutdoorSnapshot | null, now: number) {
  const { energy, drive } = snapshot?.swing ?? { energy: 1, drive: 1 };
  const current = drive + (energy - drive) * Math.exp(-Math.max(0, now - (snapshot?.now ?? now)) / 1800);
  return Math.sin(now / 800) * (0.08 + current * 0.55);
}
export function stationPose(id: StationId, slot: number, now: number, snapshot: OutdoorSnapshot | null) {
  const s = STATIONS[id];
  if (id === 'swing') {
    const angle = swingAngle(snapshot, now);
    return { x: s.x + (slot ? 0.45 : -0.45), y: 3.8 - Math.cos(angle) * 3.3, z: s.z + Math.sin(angle) * 3.3, rotY: slot ? Math.PI : 0 };
  }
  if (id === 'tug') {
    const team = slot < 3 ? -1 : 1;
    return { x: s.x + team * (1.5 + (slot % 3) * 1.2) + contestOffset(id, now, snapshot), y: 0, z: s.z, rotY: team < 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  if (id === 'stick') return { x: s.x + (slot ? 0.9 : -0.9) + contestOffset(id, now, snapshot), y: 0, z: s.z, rotY: slot ? -Math.PI / 2 : Math.PI / 2 };
  return { x: s.x - 0.4, y: 0.15, z: -12 + slot * 2.5, rotY: -Math.PI / 2 };
}

/** One common translation keeps both teams, hands and rope/stick aligned. */
export function contestOffset(id: 'tug' | 'stick', now: number, snapshot: OutdoorSnapshot | null) {
  const phase = (now - (snapshot?.rounds[id].start ?? 0)) / 1000;
  const seats = snapshot?.seats[id] ?? [];
  const active = STATIONS[id].capacity - seats.length + seats.filter(p => p.holding).length;
  const amplitude = (id === 'tug' ? 0.55 : 0.35) * active / STATIONS[id].capacity;
  return (Math.sin(phase * 1.8) * 0.75 + Math.sin(phase * 3.6) * 0.25) * amplitude;
}

/** Chase from behind without entering docks or overlapping a duck's body. */
export function swimmerTarget(now: number) {
  const id = Math.floor(now / 24000) % DUCK_COUNT;
  const duck = duckPosition(id, now), next = duckPosition(id, now + 80);
  const dx = next.x - duck.x, dz = next.z - duck.z, length = Math.hypot(dx, dz) || 1;
  const gap = 1.15 + Math.max(0, 1 - (now % 24000) / 12000) * 1.5;
  return { x: Math.max(POND.minX + 2, Math.min(POND.maxX - 2, duck.x - dx / length * gap)),
    z: Math.max(POND.minZ + 2, Math.min(POND.maxZ - 2, duck.z - dz / length * gap)) };
}

/** Docks remain walkable above the water; elsewhere crossing the grassy bank enters swimming. */
export function isSwimmingAt(x: number, z: number) {
  const fishingDock = x > POND.maxX - 1.5 && z > -14.25 && z < -2.25;
  const releaseDock = x > POND.maxX - 1.8 && z > 9.4 && z < 12.6;
  return inPond(x, z) && !fishingDock && !releaseDock;
}

export function outdoorGroundY(x: number, z: number) {
  const fishDock = x > POND.maxX - 1.5 && x < POND.maxX + 1.2 && z > -14.25 && z < -2.25;
  const releaseDock = x > POND.maxX - 1.8 && x < POND.maxX + 1.8 && z > 9.4 && z < 12.6;
  return fishDock || releaseDock ? 0.19 : 0;
}
