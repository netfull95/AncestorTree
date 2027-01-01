/**
 * @project AncestorTree
 * @file src/lib/game-outdoor.ts
 * @description Shared outdoor rules, world coordinates and authoritative state reducer.
 * @version 1.2.0
 * @updated 2027-01-02
 */
import { COMPOUND } from '@/components/game/temple-scene/layout-data';

export const POND = { minX: COMPOUND.minX - 20, maxX: COMPOUND.minX - 5, minZ: COMPOUND.minZ, maxZ: COMPOUND.maxZ };
export const PLAYGROUND = { minX: COMPOUND.maxX + 5, maxX: COMPOUND.maxX + 25, minZ: COMPOUND.minZ, maxZ: COMPOUND.maxZ };
export const STATIONS = {
  tug: { label: 'Kéo co', x: PLAYGROUND.minX + 10, z: 8, capacity: 6 },
  stick: { label: 'Đẩy gậy', x: PLAYGROUND.minX + 7, z: -2, capacity: 2 },
  swing: { label: 'Đánh đu đôi', x: PLAYGROUND.minX + 10, z: -11, capacity: 2 },
  fish: { label: 'Câu cá', x: POND.maxX + 0.6, z: -8, capacity: 4 },
} as const;
export type StationId = keyof typeof STATIONS;
export const STATION_IDS = Object.keys(STATIONS) as StationId[];
export const RELEASE_POINT = { x: POND.maxX + 0.8, z: 11 };
export const SWIM_ENTRY = { x: POND.maxX + 1, z: 3 };
export const LEASE_MS = 15_000;
export const SESSION_MS = 30 * 60_000;
export const DUCK_COUNT = 5;
export const isStation = (v: string): v is StationId => Object.hasOwn(STATIONS, v);
export function inPond(x: number, z: number, inset = 0) {
  return x > POND.minX + inset && x < POND.maxX - inset && z > POND.minZ + inset && z < POND.maxZ - inset;
}
export function duckPosition(id: number, now: number) {
  const phase = now / 7000 + id * 1.7;
  return { x: (POND.minX + POND.maxX) / 2 + Math.sin(phase) * 4.5,
    z: Math.cos(phase * 0.77 + id) * 10 };
}
export interface OutdoorPlayer {
  name: string; seen: number; joinedAt: number; station: StationId | null; slot: number;
  holding: boolean; basket: number; biteAt: number; progress: number;
  lastAction: number; windowAt: number; requests: number; duckUntil: number; releaseUntil: number;
}
/** `score`: rounds won by blue and red in this kéo co match, the round that just ended included. */
export interface OutdoorResult { winner: number; at: number; score?: [number, number] }
export interface OutdoorRound { start: number; end: number; number: number; previous: OutdoorResult | null }
export interface OutdoorState {
  schema: 1; tickAt: number; swing: { energy: number; drive: number };
  rounds: Record<'tug' | 'stick' | 'swing', OutdoorRound>;
  players: Record<string, OutdoorPlayer>;
  ducks: number[]; npcDuck: { cycle: number; id: number; until: number };
}
export type OutdoorCommand =
  | { type: 'heartbeat'; holding: boolean }
  | { type: 'join'; station: StationId }
  | { type: 'leave' }
  | { type: 'hold'; holding: boolean }
  | { type: 'cast' }
  | { type: 'catch'; duck: number; x: number; z: number }
  | { type: 'release'; source: 'basket' | 'provided'; x: number; z: number };
export class OutdoorError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}
/** A swing gains and loses height over several passes, like a real one. */
const SWING_BUILD_MS = 5000;
export const swingEnergyAfter = ({ energy, drive }: OutdoorState['swing'], ms: number) => drive + (energy - drive) * Math.exp(-Math.max(0, ms) / SWING_BUILD_MS);
/** Kéo co is best of three; đẩy gậy is decided in one round, which has no score. */
export const MATCH_WINS = 2;
export const matchDecided = ({ score }: OutdoorResult) => !score || Math.max(...score) >= MATCH_WINS;
/** Rounds each side brings into the round being played. */
export const matchScore = ({ previous }: OutdoorRound): [number, number] => (previous?.score && !matchDecided(previous) ? previous.score : [0, 0]);
const duration = (id: string, random: () => number) => id === 'swing' ? 60_000 : 20_000 + Math.floor(random() * 20_001);
export function createOutdoorState(now: number, random = Math.random): OutdoorState {
  const round = (id: string): OutdoorRound => ({ start: now, end: now + duration(id, random), number: 1, previous: null });
  return { schema: 1, tickAt: now, swing: { energy: 1, drive: 1 }, rounds: { tug: round('tug'), stick: round('stick'), swing: round('swing') }, players: {}, ducks: Array(DUCK_COUNT).fill(0), npcDuck: { cycle: Math.floor(now / 24000), id: -1, until: 0 } };
}
/** Only the server owns this state in shared mode. Same reducer powers explicit local NPC practice. */
export function advanceOutdoor(state: OutdoorState, now: number, random = Math.random) {
  const elapsed = Math.max(0, Math.min(2500, now - state.tickAt));
  state.swing.energy = swingEnergyAfter(state.swing, now - state.tickAt);
  for (const [key, p] of Object.entries(state.players)) {
    if (now - p.seen > SESSION_MS) { delete state.players[key]; continue; }
    if (p.station === 'swing' && now - p.joinedAt >= 60_000) { p.station = null; p.holding = false; }
    if (now - p.seen > LEASE_MS) { p.station = null; p.holding = false; }
    if (now - p.seen > 5000) p.holding = false;
    if (p.station === 'fish' && p.biteAt > 0 && now >= p.biteAt && p.holding) {
      p.progress = Math.min(1, p.progress + Math.min(elapsed, Math.max(0, now - p.biteAt)) / 5000);
      if (p.progress >= 1) { p.basket = Math.min(20, p.basket + 1); p.biteAt = 0; p.progress = 0; p.holding = false; }
    }
  }
  for (const id of ['tug', 'stick', 'swing'] as const) {
    const r = state.rounds[id];
    if (now >= r.end) {
      const result: OutdoorResult = { winner: Math.floor(random() * 2), at: now };
      if (id === 'tug') {
        const [blue, red] = matchScore(r);
        result.score = result.winner ? [blue, red + 1] : [blue + 1, red];
      }
      r.previous = result;
      r.start = now; r.end = now + duration(id, random); r.number++;
      if (id === 'swing' || !matchDecided(result)) continue; // the same teams go on
      for (const p of Object.values(state.players)) if (p.station === id) { p.station = null; p.holding = false; }
    }
  }
  const cycle = Math.floor(now / 24000), phase = now % 24000;
  if (cycle !== state.npcDuck.cycle && phase >= 12000 && phase < 16000) {
    const id = cycle % DUCK_COUNT;
    state.npcDuck.cycle = cycle;
    if (state.ducks[id] <= now) {
      state.ducks[id] = now + 4000;
      state.npcDuck.id = id; state.npcDuck.until = now + 2500;
    }
  }
  updateSwingDrive(state);
  state.tickAt = now;
  return state;
}
export function applyOutdoor(state: OutdoorState, key: string, name: string, command: OutdoorCommand, now: number, random = Math.random) {
  advanceOutdoor(state, now, random);
  let p = state.players[key];
  if (!p) {
    if (Object.keys(state.players).length >= 128) throw new OutdoorError('Khu vui chơi đang đông, vui lòng thử lại sau.', 503);
    p = state.players[key] = { name, seen: now, joinedAt: now, station: null, slot: 0, holding: false, basket: 0, biteAt: 0, progress: 0,
      lastAction: 0, windowAt: now, requests: 0, duckUntil: 0, releaseUntil: 0 };
  }
  if (now - p.windowAt >= 60_000) { p.windowAt = now; p.requests = 0; }
  if (++p.requests > 180) throw new OutdoorError('Thao tác quá nhanh, hãy thử lại sau ít giây.', 429);
  p.name = name; p.seen = now;
  if (command.type === 'heartbeat' || command.type === 'hold') {
    p.holding = !!p.station && command.holding;
  } else if (command.type === 'join') {
    if (p.station) throw new OutdoorError('Hãy dừng trò chơi hiện tại trước.');
    const id = command.station;
    const occupied = Object.values(state.players).filter(v => v.station === id);
    const free = Array.from({ length: STATIONS[id].capacity }, (_, i) => i).filter(i => !occupied.some(v => v.slot === i));
    if (!free.length) throw new OutdoorError('Đã đủ người. Bạn có thể đứng xem và thử lại khi có chỗ.');
    if (id === 'tug') {
      const left = occupied.filter(v => v.slot < 3).length;
      const right = occupied.length - left;
      const team = left <= right ? 0 : 1;
      free.sort((a, b) => Number(Math.floor(a / 3) !== team) - Number(Math.floor(b / 3) !== team));
    }
    p.station = id; p.joinedAt = now; p.slot = free[0]; p.holding = false; p.biteAt = 0; p.progress = 0;
  } else if (command.type === 'leave') {
    p.station = null; p.holding = false; p.biteAt = 0; p.progress = 0;
  } else if (command.type === 'cast') {
    if (p.station !== 'fish' || p.biteAt) throw new OutdoorError('Hãy vào chỗ câu cá và hoàn tất lượt câu hiện tại.');
    if (p.basket >= 20) throw new OutdoorError('Giỏ đã đầy, hãy mang cá đi phóng sinh.');
    p.biteAt = now + 3000 + Math.floor(random() * 5000); p.progress = 0; p.holding = false;
  } else if (command.type === 'catch') {
    if (p.station || !inPond(command.x, command.z) || command.duck < 0 || command.duck >= DUCK_COUNT)
      throw new OutdoorError('Hãy bơi đến gần vịt.');
    const d = duckPosition(command.duck, now);
    if (Math.hypot(command.x - d.x, command.z - d.z) > 2.5) throw new OutdoorError('Vịt bơi xa rồi, hãy đến gần hơn.');
    if (state.ducks[command.duck] > now || p.duckUntil > now) throw new OutdoorError('Vịt đang được ôm, hãy chờ thả lại.');
    state.ducks[command.duck] = now + 4000; p.duckUntil = now + 2500;
  } else if (command.type === 'release') {
    if (p.station || Math.hypot(command.x - RELEASE_POINT.x, command.z - RELEASE_POINT.z) > 4)
      throw new OutdoorError('Hãy đến sàn phóng sinh.');
    if (p.releaseUntil > now) throw new OutdoorError('Đang thả cá, bạn chờ một chút nhé.');
    if (command.source === 'basket') {
      if (p.basket < 1) throw new OutdoorError('Giỏ chưa có cá. Bạn có thể chọn cá chuẩn bị sẵn.');
      p.basket--;
    }
    p.releaseUntil = now + 2500;
  }
  updateSwingDrive(state);
  return state;
}
function updateSwingDrive(state: OutdoorState) {
  const seats = Object.values(state.players).filter(p => p.station === 'swing');
  state.swing.drive = (2 - seats.length + seats.filter(p => p.holding).length) / 2;
}
export interface OutdoorSeat { slot: number; name: string; self: boolean; holding: boolean }
export interface OutdoorSnapshot {
  now: number; rounds: OutdoorState['rounds']; ducks: number[]; swing: OutdoorState['swing']; npcDuck: OutdoorState['npcDuck'];
  seats: Record<StationId, OutdoorSeat[]>;
  self: OutdoorPlayer | null;
}
/** No internal account/session keys leave the server. */
export function outdoorSnapshot(state: OutdoorState, selfKey: string | null, now: number): OutdoorSnapshot {
  const seats = Object.fromEntries(STATION_IDS.map(id => [id, Object.entries(state.players)
    .filter(([, p]) => p.station === id).map(([key, p]) => ({ slot: p.slot, name: p.name, self: key === selfKey, holding: p.holding }))])) as OutdoorSnapshot['seats'];
  return { now, rounds: state.rounds, ducks: state.ducks, swing: state.swing, npcDuck: state.npcDuck, seats, self: selfKey ? state.players[selfKey] ?? null : null };
}
