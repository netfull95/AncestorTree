/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/joss-offering.tsx
 * @description DOM UI for the joss-paper ritual: the offering picker dialog (choose votive
 *              items, start burning) and the tradition panel shown while the fire burns.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { JOSS_ITEMS, JOSS_SOURCES, TRADITION_CARDS, type JossItemId } from './joss-paper-content';

const CARD_SECONDS = 8;

export interface JossOfferingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: (items: JossItemId[]) => void;
}

export function JossOfferingDialog({ open, onOpenChange, onStart }: JossOfferingDialogProps) {
  const [selected, setSelected] = useState<JossItemId[]>(['giay-vang', 'vang-thoi']);

  const toggle = (id: JossItemId) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Hóa vàng</DialogTitle>
          <DialogDescription>
            Chọn lễ vật để hóa gửi tổ tiên. Trong lúc lửa cháy, bạn có thể đọc về tục hóa vàng.
          </DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">Lễ vật</legend>
          {JOSS_ITEMS.map((item) => {
            const on = selected.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(item.id)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${
                  on ? 'border-amber-500 bg-amber-50' : 'border-border hover:bg-muted'
                }`}
              >
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border"
                  style={{ background: item.color }}
                  aria-hidden="true"
                >
                  <span className="h-3.5 w-4 rounded-sm" style={{ background: item.accent }} />
                </span>
                <span className="flex-1">
                  <span className="flex items-center gap-1 font-medium">
                    {item.name}
                    {on && <Check className="h-4 w-4 text-amber-600" aria-hidden="true" />}
                  </span>
                  <span className="text-muted-foreground">{item.description}</span>
                </span>
              </button>
            );
          })}
        </fieldset>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Để sau
          </Button>
          <Button disabled={selected.length === 0} onClick={() => onStart(selected)}>
            <Flame className="h-4 w-4" aria-hidden="true" />
            Hóa vàng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface JossTraditionPanelProps {
  itemCount: number;
  /** true once the fire has died down */
  done: boolean;
  onFinish: () => void;
}

export function JossTraditionPanel({ itemCount, done, onFinish }: JossTraditionPanelProps) {
  const [index, setIndex] = useState(0);
  const last = TRADITION_CARDS.length - 1;

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => setIndex((i) => (i < last ? i + 1 : i)), CARD_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [done, last]);

  const card = TRADITION_CARDS[index];

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-30 flex justify-center p-3 md:bottom-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <section
        aria-live="polite"
        className="w-full max-w-xl rounded-xl bg-white/95 p-4 text-sm shadow-xl backdrop-blur touch-auto select-text"
      >
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          {done ? `Đã hóa xong ${itemCount} lễ vật` : `Đang hóa ${itemCount} lễ vật…`}
        </p>
        <h2 className="text-base font-semibold">{card.title}</h2>
        <p className="mt-1 leading-relaxed text-muted-foreground">{card.body}</p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Thẻ trước"
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs text-muted-foreground">
              {index + 1}/{TRADITION_CARDS.length}
            </span>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Thẻ sau"
              disabled={index === last}
              onClick={() => setIndex((i) => Math.min(last, i + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button size="sm" disabled={!done} onClick={onFinish}>
            {done ? 'Xong' : 'Lửa đang cháy…'}
          </Button>
        </div>

        {done && (
          <details className="mt-3 text-xs text-muted-foreground">
            <summary className="cursor-pointer">Nguồn tham khảo</summary>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {JOSS_SOURCES.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
