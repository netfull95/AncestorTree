/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/hall-textures.ts
 * @description Canvas textures for the worship hall: hoành phi (horizontal lacquered board)
 *              and câu đối (vertical couplet boards) with gold pseudo-Hán glyphs drawn from
 *              strokes (deterministic, no fonts needed), plus bài vị (ancestor tablet) faces.
 *              PLACEHOLDER calligraphy — swap for real text / artwork later.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { HALL_COLORS } from './altar-config';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function makeTexture(w: number, h: number, draw: Draw): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function useDisposable(tex: THREE.CanvasTexture): THREE.CanvasTexture {
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Small seeded PRNG (mulberry32) so the glyphs look the same on every load. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One pseudo-Hán character inside a square cell (centre cx, cy, side s): a few brush strokes
 * (horizontal, vertical, falling diagonals, dots, an enclosing 口) laid on a 4×4 grid.
 */
function drawGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, rand: () => number) {
  const g = (v: number) => (v / 4 - 0.5) * s * 0.86;
  const lw = s * 0.085;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath();
    ctx.moveTo(cx + g(x0), cy + g(y0));
    ctx.lineTo(cx + g(x1), cy + g(y1));
    ctx.stroke();
  };
  const split = rand() < 0.45; // left / right radical layout
  const parts = split ? [[0, 1.6] as const, [2, 4] as const] : [[0, 4] as const];
  for (const [x0, x1] of parts) {
    const narrow = x1 - x0 < 2;
    // every component gets a frame of one horizontal + one vertical stroke, then extras
    const hy = 0.5 + Math.floor(rand() * 3) * 1.4;
    line(x0 + 0.15, hy, x1 - 0.15, hy);
    const vx = x0 + (x1 - x0) * (0.35 + rand() * 0.3);
    line(vx, 0.15, vx, 3.85);
    const strokes = (narrow ? 1 : 3) + Math.floor(rand() * 3);
    for (let i = 0; i < strokes; i++) {
      const k = rand();
      const y = 0.4 + Math.floor(rand() * 5) * 0.8;
      const x = x0 + 0.3 + rand() * (x1 - x0 - 0.6);
      if (k < 0.34) line(x0 + 0.25 + rand() * 0.4, y, x1 - 0.25 - rand() * 0.4, y); // horizontal
      else if (k < 0.5) line(x, y - 0.9, x, Math.min(3.85, y + 1.2)); // short vertical
      else if (k < 0.64) line(x + 0.6, y - 0.6, x - 0.8, y + 1.0); // left-falling
      else if (k < 0.76) line(x - 0.5, y - 0.4, x + 0.9, y + 1.0); // right-falling
      else if (k < 0.88) {
        // 口 box
        const bx0 = cx + g(x0 + 0.35);
        const by0 = cy + g(Math.min(y, 2.9));
        ctx.strokeRect(bx0, by0, g(x1 - 0.35) - g(x0 + 0.35), s * 0.2);
      } else {
        ctx.beginPath();
        ctx.arc(cx + g(x), cy + g(y), lw * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function goldFrame(ctx: CanvasRenderingContext2D, w: number, h: number, inset: number) {
  ctx.strokeStyle = HALL_COLORS.gold;
  ctx.lineWidth = inset * 0.45;
  ctx.strokeRect(inset * 0.5, inset * 0.5, w - inset, h - inset);
  ctx.strokeStyle = HALL_COLORS.goldDark;
  ctx.lineWidth = inset * 0.15;
  ctx.strokeRect(inset * 1.15, inset * 1.15, w - inset * 2.3, h - inset * 2.3);
}

/** Hoành phi: black-lacquer centre framed by a red band with gold dots, 4 gold glyphs. */
export function useHoanhPhiTexture(seed: number, glyphs = 4): THREE.CanvasTexture {
  const tex = useMemo(
    () =>
      makeTexture(1024, 176, (ctx, w, h) => {
        ctx.fillStyle = HALL_COLORS.lacquer;
        ctx.fillRect(0, 0, w, h);
        const b = 22;
        const grad = ctx.createLinearGradient(0, b, 0, h - b);
        grad.addColorStop(0, '#2a1912');
        grad.addColorStop(0.5, HALL_COLORS.lacquerBlack);
        grad.addColorStop(1, '#2a1912');
        ctx.fillStyle = grad;
        ctx.fillRect(b, b, w - b * 2, h - b * 2);
        goldFrame(ctx, w, h, 16);
        // dotted gold border motif on the red band
        ctx.fillStyle = HALL_COLORS.goldDark;
        for (let x = 30; x < w - 20; x += 26) {
          ctx.fillRect(x, 4, 8, 6);
          ctx.fillRect(x, h - 10, 8, 6);
        }
        const rand = rng(seed);
        ctx.strokeStyle = HALL_COLORS.gold;
        ctx.fillStyle = HALL_COLORS.gold;
        const cell = (w - 160) / glyphs;
        for (let i = 0; i < glyphs; i++) drawGlyph(ctx, 80 + cell * (i + 0.5), h / 2, Math.min(cell * 0.78, h * 0.62), rand);
        // small seal marks at both ends
        ctx.fillStyle = HALL_COLORS.lacquer;
        ctx.fillRect(40, h / 2 - 12, 18, 24);
        ctx.fillRect(w - 58, h / 2 - 12, 18, 24);
      }),
    [seed, glyphs],
  );
  return useDisposable(tex);
}

/** Câu đối: red lacquer vertical board, gold border and a column of gold glyphs. */
export function useCauDoiTexture(seed: number, glyphs = 7): THREE.CanvasTexture {
  const tex = useMemo(
    () =>
      makeTexture(96, 672, (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, HALL_COLORS.lacquerDark);
        grad.addColorStop(0.5, HALL_COLORS.lacquer);
        grad.addColorStop(1, HALL_COLORS.lacquerDark);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        goldFrame(ctx, w, h, 10);
        // lotus / cloud caps at the ends
        ctx.fillStyle = HALL_COLORS.gold;
        for (const y of [26, h - 26]) {
          ctx.beginPath();
          ctx.ellipse(w / 2, y, 22, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        const rand = rng(seed);
        ctx.strokeStyle = HALL_COLORS.gold;
        const top = 54;
        const cell = (h - top * 2) / glyphs;
        for (let i = 0; i < glyphs; i++) drawGlyph(ctx, w / 2, top + cell * (i + 0.5), Math.min(w * 0.72, cell * 0.85), rand);
      }),
    [seed, glyphs],
  );
  return useDisposable(tex);
}

/** Bài vị face: red tablet with a gold frame and a short column of glyphs. */
export function useBaiViTexture(seed: number): THREE.CanvasTexture {
  const tex = useMemo(
    () =>
      makeTexture(64, 192, (ctx, w, h) => {
        ctx.fillStyle = HALL_COLORS.lacquer;
        ctx.fillRect(0, 0, w, h);
        goldFrame(ctx, w, h, 8);
        const rand = rng(seed);
        ctx.strokeStyle = HALL_COLORS.gold;
        ctx.fillStyle = HALL_COLORS.gold;
        for (let i = 0; i < 4; i++) drawGlyph(ctx, w / 2, 34 + i * 38, 30, rand);
      }),
    [seed],
  );
  return useDisposable(tex);
}
