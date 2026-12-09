/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/speech-bubble.tsx
 * @description Tiny, subtle speech bubble ("Chào cháu!") above an NPC when it answers the
 *              player's wave / greet. One canvas texture per distinct line, cached for the page
 *              and shared by every NPC; each bubble is a sprite driven imperatively from a mutable
 *              SpeechState (fade in, gentle rise, fade out) — no per-frame React state.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface SpeechState {
  text: string | null;
  /** performance.now() (ms) when shown */
  shownAt: number;
  durationMs: number;
}

export function createSpeechState(): SpeechState {
  return { text: null, shownAt: 0, durationMs: 0 };
}

export function say(s: SpeechState, text: string, durationMs = 1900): void {
  s.text = text;
  s.shownAt = performance.now();
  s.durationMs = durationMs;
}

const FONT = '500 30px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const CW = 320;
const CH = 84;
/** world units per canvas pixel */
const PX = 1 / 430;
const FADE_IN_MS = 220;
const FADE_OUT_MS = 500;

const textures = new Map<string, THREE.CanvasTexture>();

function textureFor(text: string): THREE.CanvasTexture {
  let tex = textures.get(text);
  if (tex) return tex;
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.font = FONT;
    const w = Math.min(CW - 8, Math.ceil(ctx.measureText(text).width) + 36);
    const h = 50;
    const x = (CW - w) / 2;
    const y = 4;
    ctx.fillStyle = 'rgba(255, 252, 244, 0.94)';
    ctx.strokeStyle = 'rgba(120, 90, 50, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 22);
    ctx.fill();
    ctx.stroke();
    // tail
    ctx.beginPath();
    ctx.moveTo(CW / 2 - 9, y + h - 1);
    ctx.lineTo(CW / 2, y + h + 14);
    ctx.lineTo(CW / 2 + 9, y + h - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c2a18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CW / 2, y + h / 2 + 1);
  }
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  textures.set(text, tex);
  return tex;
}

export interface SpeechBubbleProps {
  get: () => SpeechState | null | undefined;
  /** Height (m) of the tail tip above the group origin. */
  height: number;
}

export function SpeechBubble({ get, height }: SpeechBubbleProps) {
  const sprite = useRef<THREE.Sprite>(null);
  const material = useRef<THREE.SpriteMaterial>(null);
  const getRef = useRef(get);
  useEffect(() => {
    getRef.current = get;
  }, [get]);

  useFrame(() => {
    const sp = sprite.current;
    const mat = material.current;
    if (!sp || !mat) return;
    const s = getRef.current();
    const age = s ? performance.now() - s.shownAt : 0;
    if (!s || !s.text || age > s.durationMs) {
      sp.visible = false;
      return;
    }
    const tex = textureFor(s.text);
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    mat.opacity = Math.max(0, Math.min(1, age / FADE_IN_MS) * Math.min(1, (s.durationMs - age) / FADE_OUT_MS));
    sp.position.y = height + (CH * PX) / 2 + Math.min(1, age / 900) * 0.06;
    sp.visible = true;
  });

  return (
    <sprite ref={sprite} visible={false} scale={[CW * PX, CH * PX, 1]} renderOrder={12}>
      <spriteMaterial ref={material} transparent depthWrite={false} opacity={0} />
    </sprite>
  );
}
