/**
 * @project AncestorTree
 * @file src/app/api/game/outdoor/route.ts
 * @description Authenticated outdoor commands and public allowlisted snapshots backed by atomic Postgres state.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit } from '@/lib/server-rate-limit';
import { createServiceRoleClient } from '@/lib/supabase';
import { getGameViewer, gameAuthError } from '@/lib/game-viewer';
import { advanceOutdoor, applyOutdoor, createOutdoorState, outdoorSnapshot, OutdoorError, type OutdoorState } from '@/lib/game-outdoor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const position = { x: z.number().finite().min(-50).max(50), z: z.number().finite().min(-30).max(30) };
const commandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('heartbeat'), holding: z.boolean() }),
  z.object({ type: z.literal('hold'), holding: z.boolean() }),
  z.object({ type: z.literal('join'), station: z.enum(['tug', 'stick', 'swing', 'fish']) }),
  z.object({ type: z.literal('leave') }), z.object({ type: z.literal('cast') }),
  z.object({ type: z.literal('catch'), duck: z.number().int().min(0).max(4), ...position }),
  z.object({ type: z.literal('release'), source: z.enum(['basket', 'provided']), ...position }),
]);
const bodySchema = z.object({ session: z.string().uuid(), name: z.string().trim().min(1).max(24), command: commandSchema });
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function handle(request: NextRequest, mutation: boolean) {
  if (process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true') return reply({ error: 'Khu vui chơi chỉ có trên web.' }, 404);
  const ipLimit = await enforceRateLimit(request, {scope:mutation ? 'outdoor-write-ip' : 'outdoor-read-ip',max:600,seconds:60});
  if (ipLimit) return ipLimit;
  let body: z.infer<typeof bodySchema> | null = null;
  if (mutation) {
    const origin = request.headers.get('origin');
    if (origin && origin !== request.nextUrl.origin) return reply({ error: 'Nguồn yêu cầu không hợp lệ.' }, 403);
    if (Number(request.headers.get('content-length') ?? 0) > 4096) return reply({ error: 'Yêu cầu quá lớn.' }, 413);
    try {
      const raw = await request.text();
      if (raw.length > 4096) return reply({ error: 'Yêu cầu quá lớn.' }, 413);
      body = bodySchema.parse(JSON.parse(raw));
    } catch { return reply({ error: 'Dữ liệu không hợp lệ.' }, 400); }
  }
  const session = body?.session ?? request.nextUrl.searchParams.get('session');
  const validSession = z.string().uuid().safeParse(session);
  const viewer = validSession.success ? await getGameViewer(request) : null;
  if (mutation && !viewer) return gameAuthError('login');
  if (viewer) {
    const userLimit = await enforceRateLimit(request, {scope:mutation ? 'outdoor-write-user' : 'outdoor-read-user',max:180,seconds:60,userId:viewer.userId});
    if (userLimit) return userLimit;
  }
  const key = viewer && validSession.success ? `${viewer.userId}:${validSession.data}` : null;
  try {
    const db = createServiceRoleClient();
    for (let attempt = 0; attempt < 8; attempt++) {
      const { data, error } = await db.rpc('game_outdoor_read');
      if (error || !data) return reply({ error: 'Khu vui chơi chung chưa sẵn sàng. Bạn có thể chọn chơi thử với NPC.', available: false }, 503);
      const now = Number(data.now);
      const state: OutdoorState = data.state ?? createOutdoorState(now);
      if (state.schema !== 1 || !Number.isFinite(now)) return reply({ error: 'Phiên bản khu vui chơi chưa tương thích.' }, 503);
      if (!body && data.state && now - state.tickAt < 750) return reply({ available: true, authenticated: !!viewer, snapshot: outdoorSnapshot(state, key, now) });
      if (body && key) applyOutdoor(state, key, body.name.replace(/[\u0000-\u001f\u007f]/g, ''), body.command, now);
      else advanceOutdoor(state, now);
      const { data: committed, error: writeError } = await db.rpc('game_outdoor_commit', { expected_version: data.version, next_state: state });
      if (writeError) return reply({ error: 'Không lưu được ván chơi. Vui lòng thử lại.' }, 503);
      if (committed) return reply({ available: true, authenticated: !!viewer, snapshot: outdoorSnapshot(state, key, now) });
    }
    return reply({ error: 'Có người vừa tham gia, vui lòng thử lại.' }, 409);
  } catch (error) {
    if (error instanceof OutdoorError) return reply({ error: error.message }, error.status);
    return reply({ error: 'Khu vui chơi chung chưa sẵn sàng.', available: false }, 503);
  }
}
export const GET = (request: NextRequest) => handle(request, false);
export const POST = (request: NextRequest) => handle(request, true);
