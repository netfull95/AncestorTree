/**
 * @project AncestorTree
 * @file src/app/(clan)/ho-phan/ornaments.tsx
 * @description Traditional decorative primitives (cloud motif, seal, framed panel, section heading)
 *              for the clan landing page — pure SVG/CSS, server-renderable, no dependencies.
 * @version 1.0.0
 * @updated 2026-12-08
 */

import type { ReactNode } from 'react';

/** Palette — "cổ kính đỏ – vàng" */
export const HP_COLORS = {
  son: '#8b1e1e',
  sonDeep: '#5e1010',
  sonLight: '#a52a2a',
  gold: '#c9a227',
  goldLight: '#e8c65a',
  goldText: '#7a5a0c', // darker gold for text on paper (WCAG AA)
  paper: '#f7efe0',
  paperDeep: '#efe3c8',
  ink: '#2b1d14',
} as const;

/** Repeating faint cloud ("mây") pattern as an SVG data URI, for background-image. */
export function cloudPatternUrl(stroke: string, opacity: number): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60' viewBox='0 0 120 60'><g fill='none' stroke='${stroke}' stroke-opacity='${opacity}' stroke-width='1.2' stroke-linecap='round'><path d='M10 40c0-8 10-10 14-4 2-9 16-10 18-1 6-4 14 0 12 7H10z'/><path d='M22 36c0-3 4-4 6-1M38 35c1-4 6-4 7 0'/><path d='M70 18c0-6 8-8 11-3 2-7 12-7 14-1 5-3 11 0 9 5H70z'/><path d='M80 15c0-2 3-3 5-1M92 14c1-3 5-3 5 0'/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Horizontal divider: line — cloud scroll — diamond — cloud scroll — line. */
export function CloudDivider({ color = HP_COLORS.gold, className = '' }: { color?: string; className?: string }) {
  const curl = 'M62 12 H86 c6 0 9-3 9-6.5 c0-2.6-2.2-4.2-4.4-3.6 c-2.2.6-2.8 3.4-.8 4.6 M95 12 c0 3.5 3 6.5 8 6.5';
  return (
    <svg
      viewBox="0 0 240 24"
      className={`h-5 w-48 sm:w-60 ${className}`}
      fill="none"
      stroke={color}
      strokeWidth="1.4"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 12 H58" />
      <path d={curl} />
      <g transform="translate(240 0) scale(-1 1)">
        <path d="M4 12 H58" />
        <path d={curl} />
      </g>
      <path d="M120 5 L127 12 L120 19 L113 12 Z" fill={color} fillOpacity="0.9" />
      <circle cx="108" cy="12" r="1.6" fill={color} />
      <circle cx="132" cy="12" r="1.6" fill={color} />
    </svg>
  );
}

/** Square red seal with the Hán character for "Phan" (潘), like a family seal stamp. */
export function ClanSeal({ size = 64, label = 'Ấn họ Phan' }: { size?: number; label?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className="shrink-0 drop-shadow-sm"
    >
      <rect x="2" y="2" width="60" height="60" rx="6" fill={HP_COLORS.son} />
      <rect x="6" y="6" width="52" height="52" rx="3" fill="none" stroke={HP_COLORS.goldLight} strokeWidth="1.5" />
      <rect x="9" y="9" width="46" height="46" rx="2" fill="none" stroke={HP_COLORS.goldLight} strokeWidth="0.6" />
      <text
        x="32"
        y="44"
        textAnchor="middle"
        fontSize="32"
        fill={HP_COLORS.goldLight}
        fontFamily="'Songti SC','Noto Serif SC','Noto Serif CJK SC','SimSun',serif"
      >
        潘
      </text>
    </svg>
  );
}

/** Corner bracket ornament used at the four corners of a framed panel. */
function Corner({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`absolute h-5 w-5 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" focusable="false">
      <path d="M2 14 V2 H14" />
      <path d="M6 10 V6 H10" />
    </svg>
  );
}

/** Paper panel with a double gold border and corner brackets. */
export function FramedPanel({
  children,
  className = '',
  tone = 'paper',
}: {
  children: ReactNode;
  className?: string;
  tone?: 'paper' | 'son';
}) {
  const isSon = tone === 'son';
  return (
    <div
      className={`relative rounded-sm border-[3px] border-double p-6 sm:p-8 ${
        isSon
          ? 'border-[#e8c65a]/70 bg-[#8b1e1e] text-[#fbf3df]'
          : 'border-[#c9a227] bg-[#fffaf0] text-[#2b1d14]'
      } shadow-[0_1px_0_rgba(43,29,20,0.04),0_8px_24px_-12px_rgba(94,16,16,0.25)] ${className}`}
    >
      <div className={isSon ? 'text-[#e8c65a]' : 'text-[#c9a227]'}>
        <Corner className="left-1.5 top-1.5" />
        <Corner className="right-1.5 top-1.5 rotate-90" />
        <Corner className="bottom-1.5 right-1.5 rotate-180" />
        <Corner className="bottom-1.5 left-1.5 -rotate-90" />
      </div>
      {children}
    </div>
  );
}

/** Centered section heading: small eyebrow, serif title, cloud divider. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  intro,
  light = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  intro?: string;
  light?: boolean;
}) {
  return (
    <header className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
      <p className={`text-xs font-semibold uppercase tracking-[0.25em] ${light ? 'text-[#e8c65a]' : 'text-[#7a5a0c]'}`}>
        {eyebrow}
      </p>
      <h2 id={id} className={`mt-2 text-balance text-3xl font-bold leading-tight sm:text-4xl ${light ? 'text-[#fbf3df]' : 'text-[#8b1e1e]'}`}>
        {title}
      </h2>
      <div className="mt-4 flex justify-center">
        <CloudDivider color={light ? HP_COLORS.goldLight : HP_COLORS.gold} />
      </div>
      {intro && (
        <p className={`mt-4 text-base leading-relaxed ${light ? 'text-[#f3e6c8]' : 'text-[#5a4636]'}`}>{intro}</p>
      )}
    </header>
  );
}

/** Small marker for content still waiting for the clan to provide real information. */
export function PendingMark({ light = false }: { light?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border border-dashed px-2 py-0.5 font-sans text-[11px] font-medium ${
        light ? 'border-[#e8c65a]/70 text-[#f3e6c8]' : 'border-[#c9a227] text-[#7a5a0c]'
      }`}
    >
      Đang cập nhật
    </span>
  );
}
