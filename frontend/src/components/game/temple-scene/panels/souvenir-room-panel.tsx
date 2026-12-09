/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/souvenir-room-panel.tsx
 * @description Souvenir room panel: tab "Ảnh lưu niệm" (gallery grid + lightbox) and tab
 *              "Sổ lưu bút" (latest approved entries + moderated signing form).
 * @version 1.1.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, ImageIcon, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { GameGalleryItem, GameGuestbookEntry } from '@/types';
import type { InteractionPanelProps } from '../interaction-panels';
import { loadGallery, loadGuestbook, submitGuestbook } from '../souvenir/souvenir-api';
import { LoginGate, useGameAccess } from './login-gate';

export type SouvenirTab = 'gallery' | 'guestbook';

const NAME_MAX = 40;
const MESSAGE_MIN = 5;
const MESSAGE_MAX = 500;
const PLACEHOLDER_TILES = 6;

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ─── Gallery tab ─────────────────────────────────────────────────────────────
function GalleryTab({ items, loading, onOpen }: { items: GameGalleryItem[] | null; loading: boolean; onOpen: (i: number) => void }) {
  if (loading || !items) {
    return (
      <p className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Đang tải ảnh…
      </p>
    );
  }
  if (items.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Chưa có ảnh lưu niệm. Ảnh trong các bài viết ở Góc giao lưu sẽ được trưng bày tại đây.
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-hidden="true">
          {Array.from({ length: PLACEHOLDER_TILES }, (_, i) => (
            <li
              key={i}
              className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-md border border-amber-200 bg-amber-50 text-xs text-amber-900/70"
            >
              <ImageIcon className="h-5 w-5" />
              Ảnh tư liệu dòng họ
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((it, i) => (
        <li key={`${it.url}-${i}`}>
          <button
            type="button"
            onClick={() => onOpen(i)}
            className="group block w-full overflow-hidden rounded-md border bg-muted text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            aria-label={`Xem ảnh: ${it.caption}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- remote storage URLs, no next/image loader configured */}
            <img
              src={it.url}
              alt={it.caption}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"
            />
            <span className="block truncate px-2 py-1 text-xs text-muted-foreground">{it.caption}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: GameGalleryItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const it = items[index];
  const n = items.length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onIndex((index - 1 + n) % n);
      else if (e.key === 'ArrowRight') onIndex((index + 1) % n);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, n, onIndex]);
  if (!it) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh lớn"
      className="absolute inset-0 z-10 flex flex-col rounded-lg bg-black/90 p-3 text-white"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-white/70">
          {index + 1}/{n}
          {formatDate(it.created_at) && ` · ${formatDate(it.created_at)}`}
        </span>
        <Button size="icon" variant="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={onClose} aria-label="Đóng ảnh">
          <X className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- remote storage URLs, no next/image loader configured */}
        <img src={it.url} alt={it.caption} referrerPolicy="no-referrer" className="max-h-full max-w-full rounded object-contain" />
        {n > 1 && (
          <>
            <Button
              size="icon"
              variant="ghost"
              className="absolute left-0 text-white hover:bg-white/10 hover:text-white"
              onClick={() => onIndex((index - 1 + n) % n)}
              aria-label="Ảnh trước"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-0 text-white hover:bg-white/10 hover:text-white"
              onClick={() => onIndex((index + 1) % n)}
              aria-label="Ảnh sau"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      <p className="pt-2 text-center text-sm">{it.caption}</p>
    </div>
  );
}

// ─── Guestbook tab ───────────────────────────────────────────────────────────
function GuestbookTab({ defaultName }: { defaultName: string }) {
  const [entries, setEntries] = useState<GameGuestbookEntry[] | null>(null);
  const [available, setAvailable] = useState(true);
  const [name, setName] = useState(defaultName.slice(0, NAME_MAX));
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let alive = true;
    loadGuestbook().then((r) => {
      if (!alive) return;
      setEntries(r.entries);
      setAvailable(r.available);
    });
    return () => {
      alive = false;
    };
  }, []);

  const trimmedName = name.trim();
  const msgLen = message.trim().length;
  const valid = trimmedName.length >= 1 && trimmedName.length <= NAME_MAX && msgLen >= MESSAGE_MIN && msgLen <= MESSAGE_MAX;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || sending) return;
    setSending(true);
    setError(null);
    const r = await submitGuestbook(trimmedName, message.trim(), website);
    setSending(false);
    if (r.ok) {
      setSent(true);
      setMessage('');
    } else {
      setError(r.error);
    }
  };

  return (
    <div className="space-y-4">
      <LoginGate need="login" feature="viết vào sổ lưu bút">
        <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
          <div className="space-y-1">
            <Label htmlFor="gb-name">Tên của bạn</Label>
            <Input id="gb-name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="gb-message">Lời nhắn</Label>
            <Textarea
              id="gb-message"
              value={message}
              maxLength={MESSAGE_MAX}
              rows={3}
              placeholder="Đôi lời gửi tổ tiên và con cháu trong họ…"
              onChange={(e) => {
                setMessage(e.target.value);
                setSent(false);
              }}
            />
            <p className="flex justify-between text-xs text-muted-foreground">
              <span>Lời nhắn của bạn sẽ hiện sau khi ban quản lý duyệt.</span>
              <span aria-live="polite">
                {msgLen}/{MESSAGE_MAX}
              </span>
            </p>
          </div>
          {/* honeypot — hidden from people, bots tend to fill it */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="gb-website">Website</label>
            <input id="gb-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {sent && (
            <p role="status" className="text-sm text-emerald-700">
              Cảm ơn bạn! Lời nhắn của bạn sẽ hiện sau khi ban quản lý duyệt.
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={!valid || sending}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BookOpen className="h-4 w-4" aria-hidden="true" />}
              Ký sổ lưu bút
            </Button>
          </div>
        </form>
      </LoginGate>

      <section aria-label="Lời nhắn đã duyệt" className="space-y-2">
        <h3 className="text-sm font-medium">Lời nhắn gần đây</h3>
        {entries === null ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải lời nhắn…
          </p>
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {available ? 'Chưa có lời nhắn nào. Hãy là người đầu tiên ký sổ lưu bút.' : 'Sổ lưu bút đang được chuẩn bị.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {entries.map((en, i) => (
              <li key={`${en.created_at}-${i}`} className="rounded-md border bg-white p-3 text-sm">
                <p className="whitespace-pre-line break-words">{en.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  — {en.display_name}
                  {formatDate(en.created_at) && ` · ${formatDate(en.created_at)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ─── Panel ───────────────────────────────────────────────────────────────────
export function SouvenirRoomPanel({
  open,
  onClose,
  config,
  initialTab = 'gallery',
}: InteractionPanelProps & { initialTab?: SouvenirTab }) {
  const access = useGameAccess();
  const [tab, setTab] = useState<SouvenirTab>(initialTab);
  const [items, setItems] = useState<GameGalleryItem[] | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    if (!open || access !== 'member') return;
    let alive = true;
    loadGallery().then((list) => {
      if (alive) setItems(list);
    });
    return () => {
      alive = false;
    };
  }, [open, access]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-h-[88vh] overflow-y-auto sm:max-w-2xl"
        onEscapeKeyDown={(e) => {
          if (lightbox !== null) {
            e.preventDefault();
            setLightbox(null);
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Phòng lưu niệm</DialogTitle>
          <DialogDescription>Ngắm ảnh tư liệu của dòng họ và để lại đôi lời trong sổ lưu bút.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v === 'guestbook' ? 'guestbook' : 'gallery')}>
          <TabsList className="w-full">
            <TabsTrigger value="gallery">Ảnh lưu niệm</TabsTrigger>
            <TabsTrigger value="guestbook">Sổ lưu bút</TabsTrigger>
          </TabsList>
          <TabsContent value="gallery" className="pt-2">
            <LoginGate need="member" feature="xem ảnh lưu niệm của dòng họ">
              <GalleryTab items={items} loading={items === null} onOpen={setLightbox} />
            </LoginGate>
          </TabsContent>
          <TabsContent value="guestbook" className="pt-2">
            <GuestbookTab defaultName={config.name ?? ''} />
          </TabsContent>
        </Tabs>
        {lightbox !== null && items && items.length > 0 && (
          <Lightbox items={items} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
