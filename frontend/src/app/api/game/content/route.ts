/**
 * @project AncestorTree
 * @file src/app/api/game/content/route.ts
 * @description GET /api/game/content — allowlisted public content for the temple mini-game
 *              (notice board posts + honor board achievements). Service role on the server,
 *              only allowlisted fields leave this route (MINI-GAME-SPEC AD-03). Never 500s:
 *              missing tables / config → empty lists with `available: false`.
 * @version 1.1.0
 * @updated 2026-12-08
 */

import { NextResponse, type NextRequest } from 'next/server';
import { gameAuthError, getGameViewer } from '@/lib/game-viewer';
import { createServiceRoleClient } from '@/lib/supabase';
import type {
  AchievementCategory,
  GameContentAchievement,
  GameContentPost,
  GameContentResponse,
  PostType,
} from '@/types';

// TODO(game): '/api/game' is public only for local preview (proxy.ts). Gate behind the
// Google-login check (MINI-GAME-SPEC AD-02) before deploy — posts are member content.

export const dynamic = 'force-dynamic';

const POST_LIMIT = 20;
const ACHIEVEMENT_LIMIT = 100;
const EXCERPT_MAX = 300;
const MAX_IMAGES = 5;
const AUTHOR_FALLBACK = 'Thành viên dòng họ';
const PERSON_FALLBACK = 'Con cháu trong họ';
/** Post statuses that count as public: current schema ('published') + AD-04 ('approved'). */
const VISIBLE_POST_STATUSES = ['published', 'approved'];
const POST_TYPES: readonly PostType[] = ['general', 'photo', 'milestone', 'memory', 'announcement'];
const ACHIEVEMENT_CATEGORIES: readonly AchievementCategory[] = ['hoc_tap', 'su_nghiep', 'cong_hien', 'other'];

// Per-user (members only) → never cache in shared caches.
const CACHE_HEADERS = { 'Cache-Control': 'private, max-age=60' };

interface PostRow {
  id: string;
  author_id: string | null;
  content: string | null;
  images: unknown;
  post_type: string | null;
  created_at: string;
}

interface AchievementRow {
  id: string;
  person_id: string | null;
  title: string | null;
  category: string | null;
  year: number | null;
  awarded_by: string | null;
  is_featured: boolean | null;
}

type ServiceClient = ReturnType<typeof createServiceRoleClient>;

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /\+?\d[\d\s.()-]{7,}\d/g;
/** Phone numbers have ≥ 9 digits; shorter runs (years, "2020 - 2025") are kept. */
const MIN_PHONE_DIGITS = 9;

/** Strip contact-looking data (emails, phone numbers) from free text. */
function maskContacts(text: string): string {
  return text
    .replace(EMAIL_RE, '[đã ẩn]')
    .replace(PHONE_RE, (m) => (m.replace(/\D/g, '').length >= MIN_PHONE_DIGITS ? '[đã ẩn]' : m));
}

function toExcerpt(content: string | null): string {
  const clean = maskContacts((content ?? '').replace(/\s+\n/g, '\n').trim());
  if (clean.length <= EXCERPT_MAX) return clean;
  return `${clean.slice(0, EXCERPT_MAX - 1).trimEnd()}…`;
}

/** Same rule as supabase-data-feed.ts isValidImageUrl: Supabase storage or desktop media only. */
function safeImages(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images
    .filter((u): u is string => typeof u === 'string' && u.length <= 1000)
    .filter((u) => (/^https:\/\//.test(u) && u.includes('/storage/v1/object/')) || u.startsWith('/api/media/'))
    .slice(0, MAX_IMAGES);
}

/** profiles.full_name defaults to the e-mail address (handle_new_user) — never expose that. */
function safeDisplayName(name: string | null | undefined, fallback: string): string {
  const n = (name ?? '').trim();
  if (!n || n.includes('@') || /\d{6,}/.test(n)) return fallback;
  return n.slice(0, 60);
}

async function loadPosts(supabase: ServiceClient): Promise<GameContentPost[] | null> {
  const { data, error } = await supabase
    .from('posts')
    .select('id, author_id, content, images, post_type, created_at')
    .in('status', VISIBLE_POST_STATUSES)
    .order('created_at', { ascending: false })
    .limit(POST_LIMIT);
  if (error) {
    console.warn('[api/game/content] posts unavailable:', error.code, error.message);
    return null;
  }
  const rows = (data ?? []) as PostRow[];

  const authorIds = [...new Set(rows.map((r) => r.author_id).filter((id): id is string => !!id))];
  const names = new Map<string, string>();
  if (authorIds.length > 0) {
    const { data: profiles, error: pErr } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .in('user_id', authorIds);
    if (pErr) console.warn('[api/game/content] profiles unavailable:', pErr.code, pErr.message);
    for (const p of (profiles ?? []) as { user_id: string; full_name: string | null }[]) {
      names.set(p.user_id, safeDisplayName(p.full_name, AUTHOR_FALLBACK));
    }
  }

  return rows.map((r) => ({
    id: r.id,
    excerpt: toExcerpt(r.content),
    images: safeImages(r.images),
    post_type: POST_TYPES.includes(r.post_type as PostType) ? (r.post_type as PostType) : 'general',
    author_name: (r.author_id && names.get(r.author_id)) || AUTHOR_FALLBACK,
    created_at: r.created_at,
  }));
}

async function loadAchievements(supabase: ServiceClient): Promise<GameContentAchievement[] | null> {
  const { data, error } = await supabase
    .from('achievements')
    .select('id, person_id, title, category, year, awarded_by, is_featured')
    .order('year', { ascending: false, nullsFirst: false })
    .limit(ACHIEVEMENT_LIMIT);
  if (error) {
    console.warn('[api/game/content] achievements unavailable:', error.code, error.message);
    return null;
  }
  const rows = (data ?? []) as AchievementRow[];

  const personIds = [...new Set(rows.map((r) => r.person_id).filter((id): id is string => !!id))];
  const names = new Map<string, string>();
  if (personIds.length > 0) {
    const { data: people, error: pErr } = await supabase
      .from('people')
      .select('id, display_name, privacy_level')
      .in('id', personIds);
    if (pErr) console.warn('[api/game/content] people unavailable:', pErr.code, pErr.message);
    for (const p of (people ?? []) as { id: string; display_name: string | null; privacy_level: number | null }[]) {
      // privacy_level 2 = private → do not reveal the name on a public board
      if ((p.privacy_level ?? 1) >= 2) continue;
      names.set(p.id, safeDisplayName(p.display_name, PERSON_FALLBACK));
    }
  }

  return rows
    .filter((r) => (r.title ?? '').trim().length > 0)
    .map((r) => ({
      id: r.id,
      person_name: (r.person_id && names.get(r.person_id)) || PERSON_FALLBACK,
      title: (r.title ?? '').trim().slice(0, 200),
      category: ACHIEVEMENT_CATEGORIES.includes(r.category as AchievementCategory)
        ? (r.category as AchievementCategory)
        : 'other',
      year: typeof r.year === 'number' ? r.year : null,
      awarded_by: r.awarded_by ? maskContacts(r.awarded_by.trim()).slice(0, 120) : null,
      is_featured: r.is_featured === true,
    }));
}

export async function GET(request: NextRequest) {
  // Clan posts + achievements are member content (same rule as RLS G-01).
  const viewer = await getGameViewer(request);
  if (!viewer) return gameAuthError('login');
  if (!viewer.verified) return gameAuthError('member');

  const empty: GameContentResponse = { posts: [], achievements: [], available: false };

  let supabase: ServiceClient;
  try {
    supabase = createServiceRoleClient();
  } catch {
    console.warn('[api/game/content] service role client unavailable');
    return NextResponse.json(empty, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const [posts, achievements] = await Promise.all([loadPosts(supabase), loadAchievements(supabase)]);
    const body: GameContentResponse = {
      posts: posts ?? [],
      achievements: achievements ?? [],
      available: posts !== null || achievements !== null,
    };
    return NextResponse.json(body, { headers: body.available ? CACHE_HEADERS : { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    console.error('[api/game/content] error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(empty, { headers: { 'Cache-Control': 'no-store' } });
  }
}
