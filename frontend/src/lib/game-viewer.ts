/**
 * @project AncestorTree
 * @file src/lib/game-viewer.ts
 * @description Server-side helper for /api/game/* routes: who is calling (from the Supabase
 *              auth cookie) and whether they are a verified clan member. The game itself is
 *              open to guests; only important features (posting, clan content) need an account.
 * @version 1.0.0
 * @updated 2026-12-09
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createServiceRoleClient } from '@/lib/supabase';

export interface GameViewer {
  userId: string;
  /** Verified member (or admin/editor) — may read clan content */
  verified: boolean;
}

const AUTH_TIMEOUT_MS = 3000;

/** Signed-in, non-suspended user behind the request, or null for guests (best effort, 3 s timeout). */
export async function getGameViewer(request: NextRequest): Promise<GameViewer | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon || process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true') return null;
  try {
    const client = createServerClient(url, anon, {
      cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
    });
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), AUTH_TIMEOUT_MS));
    const result = await Promise.race([client.auth.getUser(), timeout]);
    const userId = result?.data.user?.id;
    if (!userId) return null;

    const { data: profile, error: profileError } = await createServiceRoleClient()
      .from('profiles')
      .select('role, is_verified, is_suspended')
      .eq('user_id', userId)
      .maybeSingle();
    if (profileError || !profile || profile.is_suspended === true) return null;
    const verified = profile?.is_verified === true || profile?.role === 'admin' || profile?.role === 'editor';
    return { userId, verified };
  } catch {
    return null;
  }
}

/** 401 / 403 JSON responses used by the game API when an account is required. */
export function gameAuthError(kind: 'login' | 'member'): NextResponse {
  return kind === 'login'
    ? NextResponse.json({ error: 'Bạn cần đăng nhập để dùng tính năng này.', reason: 'login' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
    : NextResponse.json(
        { error: 'Tài khoản của bạn đang chờ ban quản lý dòng họ xác nhận.', reason: 'member' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } },
      );
}
