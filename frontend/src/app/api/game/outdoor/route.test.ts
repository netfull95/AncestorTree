/**
 * @project AncestorTree
 * @file src/app/api/game/outdoor/route.test.ts
 * @description Actual route tests with isolated Auth and CAS storage adapters (no live services).
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import type { OutdoorState } from '@/lib/game-outdoor';
vi.mock('@/lib/server-rate-limit', () => ({ enforceRateLimit: vi.fn(async () => null) }));
const fixture = vi.hoisted(() => ({ version: 0, state: null as OutdoorState | null, now: 1_000_000, unavailable: false }));
vi.mock('@/lib/game-viewer', () => ({
  getGameViewer: vi.fn(async (r: NextRequest) => r.headers.get('x-test-user') ? { userId: r.headers.get('x-test-user'), verified: false } : null),
  gameAuthError: () => NextResponse.json({ error: 'Đăng nhập' }, { status: 401 }),
}));
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => ({ rpc: async (name: string, args?: { expected_version: number; next_state: OutdoorState }) => {
  if (fixture.unavailable) return { data: null, error: { code: 'PGRST202' } };
  if (name === 'game_outdoor_read') return { data: structuredClone({ version: fixture.version, state: fixture.state, now: fixture.now }), error: null };
  if (args?.expected_version !== fixture.version) return { data: false, error: null };
  fixture.state = structuredClone(args.next_state); fixture.version++;
  return { data: true, error: null };
} }) }));
import { GET, POST } from './route';
const session = 'e101a610-0111-4111-8111-011111111111';
const post = (user: string | null, command: object, origin = 'http://localhost') => POST(new NextRequest('http://localhost/api/game/outdoor', {
  method: 'POST', headers: { origin, 'Content-Type': 'application/json', ...(user ? { 'x-test-user': user } : {}) },
  body: JSON.stringify({ session, name: 'Người chơi', command }),
}));
beforeEach(() => { fixture.version = 0; fixture.state = null; fixture.now = 1_000_000; fixture.unavailable = false; });
describe('outdoor API', () => {
  it('allows spectator reads without exposing identity keys', async () => {
    await post('account-a', { type: 'join', station: 'tug' });
    const res = await GET(new NextRequest('http://localhost/api/game/outdoor'));
    expect(res.status).toBe(200); const data = await res.json();
    expect(data.authenticated).toBe(false); expect(data.snapshot.self).toBeNull();
    expect(JSON.stringify(data)).not.toContain('account-a'); expect(JSON.stringify(data)).not.toContain(session);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  it('requires authentication for mutations', async () => {
    expect((await post(null, { type: 'join', station: 'tug' })).status).toBe(401);
    expect(fixture.state).toBeNull();
  });
  it('retries concurrent joins and balances two real users without duplicate slots', async () => {
    const responses = await Promise.all(['account-a', 'account-b'].map(u => post(u, { type: 'join', station: 'tug' })));
    expect(responses.map(r => r.status)).toEqual([200, 200]);
    const players = Object.values(fixture.state!.players);
    expect(players).toHaveLength(2); expect(players.map(p => p.slot).sort()).toEqual([0, 3]);
  });
  it('uses server identity, so identical tab session IDs from two users remain separate', async () => {
    await post('a', { type: 'join', station: 'stick' }); await post('b', { type: 'join', station: 'stick' });
    await post('a', { type: 'leave' });
    expect(Object.values(fixture.state!.players).filter(p => p.station === 'stick')).toHaveLength(1);
  });
  it('rejects invalid input before a state mutation', async () => {
    expect((await post('a', { type: 'join', station: 'unknown' })).status).toBe(400);
    expect(fixture.state).toBeNull();
  });
  it('rejects cross-origin mutation requests', async () => {
    expect((await post('a', { type: 'leave' }, 'https://unrelated.example')).status).toBe(403);
    expect(fixture.state).toBeNull();
  });
  it('returns a clear unavailable state before migrations are applied', async () => {
    fixture.unavailable = true;
    const res = await GET(new NextRequest('http://localhost/api/game/outdoor'));
    expect(res.status).toBe(503); expect((await res.json()).available).toBe(false);
  });
});
