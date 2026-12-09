/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/souvenir/souvenir-api.ts
 * @description Client helpers for the souvenir room: gallery (cached per page load, shared by the
 *              3D exhibition and the panel), guestbook list + submit, and an image-URL guard
 *              (same-origin or this project's Supabase Storage only).
 * @version 1.0.0
 * @updated 2026-12-03
 */

import type { GameGalleryItem, GameGuestbookEntry } from '@/types';

let galleryPromise: Promise<GameGalleryItem[]> | null = null;

/** Origin allowed for remote textures (Supabase project), or null. */
function storageOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/** True for same-origin paths and this project's Supabase public storage URLs. */
export function isSafeImageUrl(url: string): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  const origin = storageOrigin();
  if (!origin) return false;
  try {
    const u = new URL(url);
    return u.origin === origin && u.pathname.startsWith('/storage/v1/object/public/');
  } catch {
    return false;
  }
}

/** Gallery items (fetched once per page load; failures resolve to an empty list). */
export function loadGallery(): Promise<GameGalleryItem[]> {
  if (!galleryPromise) {
    galleryPromise = fetch('/api/game/gallery')
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: GameGalleryItem[] }>) : { items: [] }))
      .then((d) => (Array.isArray(d.items) ? d.items.filter((it) => isSafeImageUrl(it.url)) : []))
      .catch(() => {
        galleryPromise = null; // allow a retry next time
        return [];
      });
  }
  return galleryPromise;
}

export interface GuestbookList {
  entries: GameGuestbookEntry[];
  available: boolean;
}

export async function loadGuestbook(): Promise<GuestbookList> {
  try {
    const r = await fetch('/api/game/guestbook', { cache: 'no-store' });
    if (!r.ok) return { entries: [], available: false };
    const d = (await r.json()) as Partial<GuestbookList>;
    return { entries: Array.isArray(d.entries) ? d.entries : [], available: d.available !== false };
  } catch {
    return { entries: [], available: false };
  }
}

export type SubmitResult = { ok: true } | { ok: false; error: string };

export async function submitGuestbook(displayName: string, message: string, website = ''): Promise<SubmitResult> {
  try {
    const r = await fetch('/api/game/guestbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: displayName, message, website }),
    });
    if (r.ok) return { ok: true };
    const d = (await r.json().catch(() => ({}))) as { error?: string };
    if (r.status === 429) {
      const wait = Number(r.headers.get('Retry-After') ?? '0');
      const mins = Math.max(1, Math.ceil(wait / 60));
      return { ok: false, error: `Bạn đã gửi nhiều lời nhắn. Vui lòng thử lại sau khoảng ${mins} phút.` };
    }
    return { ok: false, error: d.error ?? 'Không gửi được lời nhắn. Vui lòng thử lại.' };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ. Vui lòng thử lại.' };
  }
}
