/**
 * @project AncestorTree
 * @file src/app/api/game/guestbook/route.ts
 * @description Mini-game guestbook (sổ lưu bút) API.
 *              GET  → latest approved entries { entries: [{ display_name, message, created_at }], available }
 *              POST { display_name, message } → new 'pending' entry (moderated by admin/editor).
 *              Uses the service role (RLS on game_guestbook_entries is closed to clients);
 *              zod validation + sanitising, per-IP rate limit (3 / 10 min) with Retry-After,
 *              graceful 503 / empty list while the migration is not applied.
 * @version 1.1.0
 * @updated 2026-12-08
 */

import { NextResponse, type NextRequest } from 'next/server';
import { gameAuthError, getGameViewer } from '@/lib/game-viewer';
import { enforceRateLimit } from '@/lib/server-rate-limit';
import type { GameGuestbookEntry } from '@/types';
import { guestbookSchema, isMissingTable, serviceClient } from './guestbook-utils';

const TABLE = 'game_guestbook_entries';
const LIST_LIMIT = 30;
const MAX_BODY_BYTES = 8 * 1024;

export const dynamic = 'force-dynamic';

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export async function GET() {
  const supabase = serviceClient();
  if (!supabase) return json({ entries: [], available: false });

  const { data, error } = await supabase
    .from(TABLE)
    .select('display_name, message, created_at')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT);

  if (error) {
    if (!isMissingTable(error)) console.error('[game/guestbook] GET error:', error.message);
    return json({ entries: [], available: false });
  }
  const entries: GameGuestbookEntry[] = (data ?? []).map((r) => ({
    display_name: String(r.display_name),
    message: String(r.message),
    created_at: String(r.created_at),
  }));
  return json({ entries, available: true }, 200, {
    'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
  });
}

export async function POST(request: NextRequest) {
  // Writing in the guestbook needs an account; reading approved entries stays public.
  const viewer = await getGameViewer(request);
  if (!viewer) return gameAuthError('login');

  const length = Number(request.headers.get('content-length') ?? '0');
  if (length > MAX_BODY_BYTES) return json({ error: 'Nội dung quá dài.' }, 413);

  let raw: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: 'Nội dung quá dài.' }, 413);
    raw = JSON.parse(text);
  } catch {
    return json({ error: 'Dữ liệu không hợp lệ.' }, 400);
  }

  const parsed = guestbookSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return json({ error: issue?.message ?? 'Dữ liệu không hợp lệ.' }, 400);
  }
  const { display_name, message, website } = parsed.data;

  if (request.headers.get('origin') && request.headers.get('origin') !== request.nextUrl.origin) return json({error:'Nguồn yêu cầu không hợp lệ.'},403);
  const limited = await enforceRateLimit(request, {scope:'guestbook',max:3,seconds:600,userId:viewer.userId});
  if (limited) return limited;

  // Honeypot filled → pretend success, store nothing.
  if (website) return json({ ok: true, status: 'pending' }, 201);

  const supabase = serviceClient();
  if (!supabase) return json({ error: 'Sổ lưu bút chưa sẵn sàng. Vui lòng quay lại sau.' }, 503);

  const { error } = await supabase
    .from(TABLE)
    .insert({ display_name, message, user_id: viewer.userId, status: 'pending' });
  if (error) {
    if (isMissingTable(error)) {
      return json({ error: 'Sổ lưu bút chưa sẵn sàng. Vui lòng quay lại sau.' }, 503);
    }
    console.error('[game/guestbook] POST error:', error.message);
    return json({ error: 'Không lưu được lời nhắn. Vui lòng thử lại.' }, 500);
  }
  return json({ ok: true, status: 'pending' }, 201);
}
