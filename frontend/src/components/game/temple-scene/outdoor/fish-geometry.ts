/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/fish-geometry.ts
 * @description Builds one mesh per species (lofted body, fins, eyes, barbels) with a painted skin and a
 *              swimming bend in the vertex shader. A fish is 1 unit long, head towards +Z.
 * @version 1.0.0
 * @updated 2027-01-01
 */
import * as THREE from 'three';
import type { FishId } from '@/lib/game-local-fishing';
import { FISH_SHAPES, bodyAt, bodyEnd, type FishShape, type Pt } from './fish-shapes';

const RINGS = 30;
const SEGMENTS = 18;
const SKIN_W = 256;
const SKIN_H = 128;
/** The skin covers u < BODY_U; the strip beyond it holds fin rays and, at the very bottom, plain white. */
const BODY_U = 0.9;
const FIN_U = 0.96;
const WHITE = new THREE.Color('#ffffff');

interface Parts { position: number[]; uv: number[]; color: number[]; index: number[] }

function push(parts: Parts, x: number, y: number, z: number, u: number, v: number, c: THREE.Color) {
  parts.position.push(x, y, z); parts.uv.push(u, v); parts.color.push(c.r, c.g, c.b);
  return parts.position.length / 3 - 1;
}
function addBody(parts: Parts, shape: FishShape) {
  const end = bodyEnd(shape), first = parts.position.length / 3;
  for (let i = 0; i <= RINGS; i++) {
    const s = i / RINGS, t = end * s ** 1.5; // more rings round the head
    const { top, bottom, half } = bodyAt(shape, t);
    for (let j = 0; j <= SEGMENTS; j++) {
      const angle = -Math.PI / 2 + j / SEGMENTS * Math.PI * 2, sin = Math.sin(angle);
      const rise = Math.sign(sin) * Math.abs(sin) ** (shape.flat ? 1.7 : 1);
      push(parts, Math.cos(angle) * half, rise * (rise > 0 ? top : bottom), 0.5 - t, t / end * BODY_U, 1 - Math.abs(1 - j / SEGMENTS * 2), WHITE);
      if (i && j) {
        const d = first + i * (SEGMENTS + 1) + j, b = d - SEGMENTS - 1;
        parts.index.push(b - 1, d - 1, b, b, d - 1, d);
      }
    }
  }
}
/** Fin outline → triangles; `place` puts an outline point into the model, rays run across `along`. */
function addFin(parts: Parts, outline: readonly Pt[], color: THREE.Color, along: 0 | 1, place: (p: Pt) => [number, number, number]) {
  const first = parts.position.length / 3, values = outline.map(p => p[along]);
  const min = Math.min(...values), span = Math.max(...values) - min;
  for (const p of outline) push(parts, ...place(p), FIN_U, 0.1 + (p[along] - min) / span * 0.88, color);
  const faces = THREE.ShapeUtils.triangulateShape(outline.map(([t, y]) => new THREE.Vector2(t, y)), []);
  for (const face of faces) parts.index.push(...face.map(i => first + i));
}
function addSolid(parts: Parts, geometry: THREE.BufferGeometry, color: THREE.Color) {
  const p = geometry.getAttribute('position'), first = parts.position.length / 3;
  for (let i = 0; i < p.count; i++) push(parts, p.getX(i), p.getY(i), p.getZ(i), FIN_U, 0.02, color);
  parts.index.push(...Array.from(geometry.index!.array, i => first + i));
  geometry.dispose();
}
export function buildFishGeometry(shape: FishShape): THREE.BufferGeometry {
  const parts: Parts = { position: [], uv: [], color: [], index: [] };
  const fin = new THREE.Color(shape.fin);
  addBody(parts, shape);
  shape.fins.forEach((outline, i) => addFin(parts, outline, fin, i === shape.fins.length - 1 && !shape.flat ? 1 : 0, ([t, y]) => [0, y, 0.5 - t]));
  const ball = (x: number, y: number, z: number, r: number, color: string) =>
    addSolid(parts, new THREE.SphereGeometry(r, 10, 8).translate(x, y, z), new THREE.Color(color));
  for (const side of [-1, 1]) {
    for (const { t, y, length, droop } of shape.pairs) {
      const root = bodyAt(shape, t).half * 0.8;
      // Leaf shape: x = distance along the fin, y = its width towards the tail
      const leaf: Pt[] = [[0, -0.2], [0.45, -0.16], [0.85, 0.1], [1, 0.45], [0.84, 0.75], [0.4, 0.62], [0, 0.25]];
      addFin(parts, leaf, fin, 1, ([out, back]) => [side * (root + out * length * (1 - droop * 0.75)), y - out * length * droop, 0.5 - t - (back + out * 0.55) * length]);
    }
    const { t, y, r } = shape.eye, { top, bottom, half } = bodyAt(shape, t);
    const limit = y > 0 ? top : bottom;
    const x = shape.flat ? 0.045 : half * Math.sqrt(Math.max(0, 1 - (y / limit) ** 2));
    const up = shape.flat ? r * 0.4 : 0;
    ball(side * (x - r * 0.25), y, 0.5 - t, r, '#f6e3a6');
    ball(side * (x + r * 0.3), y + up, 0.5 - t + r * 0.12, r * 0.72, '#15181c');
    ball(side * (x + r * 0.9), y + up + r * 0.34, 0.5 - t + r * 0.34, r * 0.2, '#ffffff');
    shape.barbels?.forEach((length, i) => {
      const from = 0.02 + i * 0.012, mouth = bodyAt(shape, from);
      const whisker = new THREE.CylinderGeometry(0.0015, 0.0055, length, 4).translate(0, length / 2, 0)
        .rotateZ(-side * (1.9 - i * 0.35)).rotateY(-side * (0.35 - i * 0.4)).translate(side * mouth.half * 0.8, -mouth.bottom * 0.4, 0.5 - from);
      addSolid(parts, whisker, new THREE.Color(shape.back));
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(parts.position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(parts.uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(parts.color, 3));
  geometry.setIndex(parts.index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Nose on the left, back at the top. */
function paintSkin(ctx: CanvasRenderingContext2D, shape: FishShape) {
  const w = SKIN_W * BODY_U, h = SKIN_H;
  const skin = ctx.createLinearGradient(0, 0, 0, h);
  const split = shape.pattern === 'gills' || shape.flat; // sharks and rays: clear-cut white belly
  skin.addColorStop(0, shape.back);
  skin.addColorStop(split ? 0.3 : 0.2, split ? shape.side : shape.back);
  skin.addColorStop(split ? 0.5 : 0.45, shape.side);
  skin.addColorStop(split ? 0.56 : 0.8, shape.belly);
  ctx.fillStyle = skin; ctx.fillRect(0, 0, SKIN_W * 0.93, h);
  const gill = w * (shape.pattern === 'blotches' || !shape.scales ? 0.24 : 0.25);

  if (shape.scales) {
    const size = shape.scales, rows = Math.ceil(h * 0.92 / (size * 0.62));
    for (let row = 1; row < rows; row++) for (let x = gill + size * (row % 2 ? 0.2 : 0.7); x < w; x += size) {
      const y = row * size * 0.62, strength = y < h * 0.7 ? 1 : 0.45;
      ctx.beginPath(); ctx.arc(x - size * 0.55, y, size * 0.55, -1.25, 1.25);
      ctx.strokeStyle = shape.back; ctx.globalAlpha = 0.5 * strength; ctx.lineWidth = Math.max(1, size * 0.13); ctx.stroke();
      ctx.beginPath(); ctx.arc(x - size * 0.75, y, size * 0.45, -0.9, 0.9);
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.32 * strength; ctx.lineWidth = Math.max(1, size * 0.16); ctx.stroke();
    }
  }
  const ink = '#1c2220';
  ctx.globalAlpha = 1;
  if (shape.pattern === 'bars') for (let i = 0; i < 9; i++) {
    const x = gill + 8 + i * (w - gill - 14) / 8.4, bar = ctx.createLinearGradient(0, 0, 0, h * 0.8);
    bar.addColorStop(0, 'rgba(35,42,52,0.75)'); bar.addColorStop(0.7, 'rgba(35,42,52,0.5)'); bar.addColorStop(1, 'rgba(35,42,52,0)');
    ctx.fillStyle = bar; ctx.fillRect(x - 4.5, 0, 9, h * 0.8);
  }
  if (shape.pattern === 'blotches') for (let i = 0; i < 9; i++) for (const row of [0, 1]) {
    ctx.globalAlpha = 0.55; ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(gill + 12 + i * 20 + row * 10, h * (row ? 0.66 : 0.36), 8 - row * 2, 13 - row * 2, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  if (shape.pattern === 'spots') for (let i = 0; i < 34; i++) {
    ctx.globalAlpha = 0.8; ctx.fillStyle = '#d9cdf0';
    ctx.beginPath(); ctx.arc(w * (0.05 + (i * 0.618 % 1) * 0.5), h * (0.06 + (i * 0.325 % 1) * 0.4), 1.6 + i % 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = ink;
  if (shape.pattern === 'gills') {
    ctx.globalAlpha = 0.6; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(w * 0.22 + i * 7, h * 0.36); ctx.quadraticCurveTo(w * 0.22 + i * 7 - 4, h * 0.48, w * 0.22 + i * 7, h * 0.6); ctx.stroke(); }
  } else if (!shape.flat) {
    // gill cover, and a soft shade behind it that sets the head off
    const shade = ctx.createLinearGradient(gill - 2, 0, gill + 12, 0);
    shade.addColorStop(0, 'rgba(28,34,32,0.38)'); shade.addColorStop(1, 'rgba(28,34,32,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = shade; ctx.fillRect(gill - 2, h * 0.18, 14, h * 0.66);
    ctx.globalAlpha = 0.65; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(gill - 16, h * 0.52, 15, h * 0.33, 0, -1.3, 1.3); ctx.stroke();
  }
  if (!shape.flat) {
    ctx.globalAlpha = 0.75; ctx.lineWidth = 2.4; // mouth
    ctx.beginPath(); ctx.moveTo(0, h * 0.55); ctx.quadraticCurveTo(w * 0.05, h * 0.56, w * 0.085, h * 0.66); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(SKIN_W * 0.93, 0, SKIN_W, h);
  ctx.fillStyle = '#b9b3a8'; // fin rays, above the plain white end
  for (let y = 0; y < h * 0.9; y += 9) ctx.fillRect(SKIN_W * 0.93, y, SKIN_W, 3);
}

const cache = new Map<FishId, { geometry: THREE.BufferGeometry; skin: THREE.CanvasTexture }>();
/** Shared by every fish of a species and kept for the whole visit: 12 small meshes at most. */
export function fishAssets(species: FishId) {
  let assets = cache.get(species);
  if (!assets) {
    const canvas = document.createElement('canvas');
    canvas.width = SKIN_W; canvas.height = SKIN_H;
    paintSkin(canvas.getContext('2d')!, FISH_SHAPES[species]);
    const skin = new THREE.CanvasTexture(canvas);
    skin.colorSpace = THREE.SRGBColorSpace; skin.anisotropy = 4;
    assets = { geometry: buildFishGeometry(FISH_SHAPES[species]), skin };
    cache.set(species, assets);
  }
  return assets;
}

/** The body swings more towards the tail; a ray beats its wings instead. */
export function createFishMaterial(species: FishId) {
  const { flat = false, glow } = FISH_SHAPES[species];
  const swim = { time: { value: 0 }, amount: { value: 1 } };
  const material = new THREE.MeshStandardMaterial({ map: fishAssets(species).skin, vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.08, emissive: glow ?? '#000000' });
  material.onBeforeCompile = shader => {
    shader.uniforms.uSwimTime = swim.time; shader.uniforms.uSwimAmount = swim.amount;
    shader.vertexShader = `uniform float uSwimTime;\nuniform float uSwimAmount;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${flat ? 'transformed.y += sin(uSwimTime * 0.5 - abs(position.x) * 4.0) * abs(position.x) * 0.45 * uSwimAmount;'
    : 'float swimT = 0.5 - position.z; transformed.x += sin(uSwimTime - swimT * 5.0) * 0.13 * swimT * swimT * uSwimAmount;'}`);
  };
  material.customProgramCacheKey = () => `fish-${flat}`;
  return { material, swim };
}
