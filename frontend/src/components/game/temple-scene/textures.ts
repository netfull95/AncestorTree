/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/textures.ts
 * @description Small canvas-generated textures (gate sign with Vietnamese text, painted fence
 *              panels, terracotta yard tiles). Generated locally — no remote fonts or images.
 * @version 1.0.0
 * @updated 2026-12-02
 */
'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { COLORS } from './layout-data';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function makeTexture(w: number, h: number, draw: Draw, repeat?: [number, number]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.magFilter = THREE.NearestFilter;
  }
  return tex;
}

function useDisposable(tex: THREE.Texture): THREE.Texture {
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Black sign board with gold border + gold Vietnamese text. */
export function useSignTexture(text: string): THREE.Texture {
  const tex = useMemo(
    () =>
      makeTexture(512, 96, (ctx, w, h) => {
        ctx.fillStyle = COLORS.ink;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = COLORS.goldDark;
        ctx.lineWidth = 6;
        ctx.strokeRect(5, 5, w - 10, h - 10);
        ctx.fillStyle = COLORS.gold;
        ctx.font = 'bold 50px "Times New Roman", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, w / 2, h / 2 + 3, w - 30);
      }),
    [text],
  );
  return useDisposable(tex);
}

export type PanelKind = 'village' | 'flowers' | 'hills' | 'waterfall';

/** Painted landscape panel on the front fence (sky / field / water bands + motif). */
export function usePanelTexture(kind: PanelKind): THREE.Texture {
  const tex = useMemo(
    () =>
      makeTexture(128, 64, (ctx, w, h) => {
        ctx.fillStyle = COLORS.stoneLight;
        ctx.fillRect(0, 0, w, h);
        const x0 = 5;
        const y0 = 5;
        const iw = w - 10;
        const ih = h - 10;
        ctx.fillStyle = '#6eaade';
        ctx.fillRect(x0, y0, iw, ih * 0.45);
        ctx.fillStyle = COLORS.grass;
        ctx.fillRect(x0, y0 + ih * 0.45, iw, ih * 0.2);
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(x0, y0 + ih * 0.65, iw, ih * 0.35);
        const disc = (x: number, y: number, r: number, c: string) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        };
        if (kind === 'waterfall') {
          ctx.fillStyle = '#bedcf0';
          ctx.fillRect(w / 2 - 8, y0 + 8, 16, ih - 8);
          disc(w - 20, y0 + 12, 8, COLORS.grassDark);
        } else if (kind === 'flowers') {
          for (let i = 0; i < 5; i++) disc(w - 20 - i * 10, y0 + 22 + (i % 2) * 6, 4, '#f4c028');
        } else if (kind === 'village') {
          disc(24, y0 + 16, 11, COLORS.grassDark);
          ctx.fillStyle = COLORS.tile;
          ctx.fillRect(48, y0 + 18, 30, 8);
          ctx.fillStyle = COLORS.cream;
          ctx.fillRect(50, y0 + 26, 26, 6);
        } else {
          for (let i = 0; i < 4; i++) disc(20 + i * 24, y0 + 20, 13, COLORS.grassDark);
        }
        ctx.strokeStyle = COLORS.stoneDark;
        ctx.lineWidth = 2;
        ctx.strokeRect(x0, y0, iw, ih);
      }),
    [kind],
  );
  return useDisposable(tex);
}

/** Terracotta square-tiled yard (one 2×2 tile cell; repeat over the yard). */
export function useYardTexture(repeat: [number, number]): THREE.Texture {
  const [rx, ry] = repeat;
  const tex = useMemo(
    () =>
      makeTexture(
        32,
        32,
        (ctx, w, h) => {
          const colors = [COLORS.brick, COLORS.brickLight, COLORS.brick, '#c86a4e'];
          for (let i = 0; i < 4; i++) {
            ctx.fillStyle = colors[i];
            ctx.fillRect((i % 2) * (w / 2), Math.floor(i / 2) * (h / 2), w / 2, h / 2);
          }
          ctx.fillStyle = COLORS.brickDark;
          ctx.fillRect(0, 0, w, 1);
          ctx.fillRect(0, h / 2, w, 1);
          ctx.fillRect(0, 0, 1, h);
          ctx.fillRect(w / 2, 0, 1, h);
        },
        [rx, ry],
      ),
    [rx, ry],
  );
  return useDisposable(tex);
}
