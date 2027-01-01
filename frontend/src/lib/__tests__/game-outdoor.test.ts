/**
 * @project AncestorTree
 * @file src/lib/__tests__/game-outdoor.test.ts
 * @description Shared rules: occupancy, clocks, leases, privacy, fishing and unique catches.
 * @version 1.1.0
 * @updated 2027-01-02
 */
import { describe, it, expect } from 'vitest';
import { createOutdoorSessionId } from '../game-outdoor-session';
import { createOutdoorState, applyOutdoor, advanceOutdoor, outdoorSnapshot, matchScore, duckPosition, RELEASE_POINT, LEASE_MS, SESSION_MS, POND, PLAYGROUND } from '../game-outdoor';
const now = 1_000_000, rng = () => 0.5;
const create = () => createOutdoorState(now, rng);
const join = (s: ReturnType<typeof create>, key: string, station: 'tug' | 'stick' | 'swing' | 'fish', at = now) => applyOutdoor(s, key, key, { type: 'join', station }, at, rng);

describe('outdoor shared rules', () => {
  it('keeps the agreed dimensions', () => {
    expect(POND.maxX - POND.minX).toBeCloseTo(15);
    expect(PLAYGROUND.maxX - PLAYGROUND.minX).toBeCloseTo(20);
    expect(POND.maxZ - POND.minZ).toBeCloseTo(33.1);
  });
  it('balances real people and rejects a seventh player', () => {
    const s = create(); for (let i = 0; i < 6; i++) join(s, `p${i}`, 'tug');
    expect(Object.values(s.players).map(p => p.slot)).toEqual([0, 3, 1, 4, 2, 5]);
    expect(() => join(s, 'overflow', 'tug')).toThrow('Đã đủ người');
  });
  it('late joins do not restart the shared round', () => {
    const s = create(), end = s.rounds.tug.end; join(s, 'late', 'tug', now + 9000);
    expect(s.rounds.tug.end).toBe(end); expect(s.rounds.tug.number).toBe(1);
  });
  it('ends a swing turn at 60 seconds and requires explicit replay', () => {
    const s = create(); join(s, 'a', 'swing');
    for (let t = 10000; t <= 50000; t += 10000) applyOutdoor(s, 'a', 'a', { type: 'heartbeat', holding: true }, now + t, rng);
    advanceOutdoor(s, now + 60_000, rng); expect(s.players.a.station).toBeNull();
    advanceOutdoor(s, now + 61_000, rng); expect(s.players.a.station).toBeNull();
    join(s, 'a', 'swing', now + 61_000); expect(s.players.a.station).toBe('swing');
  });
  it('gives a late swing participant a full 60-second turn without restarting the shared motion', () => {
    const s = create(); join(s, 'late', 'swing', now + 50_000);
    for (let t = 60_000; t <= 100_000; t += 10_000) applyOutdoor(s, 'late', 'late', { type: 'heartbeat', holding: true }, now + t, rng);
    expect(s.players.late.station).toBe('swing');
    advanceOutdoor(s, now + 110_000, rng); expect(s.players.late.station).toBeNull();
  });
  it('decays swing momentum smoothly when both humans release', () => {
    const s = create(); join(s, 'a', 'swing'); join(s, 'b', 'swing');
    expect(s.swing.drive).toBe(0); expect(s.swing.energy).toBe(1);
    advanceOutdoor(s, now + 1000, rng);
    expect(s.swing.energy).toBeGreaterThan(0); expect(s.swing.energy).toBeLessThan(1);
  });
  it('release stops the gesture without leaving or stopping the round', () => {
    const s = create(); join(s, 'a', 'tug');
    applyOutdoor(s, 'a', 'a', { type: 'hold', holding: true }, now + 100, rng);
    applyOutdoor(s, 'a', 'a', { type: 'hold', holding: false }, now + 200, rng);
    expect(s.players.a.holding).toBe(false); expect(s.players.a.station).toBe('tug');
    expect(s.rounds.tug.end).toBe(now + 30_000);
  });
  it('chooses one shared random result independent of button presses', () => {
    const s = create(); join(s, 'a', 'stick'); join(s, 'b', 'stick');
    applyOutdoor(s, 'a', 'a', { type: 'hold', holding: true }, now + 100, rng);
    advanceOutdoor(s, now + 30_000, () => 0.1);
    expect(outdoorSnapshot(s, 'a', now).rounds.stick.previous).toEqual(outdoorSnapshot(s, 'b', now).rounds.stick.previous);
    expect(s.rounds.stick.previous?.winner).toBe(0);
    expect(s.rounds.stick.end - s.rounds.stick.start).toBeGreaterThanOrEqual(20_000);
    expect(s.rounds.stick.end - s.rounds.stick.start).toBeLessThanOrEqual(40_000);
  });
  describe('kéo co, best of three', () => {
    /** Ends one round after another, with everyone still connected. */
    const play = (s: ReturnType<typeof create>, ...winners: number[]) => winners.map(winner => {
      const end = s.rounds.tug.end;
      for (const p of Object.values(s.players)) p.seen = end;
      advanceOutdoor(s, end, () => winner * 0.9);
      return { score: s.rounds.tug.previous?.score, next: matchScore(s.rounds.tug), seated: s.players.a?.station === 'tug' };
    });
    it('keeps both teams in place until one side has two rounds', () => {
      const s = create(); join(s, 'a', 'tug');
      expect(play(s, 0, 1, 1)).toEqual([
        { score: [1, 0], next: [1, 0], seated: true },
        { score: [1, 1], next: [1, 1], seated: true },
        { score: [1, 2], next: [0, 0], seated: false },
      ]);
    });
    it('ends after two rounds when the same side takes both, and starts the next match from nil', () => {
      const s = create(); join(s, 'a', 'tug');
      expect(play(s, 0, 0).map(r => r.seated)).toEqual([true, false]);
      expect(play(s, 1)[0].score).toEqual([0, 1]);
    });
    it('reads a result saved before there were matches as a finished one', () => {
      const s = create(); s.rounds.tug.previous = { winner: 1, at: now - 1 }; join(s, 'a', 'tug');
      expect(matchScore(s.rounds.tug)).toEqual([0, 0]);
      expect(play(s, 1)[0]).toEqual({ score: [0, 1], next: [0, 1], seated: true });
    });
    it('đẩy gậy stays a single round', () => {
      const s = create(); join(s, 'a', 'stick'); s.players.a.seen = s.rounds.stick.end;
      advanceOutdoor(s, s.rounds.stick.end, rng);
      expect(s.players.a.station).toBeNull(); expect(s.rounds.stick.previous?.score).toBeUndefined();
    });
  });
  it('reclaims disconnected seats and eventually the temporary basket', () => {
    const s = create(); join(s, 'a', 'fish'); s.players.a.basket = 3;
    advanceOutdoor(s, now + LEASE_MS + 1, rng);
    expect(s.players.a.station).toBeNull(); expect(s.players.a.basket).toBe(3);
    advanceOutdoor(s, now + SESSION_MS + 1, rng); expect(s.players.a).toBeUndefined();
  });
  it('hides internal identity keys and other players baskets', () => {
    const s = create(); join(s, 'secret-account:secret-session', 'tug'); s.players['secret-account:secret-session'].name = 'Mai';
    const view = outdoorSnapshot(s, null, now);
    expect(JSON.stringify(view)).not.toContain('secret'); expect(view.self).toBeNull();
    expect(view.seats.tug[0]).toEqual({ name: 'Mai', slot: 0, self: false, holding: false });
  });
  it('requires reeling after a bite and deposits exactly one fish per cast', () => {
    const s = create(); join(s, 'a', 'fish'); applyOutdoor(s, 'a', 'a', { type: 'cast' }, now, rng);
    for (let t = 1000; t <= 8000; t += 1000) applyOutdoor(s, 'a', 'a', { type: 'heartbeat', holding: false }, now + t, rng);
    expect(s.players.a.basket).toBe(0);
    for (let t = 9000; t <= 16_000; t += 1000) applyOutdoor(s, 'a', 'a', { type: 'heartbeat', holding: true }, now + t, rng);
    expect(s.players.a.basket).toBe(1); expect(s.players.a.biteAt).toBe(0);
  });
  it('pauses reeling while the button is released', () => {
    const s = create(); join(s, 'a', 'fish'); applyOutdoor(s, 'a', 'a', { type: 'cast' }, now, rng);
    applyOutdoor(s, 'a', 'a', { type: 'hold', holding: true }, now + 8000, rng);
    applyOutdoor(s, 'a', 'a', { type: 'hold', holding: false }, now + 9000, rng);
    const progress = s.players.a.progress;
    applyOutdoor(s, 'a', 'a', { type: 'heartbeat', holding: false }, now + 10000, rng);
    expect(s.players.a.progress).toBe(progress);
  });
  it('does not let two people catch the same duck at once', () => {
    const s = create(), position = duckPosition(0, now);
    applyOutdoor(s, 'a', 'a', { type: 'catch', duck: 0, ...position }, now, rng);
    expect(() => applyOutdoor(s, 'b', 'b', { type: 'catch', duck: 0, ...position }, now, rng)).toThrow('Vịt đang');
    const next = now + 5000;
    applyOutdoor(s, 'b', 'b', { type: 'catch', duck: 0, ...duckPosition(0, next) }, next, rng);
    expect(s.players.b.duckUntil).toBeGreaterThan(next);
  });
  it('rejects catching from shore', () => {
    expect(() => applyOutdoor(create(), 'a', 'a', { type: 'catch', duck: 0, x: 0, z: 0 }, now, rng)).toThrow('bơi');
  });
  it('supports provided fish but validates inventory and location', () => {
    const s = create();
    applyOutdoor(s, 'a', 'a', { type: 'release', source: 'provided', ...RELEASE_POINT }, now, rng);
    expect(s.players.a.basket).toBe(0);
    expect(() => applyOutdoor(s, 'a', 'a', { type: 'release', source: 'basket', ...RELEASE_POINT }, now + 3000, rng)).toThrow('Giỏ');
    s.players.a.basket = 1;
    applyOutdoor(s, 'a', 'a', { type: 'release', source: 'basket', ...RELEASE_POINT }, now + 3000, rng);
    expect(s.players.a.basket).toBe(0);
    expect(() => applyOutdoor(s, 'a', 'a', { type: 'release', source: 'provided', x: 0, z: 0 }, now + 6000, rng)).toThrow('sàn');
  });
  it('requires leaving before joining another activity', () => {
    const s = create(); join(s, 'a', 'tug'); expect(() => join(s, 'a', 'stick')).toThrow('dừng');
    applyOutdoor(s, 'a', 'a', { type: 'leave' }, now, rng); join(s, 'a', 'stick');
    expect(s.players.a.station).toBe('stick');
  });
});


describe('session IDs on HTTP Tailscale previews', () => {
  it('uses native randomUUID when available', () => {
    const uuid = '00000000-0000-4000-8000-000000000001';
    expect(createOutdoorSessionId({ randomUUID: () => uuid, getRandomValues: () => { throw new Error('Must use native UUID'); } })).toBe(uuid);
  });
  it('creates an RFC 4122 v4 UUID without randomUUID, using cryptographic random bytes', () => {
    const id = createOutdoorSessionId({ getRandomValues: bytes => {
      for (let i = 0; i < bytes.length; i++) bytes[i] = i;
      return bytes;
    } });
    expect(id).toBe('00010203-0405-4607-8809-0a0b0c0d0e0f');
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
