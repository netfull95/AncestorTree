/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/fish-feeding-panel.tsx
 * @description Fish basin interaction: light bottom panel (scene stays visible) with a few
 *              short lines about the water jar / koi basin in front of the temple and a
 *              "Rắc thức ăn" button (small cooldown) that emits 'feed-fish' → pellets fall on
 *              the water and the koi rush to eat them (count via 'fish-ate').
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useEffect, useRef, useState } from 'react';
import { Fish, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { emitGameEvent, onGameEvent } from '../game-events';
import type { InteractionPanelProps } from '../interaction-panels';
import { BASIN } from '../layout-data';

const COOLDOWN_MS = 1200;

const LINES = [
  'Ang nước, bể cá trước sân nhà thờ họ thường mang ý “tụ thủy” — nước tụ trước nhà, gợi sự đủ đầy, yên ổn cho con cháu.',
  'Cá chép gắn với tích “cá chép vượt vũ môn”, như lời chúc con cháu chăm học, vững bước đi lên.',
  'Mỗi lần ghé thăm, rắc ít thức ăn cho cá cũng là một cách chăm chút khuôn viên của họ.',
];

/** Toss point on the west half of the water (where the visitor stands). */
function tossPoint(): { x: number; z: number } {
  const x = BASIN.minX + 0.45 + Math.random() * 0.6;
  const z = (BASIN.minZ + BASIN.maxZ) / 2 + (Math.random() - 0.5) * 1.6;
  return { x, z };
}

export function FishFeedingPanel({ open, onClose }: InteractionPanelProps) {
  const [cooling, setCooling] = useState(false);
  const [eaten, setEaten] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => onGameEvent('fish-ate', () => setEaten((n) => n + 1)), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (!open) return null;

  const feed = () => {
    if (cooling) return;
    emitGameEvent('feed-fish', tossPoint());
    setCooling(true);
    timer.current = setTimeout(() => setCooling(false), COOLDOWN_MS);
  };

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex justify-center p-3 md:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <section
        aria-label="Ang nước và bể cá"
        className="pointer-events-auto w-full max-w-md rounded-2xl bg-white/92 p-4 shadow-xl ring-1 ring-black/5 backdrop-blur"
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-sky-950">
            <Fish className="h-5 w-5 text-orange-500" aria-hidden="true" />
            Ang nước &amp; bể cá
          </h2>
          <Button size="icon" variant="ghost" className="-mr-2 -mt-1 h-8 w-8" onClick={onClose} aria-label="Đóng">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <ul className="mb-3 space-y-1.5 text-sm leading-relaxed text-slate-700">
          {LINES.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <Button onClick={feed} disabled={cooling} className="bg-orange-500 text-white hover:bg-orange-600">
            Rắc thức ăn
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {eaten > 0 ? `Cá đã ăn ${eaten} viên` : 'Rắc thức ăn rồi xem cá bơi tới'}
          </span>
          <Button variant="outline" size="sm" className="ml-auto" onClick={onClose}>
            Tiếp tục dạo
          </Button>
        </div>
      </section>
    </div>
  );
}
