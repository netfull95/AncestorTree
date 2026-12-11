/**
 * @project AncestorTree
 * @file src/app/api/game/feedback/route.ts
 * @description POST /api/game/feedback — "Góp ý với cụ từ" from the temple mini-game.
 *              Validates (zod), trims + length-limits, rate-limits per account in Postgres and inserts
 *              into game_feedback with the service role. Never echoes contact data back;
 *              503 when the table / config is not available yet.
 * @version 1.1.0
 * @updated 2026-12-08
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServiceRoleClient } from '@/lib/supabase';
import { gameAuthError, getGameViewer } from '@/lib/game-viewer';
import { enforceRateLimit } from '@/lib/server-rate-limit';

// TODO(game): '/api/game' is public only for local preview (proxy.ts). Require the
// Google login (MINI-GAME-SPEC AD-02) before deploy; user_id is linked when a session exists.

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 8_192;

/** Remove control characters (keep line breaks) and trim. */
const cleanText = (v: string) =>
  v
    .replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();

const FeedbackSchema = z.object({
  display_name: z
    .string()
    .max(200)
    .transform(cleanText)
    .pipe(z.string().max(60, 'Tên tối đa 60 ký tự'))
    .optional(),
  message: z
    .string()
    .max(4_000)
    .transform(cleanText)
    .pipe(z.string().min(10, 'Lời góp ý cần ít nhất 10 ký tự').max(1000, 'Lời góp ý tối đa 1000 ký tự')),
  contact: z
    .string()
    .max(400)
    .transform(cleanText)
    .pipe(z.string().max(120, 'Thông tin liên hệ tối đa 120 ký tự'))
    .optional(),
  /** Honeypot: real users never fill this hidden field. */
  website: z.string().max(200).optional(),
});

const json = (body: Record<string, unknown>, status: number, headers?: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

const UNAVAILABLE = { error: 'Hộp góp ý chưa sẵn sàng, cháu thử lại sau nhé.' };

export async function POST(req: NextRequest) {
  // Feedback needs an account (any signed-in, non-suspended user).
  const viewer = await getGameViewer(req);
  if (!viewer) return gameAuthError('login');

  if (req.headers.get('origin') && req.headers.get('origin') !== req.nextUrl.origin) return json({error:'Nguồn yêu cầu không hợp lệ.'},403);
  const limited = await enforceRateLimit(req, {scope:'feedback',max:3,seconds:600,userId:viewer.userId});
  if (limited) return limited;

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) return json({ error: 'Nội dung quá dài.' }, 413);

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: 'Nội dung quá dài.' }, 413);
    raw = JSON.parse(text);
  } catch {
    return json({ error: 'Dữ liệu không hợp lệ.' }, 400);
  }

  const parsed = FeedbackSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const field = typeof first?.path[0] === 'string' ? first.path[0] : undefined;
    return json({ error: first?.message ?? 'Dữ liệu không hợp lệ.', field }, 400);
  }
  const input = parsed.data;

  // Honeypot filled → pretend success, store nothing.
  if (input.website && input.website.trim() !== '') return json({ ok: true }, 201);

  let supabase: ReturnType<typeof createServiceRoleClient>;
  try {
    supabase = createServiceRoleClient();
  } catch {
    console.warn('[api/game/feedback] service role client unavailable');
    return json(UNAVAILABLE, 503);
  }

  const { error } = await supabase.from('game_feedback').insert({
    user_id: viewer.userId,
    display_name: input.display_name || 'Khách thăm',
    message: input.message,
    contact: input.contact ? input.contact : null,
    status: 'new',
  });

  if (error) {
    // 42P01 (undefined_table) / PGRST205 (not in schema cache): migration not applied yet
    // no code: Supabase unreachable (network) — also treat as temporarily unavailable
    const missing = !error.code || error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST204';
    console.warn('[api/game/feedback] insert failed:', error.code, missing ? '(table missing)' : error.message);
    return json(missing ? UNAVAILABLE : { error: 'Chưa gửi được góp ý, cháu thử lại sau nhé.' }, missing ? 503 : 500);
  }

  // Never echo the submitted data (contact is PII).
  return json({ ok: true }, 201);
}
