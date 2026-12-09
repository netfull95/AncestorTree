/**
 * @project AncestorTree
 * @file src/app/api/game/gallery/route.ts
 * @description Mini-game souvenir room gallery: GET → { items: [{ url, caption, created_at }] },
 *              up to 24 images from published feed posts (no ids / authors / emails).
 *              Only Supabase Storage public URLs of this project (or same-origin /api/media/) are
 *              returned so the 3D scene can load them as CORS-safe textures. Graceful empty list
 *              when the server is not configured or the table is missing. Verified members only; private cache.
 * @version 1.1.0
 * @updated 2026-12-08
 */

import { NextResponse, type NextRequest } from 'next/server';
import { gameAuthError, getGameViewer } from '@/lib/game-viewer';
import type { GameGalleryItem } from '@/types';
import { cleanLine, isMissingTable, serviceClient } from '../guestbook/guestbook-utils';

const MAX_ITEMS = 24;
const POST_SCAN = 80;
const CAPTION_MAX = 80;
const FALLBACK_CAPTION = 'Ảnh tư liệu dòng họ';

export const dynamic = 'force-dynamic';

function respond(items: GameGalleryItem[], cache: boolean) {
  return NextResponse.json(
    { items },
    {
      headers: {
        'Cache-Control': cache ? 'private, max-age=300' : 'no-store',
      },
    },
  );
}

/** Public-storage prefix of this project, e.g. https://xyz.supabase.co/storage/v1/object/public/ */
function storagePrefix(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return `${new URL(raw).origin}/storage/v1/object/public/`;
  } catch {
    return null;
  }
}

function isAllowedImageUrl(url: string, prefix: string | null): boolean {
  if (url.length > 1000 || /[\s"'<>\\]/.test(url)) return false;
  if (url.startsWith('/api/media/') && !url.includes('..')) return true;
  if (!prefix || !url.startsWith(prefix)) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function caption(content: unknown): string {
  if (typeof content !== 'string') return FALLBACK_CAPTION;
  // drop markdown-ish noise + URLs, keep the first sentence-ish excerpt
  const text = cleanLine(content.replace(/https?:\/\/\S+/g, '').replace(/[#*_`>[\]]/g, ''));
  if (!text) return FALLBACK_CAPTION;
  return text.length > CAPTION_MAX ? `${text.slice(0, CAPTION_MAX - 1).trimEnd()}…` : text;
}

export async function GET(request: NextRequest) {
  // Photos come from members-only posts → verified members only.
  const viewer = await getGameViewer(request);
  if (!viewer) return gameAuthError('login');
  if (!viewer.verified) return gameAuthError('member');

  const supabase = serviceClient();
  if (!supabase) return respond([], false);

  const { data, error } = await supabase
    .from('posts')
    .select('content, images, created_at')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(POST_SCAN);

  if (error) {
    if (!isMissingTable(error)) console.error('[game/gallery] GET error:', error.message);
    return respond([], false);
  }

  const prefix = storagePrefix();
  const items: GameGalleryItem[] = [];
  for (const post of data ?? []) {
    const images: unknown = post.images;
    if (!Array.isArray(images) || images.length === 0) continue;
    const text = caption(post.content);
    for (const img of images) {
      if (typeof img !== 'string' || !isAllowedImageUrl(img, prefix)) continue;
      items.push({ url: img, caption: text, created_at: String(post.created_at) });
      if (items.length >= MAX_ITEMS) break;
    }
    if (items.length >= MAX_ITEMS) break;
  }
  return respond(items, true);
}
