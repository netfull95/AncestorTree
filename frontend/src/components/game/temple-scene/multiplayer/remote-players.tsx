/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/multiplayer/remote-players.tsx
 * @description Renders other players from the multiplayer store: smoothed transforms driven in
 *              useFrame (no per-frame React state), name tag + chat bubble as canvas-texture
 *              sprites (system fonts, works offline, no font fetching); prayer bubble (vái / quỳ
 *              lạy) via the shared <PrayerBubble>, the chat bubble moves up while it is shown.
 * @version 1.2.0
 * @updated 2027-01-01
 */
'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CharacterModel } from '../../character-model';
import { ActivityProp } from '../outdoor/outdoor-scene';
import {
  AGE_PROPORTIONS,
  characterLookKey,
  normalizeCharacterConfig,
  type CharacterConfig,
  type PlayerAction,
} from '../../character-config';
import type { RemotePlayersStore } from './use-multiplayer';
import { PrayerBubble, isPrayerVisible } from '../ritual/prayer-bubble';

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
/** World units per canvas pixel for the tag sprites */
const PX = 1 / 200;
const POS_RATE = 10;
const ROT_RATE = 12;
const SNAP_DIST = 6;
const ROSTER_POLL_S = 0.25;

interface RosterEntry {
  id: string;
  name: string;
  config: CharacterConfig;
}

/** Full look key (hair, garments, headwear, accessories…) so remote look changes re-render. */
function configKey(c: CharacterConfig): string {
  return characterLookKey(normalizeCharacterConfig(c));
}

/** Re-renders only when players join / leave / change name or look (polled at 4 Hz). */
export function RemotePlayers({ store }: { store: RefObject<RemotePlayersStore> }) {
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const sig = useRef('');
  const acc = useRef(0);

  useFrame((_, delta) => {
    acc.current += delta;
    if (acc.current < ROSTER_POLL_S) return;
    acc.current = 0;
    const map = store.current;
    if (!map) return;
    let next = '';
    for (const s of map.values()) next += `${s.id}:${s.name}:${configKey(s.config)};`;
    if (next === sig.current) return;
    sig.current = next;
    setRoster([...map.values()].map((s) => ({ id: s.id, name: s.name, config: s.config })));
  });

  return (
    <>
      {roster.map((p) => (
        <RemotePlayer key={p.id} id={p.id} name={p.name} config={p.config} store={store} />
      ))}
    </>
  );
}

function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function RemotePlayer({
  id,
  name,
  config,
  store,
}: RosterEntry & { store: RefObject<RemotePlayersStore> }) {
  const group = useRef<THREE.Group>(null);
  const bubbleRef = useRef<THREE.Sprite>(null);
  const placed = useRef(false);
  const bubbleText = useRef('');
  const [pose, setPose] = useState<{ moving: boolean; action: PlayerAction; speed: number }>({
    moving: false,
    action: 'none',
    speed: 1,
  });
  const poseRef = useRef(pose);

  const headY = AGE_PROPORTIONS[config.age].height;
  const nameTag = useNameTag(name);
  const bubble = useBubbleCanvas();

  useFrame((_, rawDelta) => {
    const g = group.current;
    const snap = store.current?.get(id);
    if (!g || !snap) return;
    const delta = Math.min(rawDelta, 0.1);
    if (!placed.current || Math.hypot(snap.x - g.position.x, snap.z - g.position.z) > SNAP_DIST) {
      g.position.set(snap.x, snap.y, snap.z);
      g.rotation.y = snap.rotY;
      placed.current = true;
      g.visible = true;
    } else {
      const k = 1 - Math.exp(-delta * POS_RATE);
      g.position.x += (snap.x - g.position.x) * k;
      g.position.y += (snap.y - g.position.y) * k;
      g.position.z += (snap.z - g.position.z) * k;
      g.rotation.y += shortestAngle(g.rotation.y, snap.rotY) * (1 - Math.exp(-delta * ROT_RATE));
    }

    // Discrete pose changes are rare → cheap React update only when they change.
    const p = poseRef.current;
    const speed = Math.round(snap.speed * 4) / 4;
    if (p.moving !== snap.moving || p.action !== snap.action || p.speed !== speed) {
      poseRef.current = { moving: snap.moving, action: snap.action, speed };
      setPose(poseRef.current);
    }

    // Chat bubble
    const sprite = bubbleRef.current;
    if (!sprite) return;
    const text = snap.bubble && snap.bubble.until > Date.now() ? snap.bubble.text : '';
    if (text !== bubbleText.current) {
      bubbleText.current = text;
      if (text) {
        const { w, h } = bubble.draw(text);
        sprite.scale.set(w * PX, h * PX, 1);
      }
    }
    sprite.visible = !!text;
    // keep the chat bubble clear of the prayer bubble
    sprite.position.y = headY + 0.72 + (isPrayerVisible(snap.prayer) ? 0.75 : 0);
  });

  return (
    <group ref={group} visible={false}>
      <CharacterModel config={config} moving={pose.moving} speed={pose.speed} action={pose.action} />
      <ActivityProp action={pose.action} age={config.age} />
      <sprite position={[0, headY + 0.28, 0]} scale={[nameTag.w * PX, nameTag.h * PX, 1]} renderOrder={10}>
        <spriteMaterial map={nameTag.texture} transparent depthWrite={false} />
      </sprite>
      <sprite ref={bubbleRef} position={[0, headY + 0.72, 0]} visible={false} renderOrder={11}>
        <spriteMaterial map={bubble.texture} transparent depthWrite={false} />
      </sprite>
      <PrayerBubble get={() => store.current?.get(id)?.prayer} height={pose.action === 'quy-lay' ? headY * 0.62 + 0.45 : headY + 0.45} />
    </group>
  );
}

// ─── Canvas-texture helpers ─────────────────────────────────────────────────

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

/** Name pill drawn once per name. */
function useNameTag(name: string): { texture: THREE.CanvasTexture; w: number; h: number } {
  const tag = useMemo(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = `600 30px ${FONT_STACK}`;
    let w = 160;
    const h = 48;
    if (ctx) {
      ctx.font = font;
      w = Math.min(512, Math.ceil(ctx.measureText(name).width) + 32);
    }
    canvas.width = w;
    canvas.height = h;
    if (ctx) {
      ctx.font = font;
      ctx.fillStyle = 'rgba(20, 16, 12, 0.62)';
      roundRect(ctx, 0, 0, w, h, h / 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, w / 2, h / 2 + 1);
    }
    return { texture: makeTexture(canvas), w, h };
  }, [name]);
  useEffect(() => () => tag.texture.dispose(), [tag]);
  return tag;
}

const BUBBLE_W = 440;
const BUBBLE_LINE_H = 34;
const BUBBLE_MAX_LINES = 3;
const BUBBLE_PAD = 14;

function fit(ctx: CanvasRenderingContext2D, s: string, maxW: number, suffix = ''): string {
  let out = s;
  while (out.length > 1 && ctx.measureText(out + suffix).width > maxW) out = out.slice(0, -1);
  return out + suffix;
}

/** Greedy word wrap (long words hard-broken), max BUBBLE_MAX_LINES lines with an ellipsis. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxW) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (ctx.measureText(line).width > maxW) {
      const head = fit(ctx, line, maxW);
      lines.push(head);
      line = line.slice(head.length);
    }
  }
  if (line) lines.push(line);
  if (lines.length <= BUBBLE_MAX_LINES) return lines;
  const kept = lines.slice(0, BUBBLE_MAX_LINES);
  kept[BUBBLE_MAX_LINES - 1] = fit(ctx, kept[BUBBLE_MAX_LINES - 1], maxW, '…');
  return kept;
}

/** One reusable canvas per remote player; redrawn only when the bubble text changes. */
function useBubbleCanvas(): { texture: THREE.CanvasTexture; draw: (text: string) => { w: number; h: number } } {
  const bubble = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = BUBBLE_W;
    canvas.height = BUBBLE_LINE_H * BUBBLE_MAX_LINES + BUBBLE_PAD * 2 + 14;
    const texture = makeTexture(canvas);
    const draw = (text: string) => {
      const ctx = canvas.getContext('2d');
      const font = `500 26px ${FONT_STACK}`;
      if (!ctx) return { w: canvas.width, h: canvas.height };
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = font;
      const lines = wrapLines(ctx, text, BUBBLE_W - BUBBLE_PAD * 2 - 4);
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const boxW = Math.min(BUBBLE_W - 4, Math.ceil(textW) + BUBBLE_PAD * 2);
      const boxH = lines.length * BUBBLE_LINE_H + BUBBLE_PAD * 2 - 8;
      const x = (canvas.width - boxW) / 2;
      const y = canvas.height - boxH - 14;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = 'rgba(60, 40, 20, 0.35)';
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, boxW, boxH, 14);
      ctx.fill();
      ctx.stroke();
      // Tail
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2 - 10, y + boxH - 1);
      ctx.lineTo(canvas.width / 2, canvas.height - 2);
      ctx.lineTo(canvas.width / 2 + 10, y + boxH - 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a2018';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => ctx.fillText(l, canvas.width / 2, y + BUBBLE_PAD - 4 + BUBBLE_LINE_H * (i + 0.5)));
      texture.needsUpdate = true;
      return { w: canvas.width, h: canvas.height };
    };
    return { texture, draw };
  }, []);
  useEffect(() => () => bubble.texture.dispose(), [bubble]);
  return bubble;
}
