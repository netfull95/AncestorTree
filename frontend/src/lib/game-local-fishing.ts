/**
 * @project AncestorTree
 * @file src/lib/game-local-fishing.ts
 * @description Browser-only fishing and basket; never sent to the shared room.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { RELEASE_POINT, type OutdoorCommand, type OutdoorPlayer, type OutdoorSnapshot } from './game-outdoor';

export const FISH_SPECIES = [
  { id: 'carp', label: 'Cá trắm', color: '#86977a', shape: 'fish' },
  { id: 'perch', label: 'Cá rô', color: '#b59b55', shape: 'fish' },
  { id: 'crucian', label: 'Cá diếc', color: '#c3c7bc', shape: 'fish' },
  { id: 'shark', label: 'Cá mập', color: '#7997aa', shape: 'shark' },
  { id: 'ray', label: 'Cá đuối', color: '#9484ae', shape: 'ray' },
] as const;
export type FishId = typeof FISH_SPECIES[number]['id'];
export type LocalFishingCommand = OutdoorCommand | { type: 'store-fish' };
export interface LocalFishing {
  player: OutdoorPlayer;
  basket: FishId[];
  hooked: FishId | null;
  lastCatch: FishId | null;
  landed: FishId | null;
  storingUntil: number;
  caughtAt: number;
  tickAt: number;
}
export function createLocalFishing(now: number): LocalFishing {
  return { player: { name: 'Bạn', seen: now, joinedAt: now, station: null, slot: 0, holding: false,
    basket: 0, biteAt: 0, progress: 0, lastAction: 0, windowAt: now, requests: 0, duckUntil: 0, releaseUntil: 0 },
  basket: [], hooked: null, lastCatch: null, landed: null, storingUntil: 0, caughtAt: 0, tickAt: now };
}
export function isLocalFishingCommand(state: LocalFishing, command: LocalFishingCommand): boolean {
  return command.type === 'store-fish' || command.type === 'cast' || command.type === 'release' || (command.type === 'join' && command.station === 'fish')
    || (state.player.station === 'fish' && ['hold', 'heartbeat', 'leave'].includes(command.type));
}
export function tickLocalFishing(state: LocalFishing, now: number) {
  const p = state.player;
  if (p.station === 'fish' && p.holding && p.biteAt && now >= p.biteAt) {
    p.progress = Math.min(1, p.progress + Math.max(0, Math.min(250, now - Math.max(state.tickAt, p.biteAt))) / 5000);
    if (p.progress >= 1 && state.hooked) {
      state.landed = state.hooked;
      state.hooked = null; p.biteAt = 0; p.progress = 0; p.holding = false;
    }
  }
  if (state.storingUntil && now >= state.storingUntil && state.landed) {
    state.basket.push(state.landed); state.lastCatch = state.landed; state.caughtAt = now;
    state.landed = null; state.storingUntil = 0;
  }
  p.basket = state.basket.length;
  state.tickAt = now;
}
export function applyLocalFishing(state: LocalFishing, command: LocalFishingCommand, now: number, random = Math.random) {
  tickLocalFishing(state, now);
  const p = state.player;
  if (command.type === 'join' && command.station === 'fish') {
    if (p.station) throw new Error('Hãy dừng lượt câu hiện tại trước.');
    p.station = 'fish'; p.joinedAt = now; p.holding = false;
  } else if (command.type === 'store-fish') {
    if (!state.landed || state.storingUntil || p.station !== 'fish') throw new Error('Hãy kéo cá vào bờ trước.');
    state.storingUntil = now + 1800; p.holding = false;
  } else if (command.type === 'leave') {
    p.station = null; p.biteAt = 0; p.progress = 0; p.holding = false; state.hooked = null; state.landed = null; state.storingUntil = 0;
  } else if (command.type === 'hold' || command.type === 'heartbeat') {
    p.holding = p.station === 'fish' && p.biteAt > 0 && now >= p.biteAt && command.holding;
  } else if (command.type === 'cast') {
    if (p.station !== 'fish' || p.biteAt || state.landed) throw new Error('Hãy vào chỗ câu và hoàn tất lượt câu hiện tại.');
    if (state.basket.length >= 20) throw new Error('Giỏ đã đầy. Hãy mang cá đi phóng sinh.');
    state.hooked = FISH_SPECIES[Math.min(4, Math.floor(random() * FISH_SPECIES.length))].id;
    p.biteAt = now + 3000 + Math.floor(random() * 5000); p.progress = 0; p.holding = false;
  } else if (command.type === 'release') {
    if (p.station || Math.hypot(command.x - RELEASE_POINT.x, command.z - RELEASE_POINT.z) >= 4) throw new Error('Hãy đến sàn phóng sinh.');
    if (p.releaseUntil > now) throw new Error('Chờ cá bơi đi rồi thả tiếp nhé.');
    if (command.source === 'basket') {
      if (!state.basket.length) throw new Error('Giỏ chưa có cá.');
      state.basket.shift(); p.basket = state.basket.length;
    }
    p.releaseUntil = now + 2500;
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
