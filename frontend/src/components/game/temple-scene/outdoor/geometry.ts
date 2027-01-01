/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/geometry.ts
 * @description Pure activity transforms and outdoor collision geometry.
 * @version 1.2.0
 * @updated 2027-01-02
 */
import { POND, PLAYGROUND, STATIONS, DUCK_COUNT, duckPosition, inPond, swingEnergyAfter, type OutdoorSnapshot, type StationId } from '@/lib/game-outdoor';
import { GRIP } from '../../character/folk-clock';
import { BEAT_MS, DRAG_MS, PARTY_MS, READY_MS, activeShare, smooth, strainAt, swingPhase, type ContestId, type ContestView } from './folk-rhythm';

export const OUTDOOR_BENCHES = [-12, -3, 8].map(z => ({ x: POND.maxX + 2.7, z }));
export const OUTDOOR_TREES = [-13, -4, 6, 14].flatMap(z => [{ x: POND.maxX + 4, z }, { x: PLAYGROUND.minX - 3.8, z }]);
/** Half the width of the swing frame: wide enough for the chase camera to stay inside the legs. */
export const SWING_SPAN = 3.1;
/** The cầm trịch and their drum, across from the road: in front of the camera of both teams, outside the ring. */
export const LEADER_SPOT = {
  tug: { x: STATIONS.tug.x, z: STATIONS.tug.z - 1.9 },
  stick: { x: STATIONS.stick.x, z: STATIONS.stick.z - 3.1 },
};
/** Where the drum stands from the cầm trịch, under their left hand. */
export const DRUM = { x: 0.42, y: 0.72, z: 0.34, radius: 0.27 };
export const OUTDOOR_COLLIDERS = [
  ...Object.values(LEADER_SPOT).map(({ x, z }) => ({ minX: x - 0.25, maxX: x + DRUM.x + DRUM.radius, minZ: z - 0.25, maxZ: z + DRUM.z + DRUM.radius })),
  ...OUTDOOR_BENCHES.map(b => ({ minX: b.x - 0.4, maxX: b.x + 0.4, minZ: b.z - 1, maxZ: b.z + 1 })),
  ...OUTDOOR_TREES.map(b => ({ minX: b.x - 0.25, maxX: b.x + 0.25, minZ: b.z - 0.25, maxZ: b.z + 0.25 })),
  ...[-SWING_SPAN, SWING_SPAN].map(dx => ({ minX: STATIONS.swing.x + dx - 0.2, maxX: STATIONS.swing.x + dx + 0.2, minZ: STATIONS.swing.z - 1.1, maxZ: STATIONS.swing.z + 1.1 })),
];
/** Beam to board, and the ground height of the beam. */
export const SWING_LENGTH = 3.3;
export const SWING_TOP = 3.8;
const BOARD_TOP = SWING_LENGTH - 0.05;
/** Metres either side of the middle; the finale carries the loser over the line (kéo co) or out of the ring. */
const SWAY = { tug: 0.85, stick: 0.5 };
const FINALE = { tug: 1.75, stick: 2.1 };
export const TUG_LINE = 1.5;
export const STICK_RING = 2.5;

/** 0..1, how high this pair is swinging right now. */
export function swingEnergy(snapshot: OutdoorSnapshot | null, now: number) {
  return snapshot ? swingEnergyAfter(snapshot.swing, now - snapshot.now) : 1;
}
export function swingAngle(snapshot: OutdoorSnapshot | null, now: number) {
  return Math.sin(swingPhase(now)) * (0.1 + swingEnergy(snapshot, now) * 0.7);
}
export function stationPose(id: StationId, slot: number, now: number, snapshot: OutdoorSnapshot | null, view?: ContestView) {
  const s = STATIONS[id];
  if (id === 'swing') {
    // Partners stand face to face on the board and tilt with it.
    const angle = swingAngle(snapshot, now), cos = Math.cos(angle), sin = Math.sin(angle), along = slot ? GRIP.swingZ : -GRIP.swingZ;
    return { x: s.x, y: SWING_TOP - BOARD_TOP * cos + along * sin, z: s.z + BOARD_TOP * sin + along * cos, rotY: slot ? Math.PI : 0 };
  }
  // Everyone stands behind the rope / pole as seen from the road, so nobody hides it.
  if (id === 'tug') {
    const team = slot < 3 ? -1 : 1;
    return { x: s.x + team * (1.5 + (slot % 3) * 1.1) + contestOffset(id, now, snapshot, view), y: 0, z: s.z - GRIP.side, rotY: team < 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  if (id === 'stick') return { x: s.x + (slot ? 1 : -1) + contestOffset(id, now, snapshot, view), y: 0, z: s.z - GRIP.side, rotY: slot ? -Math.PI / 2 : Math.PI / 2 };
  return { x: s.x - 0.4, y: 0.15, z: -12 + slot * 2.5, rotY: -Math.PI / 2 };
}

/** Where a beat leaves the rope, -1..1: the same on every screen and unrelated to the result. */
const beatTarget = (beat: number, round: number) => Math.sin(beat * 2.4 + round * 1.7) * 0.65 + Math.sin(beat * 1.1 + round) * 0.35;

/** One common translation keeps both teams, hands and rope/stick aligned. */
export function contestOffset(id: ContestId, now: number, snapshot: OutdoorSnapshot | null, view?: ContestView) {
  const round = snapshot?.rounds[id];
  const since = round?.previous ? now - (view?.seenAt ?? round.start) : Infinity;
  if (since < READY_MS) {
    const towards = (round?.previous?.winner ? 1 : -1) * (id === 'tug' ? 1 : -1);
    return towards * FINALE[id] * smooth(0, DRAG_MS, since) * (1 - smooth(PARTY_MS, READY_MS, since));
  }
  const beats = (now - (round?.start ?? 0)) / BEAT_MS, beat = Math.floor(beats), turn = round?.number ?? 0;
  const from = beatTarget(beat - 1, turn), to = beatTarget(beat, turn);
  const sway = from + (to - from) * smooth(0.42, 0.72, beats - beat);
  const strain = strainAt(round, now);
  return (sway * SWAY[id] * (1 - strain) * smooth(READY_MS, READY_MS + 1500, since) + Math.sin(now / 42) * 0.025 * strain)
    * (view?.share ?? activeShare(id, snapshot));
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
