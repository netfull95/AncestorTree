/**
 * @project AncestorTree
 * @file src/lib/__tests__/game-context.test.ts
 * @description Local fishing boundaries, context keys, ritual timeline and activity geometry.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { describe, it, expect } from 'vitest';
import { createLocalFishing, applyLocalFishing, tickLocalFishing, withLocalFishing, isLocalFishingCommand, FISH_SPECIES } from '../game-local-fishing';
import { createOutdoorState, outdoorSnapshot, RELEASE_POINT, POND, STATIONS } from '../game-outdoor';
import { actionForKey } from '@/components/game/temple-scene/control-state';
import { isActionAllowed } from '@/components/game/temple-scene/ritual/ritual-rules';
import { ritualPoseAt, ritualDuration } from '@/components/game/character/character-actions';
import { stationPose, contestOffset, swimmerTarget, isSwimmingAt } from '@/components/game/temple-scene/outdoor/geometry';
import { constrainTempleCamera } from '@/components/game/temple-scene/camera-bounds';
import { TEMPLE_INNER, roofUndersideY } from '@/components/game/temple-scene/layout-data';

function hooked(random = () => 0) {
  const s = createLocalFishing(0);
  applyLocalFishing(s, { type: 'join', station: 'fish' }, 0);
  applyLocalFishing(s, { type: 'cast' }, 0, random);
  return s;
}
function reel(s: ReturnType<typeof hooked>, at: number) {
  applyLocalFishing(s, { type: 'hold', holding: true }, at);
  for (let t = at + 100; t <= at + 5100; t += 100) tickLocalFishing(s, t);
}
describe('browser-only fishing', () => {
  it('waits for a bite and pauses progress on release', () => {
    const s = hooked();
    applyLocalFishing(s, { type: 'hold', holding: true }, 1000);
    tickLocalFishing(s, 2000); expect(s.player.progress).toBe(0);
    applyLocalFishing(s, { type: 'hold', holding: true }, 3000);
    for (let t = 3100; t <= 4000; t += 100) tickLocalFishing(s, t);
    expect(s.player.progress).toBeCloseTo(0.2);
    applyLocalFishing(s, { type: 'hold', holding: false }, 4000);
    tickLocalFishing(s, 7000); expect(s.player.progress).toBeCloseTo(0.2);
  });
  it('requires putting the landed fish into the basket and completes the animation once', () => {
    const s = hooked(); reel(s, 3000);
    expect(s.landed).toBe('carp'); expect(s.basket).toEqual([]);
    expect(() => applyLocalFishing(s, { type: 'cast' }, 8200)).toThrow();
    applyLocalFishing(s, { type: 'store-fish' }, 8200);
    expect(() => applyLocalFishing(s, { type: 'store-fish' }, 8300)).toThrow();
    tickLocalFishing(s, 9999); expect(s.basket).toEqual([]);
    tickLocalFishing(s, 10000); tickLocalFishing(s, 12000);
    expect(s.basket).toEqual(['carp']); expect(s.landed).toBeNull();
  });
  it('supports every requested species', () => {
    for (let i = 0; i < FISH_SPECIES.length; i++) expect(hooked(() => (i + 0.1) / 5).hooked).toBe(FISH_SPECIES[i].id);
  });
  it('does not award a fish when stopping before storage', () => {
    const s = hooked(); reel(s, 3000);
    applyLocalFishing(s, { type: 'leave' }, 8200);
    tickLocalFishing(s, 20000);
    expect(s.basket).toEqual([]); expect(s.landed).toBeNull(); expect(s.player.station).toBeNull();
  });
  it('keeps basket/release state local without mutating a server snapshot', () => {
    const s = createLocalFishing(0); s.basket = ['ray', 'shark'];
    const base = outdoorSnapshot(createOutdoorState(100), null, 100);
    const before = JSON.stringify(base);
    const overlay = withLocalFishing(base, s, 100);
    expect(overlay.self?.basket).toBe(2); expect(JSON.stringify(base)).toBe(before);
    applyLocalFishing(s, { type: 'release', source: 'basket', ...RELEASE_POINT }, 200);
    expect(s.basket).toEqual(['shark']);
    expect(() => applyLocalFishing(s, { type: 'release', source: 'basket', ...RELEASE_POINT }, 300)).toThrow();
    applyLocalFishing(s, { type: 'release', source: 'provided', ...RELEASE_POINT }, 3000);
    expect(s.basket).toEqual(['shark']);
  });
  it('caps the basket and refuses release away from the dock', () => {
    const s = createLocalFishing(0); s.basket = Array(20).fill('perch');
    applyLocalFishing(s, { type: 'join', station: 'fish' }, 0);
    expect(() => applyLocalFishing(s, { type: 'cast' }, 0)).toThrow('Giỏ đã đầy');
    applyLocalFishing(s, { type: 'leave' }, 0);
    expect(() => applyLocalFishing(s, { type: 'release', source: 'basket', x: 0, z: 0 }, 0)).toThrow();
  });
  it('routes fishing commands locally but leaves group games on the shared path', () => {
    const s = hooked();
    for (const cmd of [{ type: 'hold', holding: true }, { type: 'cast' }, { type: 'store-fish' }, { type: 'leave' }] as const) expect(isLocalFishingCommand(s, cmd)).toBe(true);
    expect(isLocalFishingCommand(s, { type: 'join', station: 'tug' })).toBe(false);
  });
});
describe('context actions and geometry', () => {
  it('keeps maximum zoom inside the hall in every orbit direction and below the roof', () => {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
      const camera = constrainTempleCamera({ x: -3 + Math.sin(angle) * 40, y: 35, z: Math.cos(angle) * 40 });
      expect(camera.x).toBeGreaterThan(TEMPLE_INNER.minX);
      expect(camera.x).toBeLessThan(TEMPLE_INNER.maxX);
      expect(camera.z).toBeGreaterThan(TEMPLE_INNER.minZ);
      expect(camera.z).toBeLessThan(TEMPLE_INNER.maxZ);
      expect(camera.y).toBeLessThan(roofUndersideY(camera.x, camera.z)!);
    }
  });
  it('replaces greetings with ritual keys only inside the hall', () => {
    expect([1, 2, 3].map(n => actionForKey(`Digit${n}`, true))).toEqual(['incense', 'vai', 'quy-lay']);
    expect(actionForKey('Digit1', false)).toBe('wave');
    expect(isActionAllowed('incense', false)).toBe(false);
    expect(isActionAllowed('greet', true)).toBe(false);
  });
  it('raises incense, bows, then lowers hands within the ritual duration', () => {
    const pose = { clasp: 0, bow: 0, kneel: 0, prost: 0 };
    expect(ritualPoseAt('incense', 2.5, pose).clasp).toBe(1);
    expect(ritualPoseAt('incense', 3.5, pose).bow).toBeGreaterThan(0.9);
    expect(ritualPoseAt('incense', ritualDuration('incense'), pose).clasp).toBe(0);
  });
  it('moves contestants together with the rope/stick, preserving clearance', () => {
    const snapshot = outdoorSnapshot(createOutdoorState(0), null, 0);
    for (const id of ['tug', 'stick'] as const) {
      const delta = contestOffset(id, 1000, snapshot);
      expect(Math.abs(delta)).toBeGreaterThan(0.1);
      const left = stationPose(id, 0, 1000, snapshot), right = stationPose(id, id === 'tug' ? 3 : 1, 1000, snapshot);
      expect((left.x + right.x) / 2).toBeCloseTo(STATIONS[id].x + delta);
    }
  });
  it('keeps the swimmer target inside open water, clear of decks and posts', () => {
    for (let t = 0; t < 120000; t += 250) {
      const p = swimmerTarget(t);
      expect(p.x).toBeGreaterThanOrEqual(POND.minX + 2);
      expect(p.x).toBeLessThanOrEqual(POND.maxX - 2);
      expect(isSwimmingAt(p.x, p.z)).toBe(true);
    }
  });
});
