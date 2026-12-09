/**
 * @project AncestorTree
 * @file src/app/api/game/guestbook/guestbook-utils.ts
 * @description Server helpers for the mini-game guestbook API: input sanitising, zod schema,
 *              per-IP in-memory rate limit, service-role client and "table missing" detection.
 * @version 1.0.0
 * @updated 2026-12-03
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

// ─── Sanitising ──────────────────────────────────────────────────────────────

/** C0/C1 control chars except \n, bidi overrides/isolates, zero-width chars, BOM. */
const STRIP_RE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/** Single-line text: NFC, strip control/invisible chars, collapse whitespace, trim. */
export function cleanLine(input: string): string {
  return input.normalize('NFC').replace(STRIP_RE, '').replace(/\s+/g, ' ').trim();
}

/** Multi-line text: like cleanLine but keeps up to two consecutive line breaks. */
export function cleanText(input: string): string {
  return input
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(STRIP_RE, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const NAME_MAX = 40;
export const MESSAGE_MIN = 5;
export const MESSAGE_MAX = 500;

export const guestbookSchema = z.object({
  display_name: z
    .string()
    .max(200)
    .transform(cleanLine)
    .pipe(z.string().min(1, 'Vui lòng nhập tên.').max(NAME_MAX, `Tên tối đa ${NAME_MAX} ký tự.`)),
  message: z
    .string()
    .max(4000)
    .transform(cleanText)
    .pipe(
      z
        .string()
        .min(MESSAGE_MIN, `Lời nhắn cần ít nhất ${MESSAGE_MIN} ký tự.`)
        .max(MESSAGE_MAX, `Lời nhắn tối đa ${MESSAGE_MAX} ký tự.`),
    ),
  /** Honeypot: hidden field, must stay empty. */
  website: z.string().max(200).optional(),
});

// ─── Rate limit (per IP, in-memory, passive cleanup) ─────────────────────────

const WINDOW_MS = 10 * 60 * 1000;
const MAX_POSTS = 3;
const MAX_KEYS = 5000;
const hits = new Map<string, number[]>();

export function clientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return headers.get('x-real-ip')?.trim() || 'unknown';
}

/** Records one hit for `key`; returns seconds to wait when over the limit, else 0. */
export function takeRateLimit(key: string, now = Date.now()): number {
  if (hits.size > MAX_KEYS) {
    for (const [k, list] of hits) {
      if (list.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_POSTS) {
    hits.set(key, recent);
    return Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
  }
  recent.push(now);
  hits.set(key, recent);
  return 0;
}

// ─── Supabase ────────────────────────────────────────────────────────────────

/** Service-role client, or null when the server is not configured (local preview). */
export function serviceClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_INTERNAL_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** PostgREST / Postgres "relation does not exist" (migration not applied yet). */
export function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  const msg = err.message ?? '';
  return /does not exist|could not find the table/i.test(msg);
}
