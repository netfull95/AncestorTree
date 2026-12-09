/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/souvenir/souvenir-room.tsx
 * @description 3D souvenir room (phòng lưu niệm) inside the kitchen building: framed photos on
 *              the walls (gallery API images as canvas textures, sepia placeholder frames
 *              otherwise), two lacquered display tables, the guestbook desk with an open
 *              lacquered book, a red runner and the hanging "PHÒNG LƯU NIỆM" sign.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import type { GameGalleryItem } from '@/types';
import { COLORS, KITCHEN, KITCHEN_DOORWAY, KITCHEN_INNER, SOUVENIR } from '../layout-data';
import { Block, BoxMinMax } from '../primitives';
import { useSignTexture } from '../textures';
import { isSafeImageUrl, loadGallery } from './souvenir-api';

const LACQUER = '#7a1e16';
const LACQUER_DARK = '#4e120e';
const WOOD = '#5a3a24';
const FRAME_DEPTH = 0.06;
const PLACEHOLDER_CAPTION = 'Ảnh tư liệu dòng họ';
const RUNNER_END_Z = KITCHEN_INNER.minZ + 1.2;

// ─── Frame placements (inner wall faces) ─────────────────────────────────────
interface FrameSlot {
  position: [number, number, number];
  rotationY: number;
  w: number;
  h: number;
}

function frameSlots(): FrameSlot[] {
  const r = KITCHEN_INNER;
  const slots: FrameSlot[] = [];
  // north wall: 8 frames facing south (+Z)
  for (let i = 0; i < 8; i++) {
    slots.push({ position: [r.minX + 1.1 + i * 2.15, 1.85, r.minZ + FRAME_DEPTH / 2], rotationY: 0, w: 1.3, h: 1.0 });
  }
  // south wall: 4 frames facing north (−Z), west of the doorway
  for (const x of [-8.1, -5.6, -3.1, -0.6]) {
    slots.push({ position: [x, 1.85, r.maxZ - FRAME_DEPTH / 2], rotationY: Math.PI, w: 1.1, h: 0.85 });
  }
  // west wall: large clan picture facing east; east wall: frame above the guestbook desk
  slots.push({ position: [r.minX + FRAME_DEPTH / 2, 1.95, (r.minZ + r.maxZ) / 2], rotationY: Math.PI / 2, w: 1.8, h: 1.3 });
  slots.push({ position: [r.maxX - FRAME_DEPTH / 2, 2.1, SOUVENIR.desk.z], rotationY: -Math.PI / 2, w: 1.0, h: 0.8 });
  return slots;
}
const FRAME_SLOTS = frameSlots();

// ─── Canvas textures ─────────────────────────────────────────────────────────
const TEX_W = 256;

function drawCaption(ctx: CanvasRenderingContext2D, text: string, w: number, h: number) {
  ctx.fillStyle = '#3a2a1e';
  ctx.font = '600 15px "Times New Roman", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h - 17, w - 24);
}

/** Sepia "archival photo" placeholder: hills, rice field and a temple roof silhouette. */
function drawPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#e9d9b8');
  g.addColorStop(1, '#c9ad80');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#b39468';
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.62);
  for (let i = 0; i <= 6; i++) {
    const px = x + (w * i) / 6;
    const py = y + h * (0.45 + 0.12 * Math.sin(seed * 1.7 + i * 1.3));
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(x, y + h * 0.78, w, h * 0.22);
  // temple roof silhouette with upturned corners
  const cx = x + w * (0.35 + 0.3 * ((seed * 37) % 10) / 10);
  const by = y + h * 0.74;
  ctx.fillStyle = '#5e4630';
  ctx.fillRect(cx - w * 0.14, by - h * 0.14, w * 0.28, h * 0.14);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.24, by - h * 0.12);
  ctx.quadraticCurveTo(cx - w * 0.2, by - h * 0.17, cx - w * 0.12, by - h * 0.26);
  ctx.lineTo(cx + w * 0.12, by - h * 0.26);
  ctx.quadraticCurveTo(cx + w * 0.2, by - h * 0.17, cx + w * 0.24, by - h * 0.12);
  ctx.closePath();
  ctx.fill();
  // vignette
  const v = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.25, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(60,40,20,0.35)');
  ctx.fillStyle = v;
  ctx.fillRect(x, y, w, h);
}

/** Flag a canvas texture for re-upload after redrawing its canvas. */
function markDirty(t: THREE.Texture) {
  t.needsUpdate = true;
}

/** Cover-fit an image into the photo area. */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/**
 * Photo-with-matte texture for one frame. Starts as a placeholder; if `item` is given, the image
 * is loaded with CORS and redrawn on success (failures keep the placeholder — no tainted canvas).
 */
function usePhotoTexture(aspect: number, seed: number, item: GameGalleryItem | null): THREE.CanvasTexture {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = TEX_W;
    canvas.height = Math.round(TEX_W / aspect);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [aspect]);

  useEffect(() => {
    const canvas = tex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const pad = 12;
    const area = { x: pad, y: pad, w: w - pad * 2, h: h - pad * 2 - 26 };
    const paint = (img: HTMLImageElement | null) => {
      ctx.fillStyle = '#f2e8d2';
      ctx.fillRect(0, 0, w, h);
      if (img) drawCover(ctx, img, area.x, area.y, area.w, area.h);
      else drawPlaceholder(ctx, area.x, area.y, area.w, area.h, seed);
      ctx.strokeStyle = '#a88a5c';
      ctx.lineWidth = 2;
      ctx.strokeRect(area.x - 1, area.y - 1, area.w + 2, area.h + 2);
      drawCaption(ctx, img && item ? item.caption : PLACEHOLDER_CAPTION, w, h);
      markDirty(tex);
    };
    paint(null);
    if (!item || !isSafeImageUrl(item.url)) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled || !img.naturalWidth) return;
      try {
        paint(img);
      } catch {
        paint(null); // tainted / decode failure → keep the placeholder
      }
    };
    img.src = item.url;
    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [tex, seed, item]);

  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

function PhotoFrame({ slot, seed, item }: { slot: FrameSlot; seed: number; item: GameGalleryItem | null }) {
  const tex = usePhotoTexture(slot.w / slot.h, seed, item);
  return (
    <group position={slot.position} rotation={[0, slot.rotationY, 0]}>
      <Block position={[0, 0, 0]} size={[slot.w + 0.12, slot.h + 0.12, FRAME_DEPTH]} color={LACQUER_DARK} castShadow={false} />
      <Block position={[0, 0, 0.004]} size={[slot.w + 0.04, slot.h + 0.04, FRAME_DEPTH]} color={COLORS.goldDark} castShadow={false} />
      <mesh position={[0, 0, FRAME_DEPTH / 2 + 0.006]}>
        <planeGeometry args={[slot.w, slot.h]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </group>
  );
}

// ─── Furniture ───────────────────────────────────────────────────────────────
function DisplayTable({ x, z, hx, hz, seed }: { x: number; z: number; hx: number; hz: number; seed: number }) {
  const top = 0.82;
  const legs: [number, number][] = [
    [-hx + 0.1, -hz + 0.1],
    [hx - 0.1, -hz + 0.1],
    [-hx + 0.1, hz - 0.1],
    [hx - 0.1, hz - 0.1],
  ];
  return (
    <group position={[x, 0, z]}>
      <Block position={[0, top - 0.04, 0]} size={[hx * 2, 0.08, hz * 2]} color={LACQUER} />
      <Block position={[0, top - 0.12, 0]} size={[hx * 2 - 0.1, 0.08, hz * 2 - 0.1]} color={COLORS.goldDark} castShadow={false} />
      {legs.map(([lx, lz]) => (
        <Block key={`${lx}${lz}`} position={[lx, (top - 0.08) / 2, lz]} size={[0.08, top - 0.08, 0.08]} color={LACQUER_DARK} />
      ))}
      {/* glass-less display: two standing photos, a blue-white vase, a rolled scroll */}
      <group position={[-hx * 0.45, top, -0.05]} rotation={[-0.15, 0.2, 0]}>
        <StandingPhoto seed={seed + 11} />
      </group>
      <group position={[hx * 0.05, top, -0.12]} rotation={[-0.15, -0.15, 0]}>
        <StandingPhoto seed={seed + 23} />
      </group>
      <mesh position={[hx * 0.62, top + 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.11, 0.4, 7]} />
        <meshStandardMaterial color={COLORS.potBlue} flatShading />
      </mesh>
      <mesh position={[hx * 0.62, top + 0.43, 0]}>
        <cylinderGeometry args={[0.05, 0.04, 0.06, 7]} />
        <meshStandardMaterial color={COLORS.white} flatShading />
      </mesh>
      <mesh position={[0, top + 0.04, hz * 0.55]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.6, 6]} />
        <meshStandardMaterial color={COLORS.cream} flatShading />
      </mesh>
    </group>
  );
}

function StandingPhoto({ seed }: { seed: number }) {
  const tex = usePhotoTexture(0.8, seed, null);
  return (
    <group>
      <Block position={[0, 0.2, 0]} size={[0.34, 0.42, 0.03]} color={LACQUER_DARK} castShadow={false} />
      <mesh position={[0, 0.2, 0.017]}>
        <planeGeometry args={[0.28, 0.35]} />
        <meshStandardMaterial map={tex} />
      </mesh>
    </group>
  );
}

function GuestbookDesk() {
  const { x, z, hx, hz } = SOUVENIR.desk;
  const top = 0.78;
  return (
    <group position={[x, 0, z]}>
      {/* dark wood desk with closed sides */}
      <Block position={[0, top - 0.04, 0]} size={[hx * 2, 0.08, hz * 2]} color={WOOD} />
      <Block position={[0, (top - 0.08) / 2, -hz + 0.05]} size={[hx * 2 - 0.06, top - 0.08, 0.08]} color={LACQUER_DARK} />
      <Block position={[0, (top - 0.08) / 2, hz - 0.05]} size={[hx * 2 - 0.06, top - 0.08, 0.08]} color={LACQUER_DARK} />
      <Block position={[0.05, 0.4, 0]} size={[hx * 2 - 0.2, 0.5, hz * 2 - 0.1]} color={LACQUER} castShadow={false} />
      {/* open lacquered guestbook facing the visitor (−X) */}
      <group position={[-0.02, top, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <Block position={[-0.17, 0.02, 0]} size={[0.34, 0.04, 0.46]} color={LACQUER} castShadow={false} />
        <Block position={[0.17, 0.02, 0]} size={[0.34, 0.04, 0.46]} color={LACQUER} castShadow={false} />
        <mesh position={[-0.16, 0.05, 0]} rotation={[0, 0, 0.06]}>
          <boxGeometry args={[0.3, 0.025, 0.42]} />
          <meshStandardMaterial color="#f4ecd8" flatShading />
        </mesh>
        <mesh position={[0.16, 0.05, 0]} rotation={[0, 0, -0.06]}>
          <boxGeometry args={[0.3, 0.025, 0.42]} />
          <meshStandardMaterial color="#f4ecd8" flatShading />
        </mesh>
        <Block position={[0, 0.045, 0]} size={[0.02, 0.05, 0.47]} color={COLORS.gold} castShadow={false} />
        {/* writing lines */}
        {[-0.12, -0.06, 0, 0.06, 0.12].map((lz) => (
          <Block key={lz} position={[0.16, 0.066, lz]} size={[0.22, 0.004, 0.008]} color="#8a7a66" castShadow={false} />
        ))}
      </group>
      {/* brush pot + brush, small oil lamp */}
      <mesh position={[0.1, top + 0.08, hz - 0.2]}>
        <cylinderGeometry args={[0.05, 0.05, 0.16, 7]} />
        <meshStandardMaterial color={COLORS.potBlue} flatShading />
      </mesh>
      <Block position={[0.1, top + 0.2, hz - 0.2]} size={[0.015, 0.22, 0.015]} color={COLORS.ink} castShadow={false} />
      <mesh position={[0.05, top + 0.06, -hz + 0.18]}>
        <cylinderGeometry args={[0.06, 0.08, 0.12, 7]} />
        <meshStandardMaterial color={COLORS.gold} flatShading />
      </mesh>
      <mesh position={[0.05, top + 0.16, -hz + 0.18]}>
        <coneGeometry args={[0.025, 0.07, 5]} />
        <meshStandardMaterial color="#ffb040" emissive="#ff9a20" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

function SignBoard({ text, width }: { text: string; width: number }) {
  const sign = useSignTexture(text);
  const h = width * (96 / 512);
  return (
    <group>
      <Block position={[0, 0, -0.03]} size={[width + 0.1, h + 0.1, 0.05]} color={LACQUER_DARK} castShadow={false} />
      <mesh>
        <planeGeometry args={[width, h]} />
        <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

// ─── Room ────────────────────────────────────────────────────────────────────
export function SouvenirRoom({ canViewGallery }: { canViewGallery: boolean }) {
  const [items, setItems] = useState<GameGalleryItem[]>([]);

  useEffect(() => {
    if (!canViewGallery) return;
    let alive = true;
    loadGallery().then((list) => {
      if (alive) setItems(list);
    });
    return () => {
      alive = false;
    };
  }, [canViewGallery]);

  const r = KITCHEN_INNER;
  const d = KITCHEN_DOORWAY;
  const runnerZ0 = r.maxZ - 0.05;
  return (
    <group>
      {FRAME_SLOTS.map((slot, i) => (
        <PhotoFrame key={i} slot={slot} seed={i + 1} item={canViewGallery ? items[i] ?? null : null} />
      ))}
      {SOUVENIR.tables.map((t, i) => (
        <DisplayTable key={i} x={t.x} z={t.z} hx={t.hx} hz={t.hz} seed={40 + i * 7} />
      ))}
      <GuestbookDesk />
      {/* red runner from the doorway into the room */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[d.x, 0.018, (runnerZ0 + RUNNER_END_Z) / 2]} receiveShadow>
        <planeGeometry args={[1.0, runnerZ0 - RUNNER_END_Z]} />
        <meshStandardMaterial color="#9a2a20" />
      </mesh>
      {/* hanging sign above the doorway (outside) */}
      <group position={[d.x, 2.95, KITCHEN.maxZ + 0.16]}>
        {[-0.85, 0.85].map((dx) => (
          <BoxMinMax key={dx} min={[dx - 0.012, 0.2, -0.012]} max={[dx + 0.012, 0.42, 0.012]} color={COLORS.ink} castShadow={false} />
        ))}
        <SignBoard text="PHÒNG LƯU NIỆM" width={2.0} />
      </group>
      {/* small plaque above the guestbook desk frame */}
      <group position={[r.maxX - 0.02, 2.75, SOUVENIR.desk.z]} rotation={[0, -Math.PI / 2, 0]}>
        <SignBoard text="SỔ LƯU BÚT" width={0.9} />
      </group>
    </group>
  );
}
