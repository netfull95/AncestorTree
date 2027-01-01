/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/fishing-hud.tsx
 * @description Everything drawn on screen for câu cá: line tension while reeling, the card of the landed
 *              fish and the "Sổ cá" log with a side-view picture per species.
 * @version 1.0.0
 * @updated 2027-01-01
 */
'use client';
import { useId } from 'react';
import { cn } from '@/lib/utils';
import { BASKET_SIZE, DANGER_TENSION, FISH_SPECIES, RARITY_LABELS, speciesOf, type FishId, type FishingMiss, type LocalFishing } from '@/lib/game-local-fishing';
import { FISH_SHAPES, bodyAt, bodyEnd, type FishShape, type Pt } from './fish-shapes';

const MISS_TEXT: Record<FishingMiss, string> = {
  early: 'Giật sớm quá, cá sợ bơi mất!',
  late: 'Chậm tay mất rồi, cá nhả mồi!',
  snap: 'Căng quá, đứt dây rồi!',
  slack: 'Dây chùng, cá tuột mất rồi!',
};
const RARITY_STYLE = ['bg-stone-200 text-stone-800', 'bg-emerald-200 text-emerald-950', 'bg-sky-200 text-sky-950', 'bg-amber-300 text-amber-950'];

const toPath = (points: readonly Pt[]) => `M${points.map(([t, y]) => `${(t * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`).join('L')}Z`;
function outline(shape: FishShape): Pt[] {
  const end = bodyEnd(shape), at = Array.from({ length: 29 }, (_, i) => end * (i / 28) ** 1.4);
  const upper = at.map((t): Pt => { const b = bodyAt(shape, t); return [t, shape.flat ? b.half : b.top]; });
  const lower = at.map((t): Pt => { const b = bodyAt(shape, t); return [t, shape.flat ? -b.half : -b.bottom]; });
  return [...upper, ...lower.reverse()];
}
/** Side view (rays from above), nose on the left. Species not caught yet show as a silhouette. */
export function FishIcon({ species, hidden, className }: { species: FishId; hidden?: boolean; className?: string }) {
  const id = useId(), shape = FISH_SHAPES[species], body = toPath(outline(shape));
  const { eye, pattern } = shape, fin = hidden ? 'currentColor' : shape.fin;
  return <svg viewBox={shape.flat ? '-2 -42 104 84' : '-2 -34 104 62'} className={className} aria-hidden="true">
    {!shape.flat && shape.fins.map((points, i) => <path key={i} d={toPath(points)} fill={fin} />)}
    <path d={body} fill={hidden ? 'currentColor' : `url(#${id}-skin)`} />
    {!hidden && <>
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0.05" stopColor={shape.back} /><stop offset="0.5" stopColor={shape.side} /><stop offset="1" stopColor={shape.flat ? shape.back : shape.belly} />
        </linearGradient>
        <clipPath id={`${id}-body`}><path d={body} /></clipPath>
      </defs>
      <g clipPath={`url(#${id}-body)`} fill="#20282b">
        {pattern === 'bars' && [28, 35, 42, 49, 56, 63, 70, 77].map(x => <rect key={x} x={x} y="-22" width="3" height="31" opacity="0.5" />)}
        {pattern === 'blotches' && [28, 38, 48, 58, 68, 78].map((x, i) => <ellipse key={x} cx={x} cy={i % 2 ? 2 : -4} rx="3.4" ry="5" opacity="0.6" />)}
        {pattern === 'gills' && [22, 25, 28, 31].map(x => <rect key={x} x={x} y="-3.5" width="1" height="6.5" opacity="0.6" />)}
        {pattern === 'spots' && Array.from({ length: 22 }, (_, i) => <circle key={i} cx={8 + i * 0.618 % 1 * 38} cy={-28 + i * 0.325 % 1 * 56} r="1.4" fill="#e4dbf6" />)}
      </g>
      {!shape.flat && pattern !== 'gills' && <path d={`M${eye.t * 100 + 10} ${-eye.y * 100 - 5}q5 8 -1 15`} fill="none" stroke={shape.back} strokeWidth="1.4" opacity="0.7" />}
      {!shape.flat && shape.pairs.slice(0, 1).map(({ t, y, length }) => <path key={t} d={`M${t * 100} ${-y * 100 - 2}q${length * 70} 1 ${length * 90} ${length * 62}q${-length * 60} 2 ${-length * 90} ${-length * 34}Z`} fill={shape.fin} stroke={shape.back} strokeWidth="0.5" />)}
      {shape.barbels?.map((length, i) => <path key={i} d={`M${2 + i * 2} 1.5q${-length * 12} ${length * 60} ${length * 30 + i * 3} ${length * 95}`} fill="none" stroke={shape.back} strokeWidth="1.1" />)}
      {(shape.flat ? [-1, 1] : [1]).map(side => <g key={side} transform={shape.flat ? `translate(${eye.t * 100} ${side * 5})` : `translate(${eye.t * 100} ${-eye.y * 100})`}>
        <circle r={eye.r * 100 + 0.6} fill="#f6e3a6" /><circle r={eye.r * 72} fill="#15181c" /><circle cx="-0.5" cy="-0.6" r={eye.r * 24} fill="#fff" />
      </g>)}
    </>}
  </svg>;
}

/** One line of advice for the current moment; null when there is nothing to say. */
export function fishingHint(fishing: LocalFishing): string | null {
  const beginner = !Object.keys(fishing.log).length, { phase, miss } = fishing;
  if (phase === 'wait') return beginner ? 'Phao nhấp nháy là cá rỉa. Chìm hẳn mới giật!' : null;
  if (phase === 'bite') return 'Cá cắn rồi, giật cần!';
  if (phase !== 'idle') return null;
  if (miss && fishing.tickAt - fishing.phaseAt < 4000) return MISS_TEXT[miss];
  return fishing.basket.length >= BASKET_SIZE ? 'Giỏ đã đầy, hãy mang cá đi phóng sinh.' : null;
}

/** Above the button, so the thumb holding it hides nothing. */
export function FightPanel({ fishing }: { fishing: LocalFishing }) {
  const { run, tension, player, sharp, hooked } = fishing;
  const danger = tension > DANGER_TENSION;
  const advice = danger ? 'Sắp đứt dây, thả tay!' : run !== 'rest' ? 'Cá vùng! Thả tay' : sharp && fishing.tickAt - fishing.phaseAt < 1200 ? 'Giật chuẩn!' : player.holding ? 'Đang kéo…' : 'Giữ nút để kéo';
  return <div className="pointer-events-none absolute inset-x-0 bottom-44 z-20 flex justify-center px-3 md:bottom-16">
    <div className={cn('w-60 space-y-1.5 rounded-2xl px-3 py-2 text-white shadow-lg transition-colors', danger ? 'bg-red-900/85' : 'bg-black/70')}>
      <p role="status" className="text-center text-sm font-semibold">{advice}</p>
      <div className="flex items-center gap-2 text-[11px]">
        <span className="w-7">Dây</span>
        <div role="meter" aria-label="Độ căng dây" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, tension) * 100)}
          className="relative h-3 flex-1 overflow-hidden rounded-full bg-gradient-to-r from-emerald-500 from-55% via-amber-400 via-75% to-red-600 to-85%">
          <div className="absolute inset-y-0 right-0 bg-black/65 transition-[width] duration-100 ease-linear" style={{ width: `${100 - Math.min(1, tension) * 100}%` }} />
          <div className="absolute inset-y-0 w-0.5 bg-white/90" style={{ left: `${DANGER_TENSION * 100}%` }} />
        </div>
      </div>
      <div className="flex items-center gap-2 text-[11px]">
        <span className="w-7">Bờ</span>
        <div role="progressbar" aria-label="Kéo cá vào bờ" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(player.progress * 100)} className="relative h-1.5 flex-1 rounded-full bg-white/25">
          <div className="h-full rounded-full bg-sky-300 transition-[width] duration-100 ease-linear" style={{ width: `${player.progress * 100}%` }} />
          {hooked && <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-100 ease-linear" style={{ left: `${player.progress * 100}%` }}>
            <FishIcon species={hooked.id} hidden={!fishing.log[hooked.id]} className="h-5 w-8 -scale-x-100 text-sky-100" />
          </div>}
        </div>
      </div>
    </div>
  </div>;
}

export function CatchCard({ fishing }: { fishing: LocalFishing }) {
  if (!fishing.landed) return null;
  const { id, size } = fishing.landed, { label, rarity } = speciesOf(id);
  return <div className="pointer-events-none absolute inset-x-0 bottom-44 z-20 flex justify-center px-3 md:bottom-16">
    <div role="status" className="flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-3 py-2 text-amber-950 shadow-lg animate-in fade-in zoom-in-75 duration-300">
      <FishIcon species={id} className="h-10 w-16 shrink-0" />
      <div>
        <p className="text-base font-bold leading-tight">{label} · {size} cm</p>
        <p className="mt-1 flex flex-wrap gap-1 text-[11px] font-semibold">
          <span className={cn('rounded-full px-2 py-0.5', RARITY_STYLE[rarity - 1])}>{RARITY_LABELS[rarity - 1]}</span>
          {fishing.news && <span className="rounded-full bg-red-600 px-2 py-0.5 text-white">{fishing.news === 'new' ? 'Loài mới!' : 'Kỷ lục mới!'}</span>}
        </p>
      </div>
    </div>
  </div>;
}

export const caughtSpecies = (fishing: LocalFishing) => Object.keys(fishing.log).length;
export function FishLogList({ fishing }: { fishing: LocalFishing }) {
  return <ul aria-label="Sổ cá" className="space-y-1">
    {FISH_SPECIES.map(({ id, label, rarity }) => {
      const entry = fishing.log[id], inBasket = fishing.basket.filter(fish => fish.id === id).length;
      return <li key={id} className="flex items-center gap-2">
        <FishIcon species={id} hidden={!entry} className="h-7 w-11 shrink-0 text-amber-950/30" />
        <div className="min-w-0 leading-tight">
          <p className="font-semibold">{entry ? label : '???'}</p>
          <p className="text-[11px] text-amber-950/75">{entry ? `${entry.best} cm${inBasket ? ` · giỏ ${inBasket}` : ''}` : RARITY_LABELS[rarity - 1]}</p>
        </div>
      </li>;
    })}
  </ul>;
}
