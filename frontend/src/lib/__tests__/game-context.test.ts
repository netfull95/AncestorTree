/**
 * @project AncestorTree
 * @file src/lib/__tests__/game-context.test.ts
 * @description Local fishing rules and fish meshes, context keys, chase camera, ritual timeline and activity geometry.
 * @version 1.1.0
 * @updated 2027-01-01
 */
import { describe, it, expect } from 'vitest';
import {
  applyLocalFishing, createLocalFishing, isLocalFishingCommand, parseFishLog, pickCatch, speciesOf, tickLocalFishing, withLocalFishing,
  BASKET_SIZE, DANGER_TENSION, FISH_SPECIES, type Catch, type FishId, type FishLog, type LocalFishing,
} from '../game-local-fishing';
import { createOutdoorState, outdoorSnapshot, RELEASE_POINT, POND, STATIONS } from '../game-outdoor';
import { actionForKey, createControlState, DEFAULT_PITCH, type ControlState } from '@/components/game/temple-scene/control-state';
import { followBehind, shortestAngle, steerHeading, gameViewOffset } from '@/components/game/temple-scene/camera-follow';
import { isActionAllowed } from '@/components/game/temple-scene/ritual/ritual-rules';
import { ritualPoseAt, ritualDuration } from '@/components/game/character/character-actions';
import { stationPose, contestOffset, swimmerTarget, isSwimmingAt } from '@/components/game/temple-scene/outdoor/geometry';
import { FISH_SHAPES } from '@/components/game/temple-scene/outdoor/fish-shapes';
import { buildFishGeometry } from '@/components/game/temple-scene/outdoor/fish-geometry';
import { blocksView, constrainTempleCamera } from '@/components/game/temple-scene/camera-bounds';
import { TEMPLE_INNER, roofUndersideY } from '@/components/game/temple-scene/layout-data';

/** Cast for one species: random 0 picks the bite time, the species comes from the log-free weights. */
function cast(id: FishId = 'perch') {
  const s = createLocalFishing(0);
  applyLocalFishing(s, { type: 'join', station: 'fish' }, 0);
  applyLocalFishing(s, { type: 'cast' }, 0, () => 0);
  s.hooked = { id, size: speciesOf(id).size[0] };
  return s;
}
const press = (s: LocalFishing, at: number) => applyLocalFishing(s, { type: 'hold', holding: true }, at, () => 0.5);
const letGo = (s: LocalFishing, at: number) => applyLocalFishing(s, { type: 'hold', holding: false }, at, () => 0.5);
/** Ticks like the game does; `skill` decides whether the button is down. Returns when the fight ended. */
function fight(s: LocalFishing, at: number, skill: (s: LocalFishing) => boolean, limit = 60_000) {
  let t = at;
  for (; t < at + limit && s.phase === 'fight'; t += 100) {
    if (skill(s) !== s.player.holding) (skill(s) ? press : letGo)(s, t);
    tickLocalFishing(s, t, () => 0.5);
  }
  return t;
}
const careful = (s: LocalFishing) => s.run !== 'run' && s.tension < DANGER_TENSION;
describe('browser-only fishing', () => {
  it('strikes only once the float sinks, with a head start for a sharp strike', () => {
    const s = cast();
    tickLocalFishing(s, 2900); expect(s.phase).toBe('wait');
    tickLocalFishing(s, 3000); expect(s.phase).toBe('bite');
    press(s, 3400);
    expect(s.phase).toBe('fight'); expect(s.sharp).toBe(true); expect(s.player.progress).toBeCloseTo(0.15);
    const slow = cast(); press(slow, 4500);
    expect(slow.phase).toBe('fight'); expect(slow.sharp).toBe(false); expect(slow.player.progress).toBe(0);
  });
  it('forgives a double tap on the cast and loses the fish on an early or late strike', () => {
    const s = cast();
    press(s, 300); expect(s.phase).toBe('wait');
    press(s, 1500); expect(s.phase).toBe('idle'); expect(s.miss).toBe('early');
    const late = cast('shark');
    tickLocalFishing(late, 3000); tickLocalFishing(late, 4700);
    expect(late.phase).toBe('idle'); expect(late.miss).toBe('late');
    applyLocalFishing(late, { type: 'cast' }, 5000); expect(late.miss).toBeNull();
  });
  it('lands the small fish by just holding on, but snaps the line of a fighter', () => {
    for (const { id, fight: level } of FISH_SPECIES) {
      const s = cast(id); press(s, 3100);
      fight(s, 3200, () => true);
      expect(s.phase, id).toBe(level === 1 ? 'landed' : 'idle');
      expect(s.miss, id).toBe(level === 1 ? null : 'snap');
    }
  });
  it('lands every species when letting go during its runs, harder fish taking longer', () => {
    const times = FISH_SPECIES.map(({ id, fight: level }) => {
      const s = cast(id); press(s, 3100);
      const end = fight(s, 3200, careful);
      expect(s.landed?.id, id).toBe(id);
      return { level, seconds: (end - 3100) / 1000 };
    });
    for (const { seconds } of times) { expect(seconds).toBeGreaterThan(2); expect(seconds).toBeLessThan(25); }
    const average = (level: number) => { const all = times.filter(t => t.level === level); return all.reduce((sum, t) => sum + t.seconds, 0) / all.length; };
    expect(average(4)).toBeGreaterThan(average(1));
  });
  it('lets the fish off a slack line', () => {
    const s = cast('common-carp'); press(s, 3100);
    fight(s, 3200, () => false);
    expect(s.miss).toBe('slack'); expect(s.player.progress).toBe(0);
  });
  it('requires putting the landed fish into the basket and completes the animation once', () => {
    const s = cast(); press(s, 3100);
    const end = fight(s, 3200, () => true);
    expect(s.landed?.id).toBe('perch'); expect(s.basket).toEqual([]);
    expect(() => applyLocalFishing(s, { type: 'cast' }, end)).toThrow();
    applyLocalFishing(s, { type: 'store-fish' }, end);
    expect(() => applyLocalFishing(s, { type: 'store-fish' }, end + 100)).toThrow();
    tickLocalFishing(s, end + 1799); expect(s.basket).toEqual([]);
    tickLocalFishing(s, end + 1800); tickLocalFishing(s, end + 4000);
    expect(s.basket.map(c => c.id)).toEqual(['perch']); expect(s.landed).toBeNull(); expect(s.phase).toBe('idle');
  });
  it('does not award a fish when stopping before storage, but keeps it in the log', () => {
    const s = cast(); press(s, 3100);
    const end = fight(s, 3200, () => true);
    applyLocalFishing(s, { type: 'leave' }, end);
    tickLocalFishing(s, end + 20_000);
    expect(s.basket).toEqual([]); expect(s.landed).toBeNull(); expect(s.player.station).toBeNull();
    expect(s.log.perch).toEqual({ count: 1, best: 8 });
  });
  it('tells new species and records apart', () => {
    const catchOne = (size: number, log: FishLog) => {
      const s = cast(); s.log = log; s.hooked = { id: 'perch', size }; press(s, 3100); fight(s, 3200, () => true);
      return s;
    };
    const first = catchOne(12, {}); expect(first.news).toBe('new');
    const bigger = catchOne(15, first.log); expect(bigger.news).toBe('record'); expect(bigger.log.perch).toEqual({ count: 2, best: 15 });
    expect(catchOne(9, bigger.log)).toMatchObject({ news: null, log: { perch: { count: 3, best: 15 } } });
  });
  it('can bite with every species, and prefers the ones missing from the log', () => {
    const seen = new Set<FishId>(); let known = 0;
    const log: FishLog = { perch: { count: 1, best: 10 } };
    for (let i = 0; i < 2000; i++) {
      const { id, size } = pickCatch({}, () => (i + 0.5) / 2000), range = speciesOf(id).size;
      seen.add(id); expect(size).toBeGreaterThanOrEqual(range[0]); expect(size).toBeLessThanOrEqual(range[1]);
      if (pickCatch(log, () => (i + 0.5) / 2000).id === 'perch') known++;
    }
    expect(seen.size).toBe(FISH_SPECIES.length);
    expect(known / 2000).toBeLessThan(0.1); // 15% of the bites while still missing
    expect(FISH_SPECIES.reduce((sum, f) => sum + f.weight, 0)).toBe(100);
  });
  it('reads back a stored log and drops anything it does not recognise', () => {
    const log: FishLog = { perch: { count: 2, best: 15 }, shark: { count: 1, best: 200 } };
    expect(parseFishLog(JSON.stringify(log))).toEqual(log);
    expect(parseFishLog(null)).toEqual({}); expect(parseFishLog('{oops')).toEqual({}); expect(parseFishLog('[1]')).toEqual({});
    expect(parseFishLog('{"dragon":{"count":1,"best":9},"perch":{"count":"2","best":9},"ray":{"count":1,"best":9999},"shark":null}')).toEqual({ ray: { count: 1, best: 150 } });
  });
  it('keeps basket/release state local without mutating a server snapshot', () => {
    const s = createLocalFishing(0), shark: Catch = { id: 'shark', size: 200 }; s.basket = [{ id: 'ray', size: 90 }, shark];
    const base = outdoorSnapshot(createOutdoorState(100), null, 100);
    const before = JSON.stringify(base);
    const overlay = withLocalFishing(base, s, 100);
    expect(overlay.self?.basket).toBe(2); expect(JSON.stringify(base)).toBe(before);
    applyLocalFishing(s, { type: 'release', source: 'basket', ...RELEASE_POINT }, 200);
    expect(s.basket).toEqual([shark]); expect(s.released?.id).toBe('ray');
    expect(() => applyLocalFishing(s, { type: 'release', source: 'basket', ...RELEASE_POINT }, 300)).toThrow();
    applyLocalFishing(s, { type: 'release', source: 'provided', ...RELEASE_POINT }, 3000);
    expect(s.basket).toEqual([shark]); expect(s.released?.id).toBe('red-carp');
  });
  it('caps the basket and refuses release away from the dock', () => {
    const s = createLocalFishing(0); s.basket = Array.from({ length: BASKET_SIZE }, () => ({ id: 'perch', size: 10 }));
    applyLocalFishing(s, { type: 'join', station: 'fish' }, 0);
    expect(() => applyLocalFishing(s, { type: 'cast' }, 0)).toThrow('Giỏ đã đầy');
    applyLocalFishing(s, { type: 'leave' }, 0);
    expect(() => applyLocalFishing(s, { type: 'release', source: 'basket', x: 0, z: 0 }, 0)).toThrow();
  });
  it('routes fishing commands locally but leaves group games on the shared path', () => {
    const s = cast();
    for (const cmd of [{ type: 'hold', holding: true }, { type: 'cast' }, { type: 'store-fish' }, { type: 'leave' }] as const) expect(isLocalFishingCommand(s, cmd)).toBe(true);
    expect(isLocalFishingCommand(s, { type: 'join', station: 'tug' })).toBe(false);
  });
});
describe('fish drawing', () => {
  it('builds a closed, finite mesh one unit long for every species', () => {
    for (const { id } of FISH_SPECIES) {
      const geometry = buildFishGeometry(FISH_SHAPES[id]);
      const position = Array.from(geometry.getAttribute('position').array);
      expect(position.every(Number.isFinite), id).toBe(true);
      expect(Array.from(geometry.getAttribute('normal').array).every(Number.isFinite), id).toBe(true);
      const z = position.filter((_, i) => i % 3 === 2);
      expect(Math.min(...z), id).toBeCloseTo(-0.5, 1); expect(Math.max(...z), id).toBeCloseTo(0.5, 1);
      expect(position.length / 3, id).toBeLessThan(2500);
    }
  });
  it('faces the body outwards so its light and shade are right', () => {
    const geometry = buildFishGeometry(FISH_SHAPES.perch), p = geometry.getAttribute('position'), n = geometry.getAttribute('normal');
    let out = 0, all = 0;
    for (let i = 19 * 6; i < 19 * 20; i++) { all++; if (p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) > 0) out++; }
    expect(out / all).toBeGreaterThan(0.95);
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
describe('chase camera', () => {
  /** Walk with a fixed stick, or stand still when null. Turning is instant, as in the worst case. */
  function run(c: ControlState, heading: number, stick: { x: number; y: number } | null, seconds: number) {
    for (let t = 0; t < seconds; t += 1 / 60) {
      if (stick) heading = steerHeading(c, stick);
      followBehind(c, heading, !!stick, 1 / 60);
    }
    return heading;
  }
  const offBack = (c: ControlState, heading: number) => Math.abs(shortestAngle(c.yaw + c.lookYaw, heading + Math.PI));

  it('settles behind a standing character from any side', () => {
    for (let heading = -3; heading <= 3; heading += 0.5) {
      const c = createControlState();
      run(c, heading, null, 3);
      expect(offBack(c, heading)).toBeLessThan(0.01);
    }
  });
  it('holds the free look while dragging, then returns behind without touching zoom', () => {
    const c = createControlState();
    c.orbiting = true; c.lookYaw = 2; c.pitch = 1.1; c.distance = 17;
    run(c, Math.PI, null, 2);
    expect(c.lookYaw).toBe(2); expect(c.pitch).toBe(1.1);
    c.orbiting = false;
    run(c, Math.PI, null, 2);
    expect(offBack(c, Math.PI)).toBeLessThan(0.01);
    expect(c.pitch).toBeCloseTo(DEFAULT_PITCH); expect(c.distance).toBe(17);
  });
  it('keeps walking the same way while looking around', () => {
    const c = createControlState();
    const before = run(c, Math.PI, { x: 0, y: 1 }, 1);
    c.orbiting = true; c.lookYaw = 2.5;
    expect(run(c, before, { x: 0, y: 1 }, 1)).toBeCloseTo(before);
  });
  it('turns round once and walks straight when pulling back', () => {
    const c = createControlState();
    const first = steerHeading(c, { x: 0, y: -1 });
    const last = run(c, first, { x: 0, y: -1 }, 4);
    expect(shortestAngle(first, last)).toBeCloseTo(0);
    expect(Math.abs(shortestAngle(Math.PI, last))).toBeCloseTo(Math.PI);
    expect(offBack(c, last)).toBeLessThan(0.01);
  });
  it('steers steadily sideways and ignores a slightly tilted thumb', () => {
    const c = createControlState();
    run(c, Math.PI, { x: 1, y: 0 }, 1);
    expect(c.yaw).toBeLessThan(-1.2); expect(c.yaw).toBeGreaterThan(-2);
    const straight = createControlState();
    run(straight, Math.PI, { x: 0.1, y: 1 }, 2);
    expect(straight.yaw).toBeCloseTo(0);
  });
  it('spots a canopy between the camera and the character, not one beside or beyond them', () => {
    const camera = { x: 0, y: 3.5, z: 5 }, character = { x: 0, y: 1.4, z: 0 };
    expect(blocksView(camera, character, { x: 0.5, y: 3, z: 3 }, 1.65)).toBe(true);
    expect(blocksView(camera, character, { x: 0, y: 4, z: 6 }, 1.65)).toBe(true); // camera inside it
    expect(blocksView(camera, character, { x: 4, y: 3, z: 3 }, 1.65)).toBe(false);
    expect(blocksView(camera, character, { x: 0, y: 3, z: -5 }, 1.65)).toBe(false);
  });
  it('views kéo co from the road side for both teams', () => {
    for (const slot of [0, 3]) {
      const c = createControlState(), heading = stationPose('tug', slot, 0, null).rotY + gameViewOffset('tug', slot);
      run(c, heading, null, 3);
      expect(Math.cos(c.yaw)).toBeGreaterThan(0.35); // narrow enough for a phone to fit the other team, see game-folk.test.ts
    }
  });
});
