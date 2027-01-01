/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/prayer-bubble.tsx
 * @description Reusable prayer bubble (lời khấn) shown above a character while it performs vái /
 *              quỳ lạy: soft parchment card with a gold border, drawn on a canvas texture (system
 *              fonts, no remote font fetching) and shown as a sprite. Driven imperatively in
 *              useFrame from a mutable PrayerBubbleState (fade in, gentle rise, fade out) — no
 *              per-frame React state. Never wider than MAX_VIEW_SHARE of the view, so the altar stays
 *              visible on a portrait phone. Used by the local player, remote players and villagers.
 * @version 1.1.1
 * @updated 2027-01-02
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlayerAction } from '../../character-config';
import { PRAYER_LINES, isPrayerLineId } from './prayer-lines';

/** Mutable bubble state (keep it in a ref / store; update via showPrayer / hidePrayer). */
export interface PrayerBubbleState {
  /** index into PRAYER_LINES, null = hidden */
  lineId: number | null;
  /** performance.now() (ms) when the bubble was shown */
  shownAt: number;
  /** how long the bubble stays (ms), including the fade out */
  durationMs: number;
}

export const PRAYER_BUBBLE_MS = 5200;
/** ms — with thắp hương the prayer appears once the incense is lit and raised */
export const prayerDelay = (action: PlayerAction): number => (action === 'incense' ? 2000 : 0);

export function createPrayerBubbleState(): PrayerBubbleState {
  return { lineId: null, shownAt: 0, durationMs: PRAYER_BUBBLE_MS };
}

export function showPrayer(s: PrayerBubbleState, lineId: number, durationMs = PRAYER_BUBBLE_MS, delayMs = 0): void {
  if (!isPrayerLineId(lineId)) return;
  s.lineId = lineId;
  s.shownAt = performance.now() + delayMs;
  s.durationMs = durationMs;
}

export function hidePrayer(s: PrayerBubbleState): void {
  s.lineId = null;
}

/** true while the bubble of `s` is on screen. */
export function isPrayerVisible(s: PrayerBubbleState | null | undefined, now = performance.now()): boolean {
  return !!s && s.lineId !== null && now - s.shownAt < s.durationMs;
}

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const CANVAS_W = 520;
const LINE_H = 36;
const MAX_LINES = 3;
const PAD_X = 22;
const PAD_Y = 16;
const TAIL = 16;
const CANVAS_H = MAX_LINES * LINE_H + PAD_Y * 2 + TAIL + 8;
/** world units per canvas pixel */
const PX = 1 / 330;
const MAX_VIEW_SHARE = 0.7;
const world = new THREE.Vector3();
const FADE_IN_MS = 350;
const FADE_OUT_MS = 700;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (!line || ctx.measureText(next).width <= maxW) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, MAX_LINES);
}

function drawBubble(canvas: HTMLCanvasElement, text: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `500 27px ${FONT_STACK}`;
  const lines = wrap(ctx, text, CANVAS_W - PAD_X * 2 - 8);
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const boxW = Math.min(CANVAS_W - 6, Math.ceil(textW) + PAD_X * 2);
  const boxH = lines.length * LINE_H + PAD_Y * 2;
  const x = (CANVAS_W - boxW) / 2;
  const y = CANVAS_H - boxH - TAIL - 3;
  const cx = CANVAS_W / 2;
  // parchment card + tail
  const grad = ctx.createLinearGradient(0, y, 0, y + boxH);
  grad.addColorStop(0, '#fbf3dc');
  grad.addColorStop(1, '#f1e2bb');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, boxW, boxH, 16);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 12, y + boxH - 2);
  ctx.lineTo(cx, y + boxH + TAIL);
  ctx.lineTo(cx + 12, y + boxH - 2);
  ctx.closePath();
  ctx.fill();
  // gold border (card outline + tail edges)
  ctx.strokeStyle = '#b8892a';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, boxW, boxH, 16);
  ctx.stroke();
  ctx.fillStyle = grad;
  ctx.fillRect(cx - 10, y + boxH - 3, 20, 5);
  ctx.beginPath();
  ctx.moveTo(cx - 12, y + boxH);
  ctx.lineTo(cx, y + boxH + TAIL);
  ctx.lineTo(cx + 12, y + boxH);
  ctx.stroke();
  // inner hairline
  ctx.strokeStyle = 'rgba(184, 137, 42, 0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 6, y + 6, boxW - 12, boxH - 12, 11);
  ctx.stroke();
  // text
  ctx.fillStyle = '#4a2f14';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, cx, y + PAD_Y + LINE_H * (i + 0.5) + 1));
}

export interface PrayerBubbleProps {
  /** Returns the current bubble state (read every frame; may be missing). */
  get: () => PrayerBubbleState | null | undefined;
  /** Height (m) of the bubble's bottom tip above the group origin. */
  height: number;
}

export function PrayerBubble({ get, height }: PrayerBubbleProps) {
  const sprite = useRef<THREE.Sprite>(null);
  const material = useRef<THREE.SpriteMaterial>(null);
  const drawn = useRef<number | null>(null);
  const getRef = useRef(get);
  useEffect(() => {
    getRef.current = get;
  }, [get]);

  const tex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    const redraw = (text: string) => {
      drawBubble(canvas, text);
      texture.needsUpdate = true;
    };
    return { texture, redraw };
  }, []);
  useEffect(() => () => tex.texture.dispose(), [tex]);

  useFrame(({ camera }) => {
    const sp = sprite.current;
    const mat = material.current;
    if (!sp || !mat) return;
    const s = getRef.current();
    const now = performance.now();
    if (!s || !isPrayerVisible(s, now) || s.lineId === null) {
      sp.visible = false;
      return;
    }
    if (drawn.current !== s.lineId) {
      drawn.current = s.lineId;
      tex.redraw(PRAYER_LINES[s.lineId]);
    }
    const age = now - s.shownAt;
    const fade = Math.min(1, age / FADE_IN_MS) * Math.min(1, (s.durationMs - age) / FADE_OUT_MS);
    mat.opacity = Math.max(0, fade);
    // projectionMatrix[0] = 1 / tan(half the horizontal view angle)
    const viewWidth = (2 * camera.position.distanceTo(sp.getWorldPosition(world))) / camera.projectionMatrix.elements[0];
    const k = Math.min(PX, (viewWidth * MAX_VIEW_SHARE) / CANVAS_W);
    sp.scale.set(CANVAS_W * k, CANVAS_H * k, 1);
    sp.position.y = height + (CANVAS_H * k) / 2 + Math.min(1, age / 1200) * 0.08;
    sp.visible = true;
  });

  return (
    <sprite ref={sprite} visible={false} renderOrder={12}>
      <spriteMaterial ref={material} map={tex.texture} transparent depthWrite={false} opacity={0} />
    </sprite>
  );
}
