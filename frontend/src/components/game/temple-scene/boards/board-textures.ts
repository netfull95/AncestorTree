/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/boards/board-textures.ts
 * @description Canvas-generated textures for the notice board (pinned papers + title) and the
 *              gilded honor board. Local system serif fonts only — no remote fonts / images.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { COLORS } from '../layout-data';

const SERIF = '"Times New Roman", Georgia, "Noto Serif", serif';

function makeTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function useDisposable(tex: THREE.Texture): THREE.Texture {
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Deterministic pseudo-random so the board looks the same every render. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Cork-brown board with a title strip and a few pinned papers / photos. 512×320 (1.6:1). */
export function useNoticeBoardTexture(): THREE.Texture {
  const tex = useMemo(
    () =>
      makeTexture(512, 320, (ctx) => {
        const rand = rng(7);
        ctx.fillStyle = '#8a6440';
        ctx.fillRect(0, 0, 512, 320);
        // cork speckles
        for (let i = 0; i < 260; i++) {
          ctx.fillStyle = rand() > 0.5 ? '#7a5636' : '#9c7450';
          ctx.fillRect(rand() * 512, 56 + rand() * 264, 3, 3);
        }
        // title strip
        ctx.fillStyle = COLORS.door;
        ctx.fillRect(0, 0, 512, 56);
        ctx.fillStyle = COLORS.gold;
        ctx.fillRect(0, 52, 512, 4);
        ctx.font = `bold 38px ${SERIF}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BẢNG TIN DÒNG HỌ', 256, 29, 480);

        // pinned papers: [x, y, w, h, tilt, kind]
        const papers: [number, number, number, number, number, 'text' | 'photo'][] = [
          [22, 74, 140, 112, -0.05, 'text'],
          [184, 70, 128, 100, 0.04, 'photo'],
          [334, 78, 154, 120, -0.03, 'text'],
          [36, 200, 120, 100, 0.05, 'photo'],
          [180, 190, 150, 116, -0.02, 'text'],
          [352, 214, 128, 92, 0.06, 'photo'],
        ];
        for (const [x, y, w, h, tilt, kind] of papers) {
          ctx.save();
          ctx.translate(x + w / 2, y + h / 2);
          ctx.rotate(tilt);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
          ctx.fillStyle = kind === 'photo' ? '#f4f1ea' : '#f7efd8';
          ctx.fillRect(-w / 2, -h / 2, w, h);
          if (kind === 'photo') {
            ctx.fillStyle = '#7fb2d8';
            ctx.fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 26);
            ctx.fillStyle = COLORS.grass;
            ctx.fillRect(-w / 2 + 8, -h / 2 + 8 + (h - 26) * 0.6, w - 16, (h - 26) * 0.4);
            ctx.fillStyle = COLORS.tile;
            ctx.fillRect(-12, -h / 2 + 8 + (h - 26) * 0.38, 30, 10);
          } else {
            ctx.fillStyle = '#5a4636';
            ctx.fillRect(-w / 2 + 10, -h / 2 + 12, w * 0.55, 6);
            for (let l = 0; l < 6; l++) {
              const lw = (w - 20) * (0.6 + rand() * 0.4);
              ctx.fillStyle = '#9a8a78';
              ctx.fillRect(-w / 2 + 10, -h / 2 + 28 + l * 13, lw, 3);
            }
          }
          // pin
          ctx.fillStyle = kind === 'photo' ? '#2f6fb8' : '#c0322a';
          ctx.beginPath();
          ctx.arc(0, -h / 2 + 6, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // wooden frame
        ctx.strokeStyle = '#4e3220';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, 502, 310);
      }),
    [],
  );
  return useDisposable(tex);
}

/** Gilded honor board: red lacquer frame, gold field, red title + engraved name rows. 512×384. */
export function useHonorBoardTexture(): THREE.Texture {
  const tex = useMemo(
    () =>
      makeTexture(512, 384, (ctx) => {
        // gold field with a soft vertical sheen
        const grad = ctx.createLinearGradient(0, 0, 512, 0);
        grad.addColorStop(0, '#c9962a');
        grad.addColorStop(0.45, '#f2cd5c');
        grad.addColorStop(1, '#c9962a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 384);
        // lacquer frame + inner gold line
        ctx.strokeStyle = COLORS.door;
        ctx.lineWidth = 22;
        ctx.strokeRect(11, 11, 490, 362);
        ctx.strokeStyle = COLORS.goldDark;
        ctx.lineWidth = 3;
        ctx.strokeRect(30, 30, 452, 324);
        // title
        ctx.fillStyle = COLORS.door;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `bold 58px ${SERIF}`;
        ctx.fillText('BẢNG VÀNG', 256, 82, 420);
        ctx.font = `italic 24px ${SERIF}`;
        ctx.fillStyle = COLORS.doorDark;
        ctx.fillText('Vinh danh con cháu họ Phan', 256, 128, 420);
        // divider with a diamond
        ctx.fillStyle = COLORS.door;
        ctx.fillRect(110, 152, 292, 3);
        ctx.save();
        ctx.translate(256, 153);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
        // engraved name rows (two columns)
        ctx.fillStyle = 'rgba(110, 36, 28, 0.55)';
        for (let row = 0; row < 6; row++) {
          const y = 182 + row * 26;
          ctx.fillRect(64, y, 160 - (row % 3) * 18, 6);
          ctx.fillRect(288, y, 150 - ((row + 1) % 3) * 16, 6);
        }
      }),
    [],
  );
  return useDisposable(tex);
}
