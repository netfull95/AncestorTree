/**
 * @project AncestorTree
 * @file src/lib/game-local-fishing.ts
 * @description Browser-only fishing: wait for the float to sink, strike, then reel while the fish rests and
 *              let go while it runs. Basket and personal log stay here, never sent to the shared room.
 * @version 2.0.0
 * @updated 2027-01-01
 */
import { RELEASE_POINT, type OutdoorCommand, type OutdoorPlayer, type OutdoorSnapshot } from './game-outdoor';

/** `weight` is the share of bites in percent, `fight` the reeling difficulty, `size` the game's range in cm. */
export const FISH_SPECIES = [
  { id: 'perch', label: 'Cá rô', rarity: 1, fight: 1, weight: 15, size: [8, 20] },
  { id: 'crucian', label: 'Cá diếc', rarity: 1, fight: 1, weight: 15, size: [10, 25] },
  { id: 'tilapia', label: 'Cá rô phi', rarity: 1, fight: 1, weight: 13, size: [15, 35] },
  { id: 'silver-carp', label: 'Cá mè', rarity: 2, fight: 2, weight: 11, size: [30, 70] },
  { id: 'common-carp', label: 'Cá chép', rarity: 2, fight: 2, weight: 11, size: [25, 70] },
  { id: 'catfish', label: 'Cá trê', rarity: 2, fight: 2, weight: 9, size: [20, 45] },
  { id: 'grass-carp', label: 'Cá trắm', rarity: 3, fight: 3, weight: 7, size: [40, 100] },
  { id: 'snakehead', label: 'Cá quả', rarity: 3, fight: 3, weight: 5, size: [30, 80] },
  { id: 'red-carp', label: 'Cá chép đỏ', rarity: 3, fight: 2, weight: 4, size: [20, 45] },
  { id: 'ray', label: 'Cá đuối', rarity: 4, fight: 3, weight: 4, size: [60, 150] },
  { id: 'shark', label: 'Cá mập', rarity: 4, fight: 4, weight: 4, size: [120, 250] },
  { id: 'golden-carp', label: 'Cá chép vàng', rarity: 4, fight: 4, weight: 2, size: [40, 80] },
] as const;
export type FishId = typeof FISH_SPECIES[number]['id'];
export const RARITY_LABELS = ['Thường', 'Ít gặp', 'Hiếm', 'Đặc biệt'] as const;
export const speciesOf = (id: FishId) => FISH_SPECIES.find(f => f.id === id)!;

export const BASKET_SIZE = 20;
/** A strike this soon after the float sinks starts the fight with a head start. */
export const SHARP_STRIKE_MS = 700;
export const DANGER_TENSION = 0.8;
const STORE_MS = 1800;
const RELEASE_MS = 2500;
/** A double tap on "Thả câu" must not count as striking early. */
const CAST_GUARD_MS = 900;
/** Striking a blink before the float sinks still counts. */
const EARLY_GRACE_MS = 250;
const RUN_WARNING_MS = 600;
const SNAP_MS = 500;
const SLACK_MS = 6000;
// Per fight level 1–4. Level 1 never snaps the line, so holding on is enough for the small fish.
const STRIKE_WINDOW_MS = [2600, 2200, 1900, 1600];
const REEL_MS = [3500, 4500, 6000, 7000];
const RUN_TENSION = [0.78, 1.25, 1.4, 1.6];
const REST_MS = [[2500, 4000], [2000, 3200], [1600, 2800], [1400, 2400]];
const RUN_MS = [[900, 1300], [1200, 1900], [1400, 2200], [1500, 2400]];

export interface Catch { id: FishId; size: number }
export type FishLog = Partial<Record<FishId, { count: number; best: number }>>;
export type FishingPhase = 'idle' | 'wait' | 'bite' | 'fight' | 'landed' | 'storing';
export type FishingMiss = 'early' | 'late' | 'snap' | 'slack';
export type LocalFishingCommand = OutdoorCommand | { type: 'store-fish' };
export interface LocalFishing {
  player: OutdoorPlayer;
  phase: FishingPhase;
  phaseAt: number;
  hooked: Catch | null;
  landed: Catch | null;
  released: Catch | null;
  basket: Catch[];
  log: FishLog;
  /** What the landed fish means for the log */
  news: 'new' | 'record' | null;
  miss: FishingMiss | null;
  /** Times of the false bites before `player.biteAt` */
  nibbles: number[];
  sharp: boolean;
  /** 0 slack … 1 about to snap */
  tension: number;
  run: 'rest' | 'warn' | 'run';
  runAt: number;
  runUntil: number;
  strainMs: number;
  slackMs: number;
  tickAt: number;
}
export function createLocalFishing(now: number): LocalFishing {
  return { player: { name: 'Bạn', seen: now, joinedAt: now, station: null, slot: 0, holding: false,
    basket: 0, biteAt: 0, progress: 0, lastAction: 0, windowAt: now, requests: 0, duckUntil: 0, releaseUntil: 0 },
  phase: 'idle', phaseAt: now, hooked: null, landed: null, released: null, basket: [], log: {}, news: null, miss: null, nibbles: [], sharp: false,
  tension: 0, run: 'rest', runAt: 0, runUntil: 0, strainMs: 0, slackMs: 0, tickAt: now };
}
/** Stored logs come from the browser, so keep only known species with sane numbers. */
export function parseFishLog(raw: string | null): FishLog {
  const log: FishLog = {};
  try {
    const data: unknown = JSON.parse(raw ?? '{}');
    if (!data || typeof data !== 'object') return log;
    for (const { id, size } of FISH_SPECIES) {
      const entry = (data as Record<string, unknown>)[id] as { count?: unknown; best?: unknown } | undefined;
      if (!Number.isInteger(entry?.count) || !Number.isInteger(entry?.best) || (entry!.count as number) < 1) continue;
      log[id] = { count: entry!.count as number, best: Math.max(size[0], Math.min(size[1], entry!.best as number)) };
    }
  } catch { /* unreadable: start a new log */ }
  return log;
}
export function isLocalFishingCommand(state: LocalFishing, command: LocalFishingCommand): boolean {
  return command.type === 'store-fish' || command.type === 'cast' || command.type === 'release' || (command.type === 'join' && command.station === 'fish')
    || (state.player.station === 'fish' && ['hold', 'heartbeat', 'leave'].includes(command.type));
}
const between = ([min, max]: readonly number[], random: () => number) => min + (max - min) * random();

/** Species not caught yet bite twice as often, so the log keeps filling up. */
export function pickCatch(log: FishLog, random = Math.random): Catch {
  const weights = FISH_SPECIES.map(f => f.weight * (log[f.id] ? 1 : 2));
  let left = random() * weights.reduce((sum, w) => sum + w, 0);
  const index = weights.findIndex(w => (left -= w) < 0);
  const { id, size: [min, max] } = FISH_SPECIES[index < 0 ? 0 : index];
  return { id, size: Math.round(min + (max - min) * random() ** 1.6) };
}
function enter(state: LocalFishing, phase: FishingPhase, now: number) { state.phase = phase; state.phaseAt = now; }
function clearLine(state: LocalFishing, now: number, miss: FishingMiss | null = null) {
  const p = state.player;
  p.biteAt = 0; p.progress = 0; p.holding = false;
  state.hooked = null; state.landed = null; state.miss = miss; state.nibbles = []; state.tension = 0; state.run = 'rest';
  enter(state, 'idle', now);
}
function scheduleRun(state: LocalFishing, now: number, random: () => number) {
  const level = speciesOf(state.hooked!.id).fight - 1;
  state.runAt = now + between(REST_MS[level], random);
  state.runUntil = state.runAt + between(RUN_MS[level], random);
}
function strike(state: LocalFishing, now: number, random: () => number) {
  const p = state.player;
  state.sharp = now - p.biteAt <= SHARP_STRIKE_MS;
  p.progress = state.sharp ? 0.15 : 0; p.holding = true;
  state.tension = 0.3; state.strainMs = 0; state.slackMs = 0; state.run = 'rest';
  scheduleRun(state, now, random);
  enter(state, 'fight', now);
}
function land(state: LocalFishing, now: number) {
  const fish = state.hooked!, known = state.log[fish.id];
  clearLine(state, now);
  state.landed = fish;
  state.news = !known ? 'new' : fish.size > known.best ? 'record' : null;
  state.log = { ...state.log, [fish.id]: { count: (known?.count ?? 0) + 1, best: Math.max(known?.best ?? 0, fish.size) } };
  enter(state, 'landed', now);
}
function tickFight(state: LocalFishing, now: number, random: () => number) {
  const p = state.player, level = speciesOf(state.hooked!.id).fight - 1;
  const elapsed = Math.max(0, Math.min(250, now - Math.max(state.tickAt, state.phaseAt)));
  if (now >= state.runUntil) scheduleRun(state, now, random);
  state.run = now >= state.runAt ? 'run' : now >= state.runAt - RUN_WARNING_MS ? 'warn' : 'rest';
  const running = state.run === 'run';
  const goal = p.holding ? (running ? RUN_TENSION[level] : 0.55) : running ? 0.3 : 0.05;
  state.tension = Math.min(1.05, goal + (state.tension - goal) * Math.exp(-elapsed / (goal > state.tension ? 900 : 400)));
  state.strainMs = state.tension >= 1 ? state.strainMs + elapsed : 0;
  if (p.holding) state.slackMs = 0;
  else if (!running) state.slackMs += elapsed;
  const gain = p.holding ? elapsed / REEL_MS[level] * (running ? 0.35 : 1) : running ? -elapsed / 40_000 : 0;
  p.progress = Math.max(0, Math.min(1, p.progress + gain));
  if (p.progress >= 1) land(state, now);
  else if (state.strainMs >= SNAP_MS) clearLine(state, now, 'snap');
  else if (state.slackMs >= SLACK_MS) clearLine(state, now, 'slack');
}
export function tickLocalFishing(state: LocalFishing, now: number, random = Math.random) {
  const p = state.player;
  if (state.phase === 'wait' && now >= p.biteAt) enter(state, 'bite', p.biteAt);
  if (state.phase === 'bite' && now >= p.biteAt + STRIKE_WINDOW_MS[speciesOf(state.hooked!.id).fight - 1]) clearLine(state, now, 'late');
  else if (state.phase === 'fight') tickFight(state, now, random);
  else if (state.phase === 'storing' && now >= state.phaseAt + STORE_MS) {
    state.basket.push(state.landed!);
    clearLine(state, now);
  }
  p.basket = state.basket.length;
  state.tickAt = now;
}
export function applyLocalFishing(state: LocalFishing, command: LocalFishingCommand, now: number, random = Math.random) {
  tickLocalFishing(state, now, random);
  const p = state.player;
  if (command.type === 'join' && command.station === 'fish') {
    if (p.station) throw new Error('Hãy dừng lượt câu hiện tại trước.');
    p.station = 'fish'; p.joinedAt = now;
    clearLine(state, now);
  } else if (command.type === 'store-fish') {
    if (state.phase !== 'landed') throw new Error('Hãy kéo cá vào bờ trước.');
    enter(state, 'storing', now);
  } else if (command.type === 'leave') {
    p.station = null;
    clearLine(state, now);
  } else if (command.type === 'hold') {
    if (!command.holding) p.holding = false;
    else if (state.phase === 'fight') p.holding = true;
    else if (state.phase === 'bite' || (state.phase === 'wait' && p.biteAt - now <= EARLY_GRACE_MS)) strike(state, now, random);
    else if (state.phase === 'wait' && now - state.phaseAt > CAST_GUARD_MS) clearLine(state, now, 'early');
  } else if (command.type === 'cast') {
    if (p.station !== 'fish' || state.phase !== 'idle') throw new Error('Hãy vào chỗ câu và hoàn tất lượt câu hiện tại.');
    if (state.basket.length >= BASKET_SIZE) throw new Error('Giỏ đã đầy. Hãy mang cá đi phóng sinh.');
    clearLine(state, now);
    state.hooked = pickCatch(state.log, random);
    const wait = between([3000, 8000], random), count = Math.floor(random() * 3);
    p.biteAt = now + wait;
    state.nibbles = Array.from({ length: count }, (_, i) => now + 1200 + (wait - 2200) * (i + random() * 0.8) / count);
    enter(state, 'wait', now);
  } else if (command.type === 'release') {
    if (p.station || Math.hypot(command.x - RELEASE_POINT.x, command.z - RELEASE_POINT.z) >= 4) throw new Error('Hãy đến sàn phóng sinh.');
    if (p.releaseUntil > now) throw new Error('Chờ cá bơi đi rồi thả tiếp nhé.');
    if (command.source === 'basket') {
      if (!state.basket.length) throw new Error('Giỏ chưa có cá.');
      state.released = state.basket.shift()!; p.basket = state.basket.length;
    } else state.released = { id: 'red-carp', size: 25 };
    p.releaseUntil = now + RELEASE_MS;
  }
}
/** Overlay only local visuals. Do not persist this snapshot or use it for shared heartbeats. */
export function withLocalFishing(base: OutdoorSnapshot, local: LocalFishing, now: number): OutdoorSnapshot {
  const fishing = local.player.station === 'fish';
  const self = { ...(base.self ?? local.player), basket: local.basket.length,
    releaseUntil: base.now + Math.max(0, local.player.releaseUntil - now) };
  if (fishing) Object.assign(self, local.player, {
    biteAt: local.player.biteAt ? base.now + local.player.biteAt - now : 0,
    joinedAt: base.now + local.player.joinedAt - now,
  });
  return { ...base, self, seats: { ...base.seats, fish: fishing
    ? [{ slot: 0, name: 'Bạn', self: true, holding: local.player.holding }] : [] } };
}
