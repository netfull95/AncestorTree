/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/temple-game.tsx
 * @description Top-level client component of the temple game: character customiser overlay,
 *              3D canvas (dynamic, ssr: false), keyboard / mouse / touch input, HUD,
 *              interaction prompt and the interaction dialog (single onInteract path),
 *              joss-paper burning ritual at the furnace, player action bar and photo capture (P).
 *              Action keys follow the zone reported by the player ('player-zone' event): outside
 *              Space / 1 / 2 / 3 / 4 = nhảy / vẫy tay / chào / ngồi / vái; inside the worship hall
 *              1 / 2 / 3 = vái / quỳ lạy / chào (Space ignored).
 * @version 1.3.0
 * @updated 2026-12-09
 */
'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, Camera, Loader2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CharacterCustomizer, useCharacterConfig } from '../character-customizer';
import {
  DISTANCE_MAX,
  DISTANCE_MIN,
  MOVE_KEYS,
  PITCH_MAX,
  PITCH_MIN,
  actionForKey,
  createControlState,
  isActionKey,
  requestAction,
  type ControlState,
} from './control-state';
import { ActionBar } from './hud/action-bar';
import { capturePhoto } from './hud/photo-capture';
import { INTERACTION_CONTENT } from './interaction-content';
import { INTERACTION_POINTS, type InteractionPointId } from './layout-data';
import { InteractButton, VirtualJoystick, useCoarsePointer } from './touch-controls';
import { JossOfferingDialog, JossTraditionPanel } from './joss-offering';
import type { JossItemId } from './joss-paper-content';
import { INTERACTION_PANELS } from './interaction-panels';
import { createLocalPlayerState } from './player-state';
import { useMultiplayer } from './multiplayer/use-multiplayer';
import { MultiplayerHud } from './multiplayer/multiplayer-hud';
import { SPAWN } from './layout-data';
import { onGameEvent } from './game-events';

const TempleCanvas = dynamic(() => import('./temple-canvas').then((m) => m.TempleCanvas), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center gap-2 bg-sky-200 text-sky-900">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      Đang dựng khuôn viên nhà thờ…
    </div>
  ),
});

const INTERACT_KEYS = new Set(['KeyE']);
const PHOTO_KEY = 'KeyP';
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function labelOf(id: InteractionPointId | null): string | null {
  return INTERACTION_POINTS.find((p) => p.id === id)?.label ?? null;
}

export interface TempleGameProps {
  /**
   * Called whenever the player interacts with a point. The built-in dialog shows placeholder
   * content from INTERACTION_CONTENT; plug real content in here later.
   */
  onInteract?: (pointId: InteractionPointId) => void;
}

export function TempleGame({ onInteract: onInteractExternal }: TempleGameProps) {
  const [config, setConfig] = useCharacterConfig();
  const [phase, setPhase] = useState<'customize' | 'play'>('customize');
  const [started, setStarted] = useState(false);
  const [nearId, setNearId] = useState<InteractionPointId | null>(null);
  const [activeId, setActiveId] = useState<InteractionPointId | null>(null);
  const [ritual, setRitual] = useState<{ items: JossItemId[]; key: number } | null>(null);
  const [ritualDone, setRitualDone] = useState(false);
  const [inTemple, setInTemple] = useState(false);
  const controls = useRef<ControlState>(createControlState());
  const localPlayer = useRef(createLocalPlayerState(SPAWN[0], SPAWN[1]));
  const multiplayer = useMultiplayer({ enabled: started, config, local: localPlayer });
  const drag = useRef<{ id: number; x: number; y: number; touch: boolean } | null>(null);
  const coarse = useCoarsePointer();
  const paused = phase !== 'play' || activeId !== null || ritual !== null;

  /** Single interaction path: every interaction (key, button) goes through here. */
  const onInteract = useCallback(
    (pointId: InteractionPointId) => {
      setActiveId(pointId);
      onInteractExternal?.(pointId);
    },
    [onInteractExternal],
  );

  // Stop all movement input while paused (dialog / customiser open).
  useEffect(() => {
    if (!paused) return;
    const c = controls.current;
    c.keys.clear();
    c.joyX = 0;
    c.joyY = 0;
    drag.current = null;
  }, [paused]);

  // Inside / outside the worship hall (emitted by <Player> only when it changes).
  useEffect(() => onGameEvent('player-zone', ({ inTemple: inside }) => setInTemple(inside)), []);

  // Keyboard: WASD / arrows to move, E (on key up) to interact, zone-dependent action keys, P photo.
  useEffect(() => {
    const c = controls.current;
    const isTyping = (e: KeyboardEvent) =>
      e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
    const down = (e: KeyboardEvent) => {
      if (paused || isTyping(e)) return;
      if (MOVE_KEYS.has(e.code)) {
        c.keys.add(e.code);
        e.preventDefault();
      } else if (isActionKey(e.code)) {
        e.preventDefault();
        const action = actionForKey(e.code, inTemple);
        if (action && !e.repeat) requestAction(c, action);
      } else if (e.code === PHOTO_KEY) {
        e.preventDefault();
        if (!e.repeat) capturePhoto(c);
      } else if (INTERACT_KEYS.has(e.code)) {
        e.preventDefault();
      }
    };
    // Interact on key *up* so the released key does not immediately activate a dialog button.
    const up = (e: KeyboardEvent) => {
      c.keys.delete(e.code);
      if (paused || isTyping(e) || !INTERACT_KEYS.has(e.code) || !nearId) return;
      e.preventDefault();
      onInteract(nearId);
    };
    const clear = () => c.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [paused, nearId, onInteract, inTemple]);

  // Camera orbit: mouse drag anywhere (desktop), one-finger drag on the right half (mobile).
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (paused || drag.current) return;
    const touch = e.pointerType !== 'mouse';
    if (!touch && e.button !== 0) return;
    if (touch && e.clientX < window.innerWidth / 2) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, touch };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const k = d.touch ? 0.008 : 0.005;
    const c = controls.current;
    c.yaw -= (e.clientX - d.x) * k;
    c.pitch = clamp(c.pitch + (e.clientY - d.y) * k, PITCH_MIN, PITCH_MAX);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  const startPlaying = () => {
    setPhase('play');
    setStarted(true);
  };

  const startRitual = (items: JossItemId[]) => {
    setActiveId(null);
    setRitualDone(false);
    setRitual({ items, key: Date.now() });
  };
  const onRitualComplete = useCallback(() => setRitualDone(true), []);

  const nearLabel = labelOf(nearId);
  // The furnace has its own ritual UI; other points use the generic dialog.
  const Panel = activeId ? INTERACTION_PANELS[activeId] : undefined;
  const content = activeId && activeId !== 'joss-furnace' && !Panel ? (INTERACTION_CONTENT[activeId] ?? null) : null;

  return (
    <div
      className="fixed inset-0 touch-none select-none overflow-hidden bg-sky-200"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onWheel={(e) => {
        if (paused) return;
        const c = controls.current;
        c.distance = clamp(c.distance + e.deltaY * 0.005, DISTANCE_MIN, DISTANCE_MAX);
      }}
    >
      {started && (
        <TempleCanvas
          config={config}
          controls={controls}
          paused={paused}
          onNearChange={setNearId}
          ritual={ritual}
          onRitualComplete={onRitualComplete}
          localPlayer={localPlayer}
          remotePlayers={multiplayer.store}
        />
      )}

      {/* HUD */}
      {phase === 'play' && (
        <>
          <MultiplayerHud multiplayer={multiplayer} config={config} paused={paused} />
          <div className="absolute left-3 top-3 z-20 flex gap-2" onPointerDown={(e) => e.stopPropagation()}>
            <Button asChild size="sm" variant="secondary" className="bg-white/85 shadow">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Thoát
              </Link>
            </Button>
            <Button size="sm" variant="secondary" className="bg-white/85 shadow" onClick={() => setPhase('customize')}>
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Nhân vật
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="bg-white/85 shadow"
              title={coarse ? undefined : 'Chụp ảnh (phím P)'}
              onClick={(e) => {
                capturePhoto(controls.current);
                e.currentTarget.blur();
              }}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Chụp ảnh
            </Button>
          </div>

          <ActionBar
            disabled={paused}
            coarse={coarse}
            inTemple={inTemple}
            onAction={(a) => requestAction(controls.current, a)}
          />

          {nearLabel && !paused && (
            <div className="pointer-events-none absolute inset-x-0 bottom-36 z-20 flex justify-center md:bottom-16">
              <div className="rounded-full bg-black/70 px-4 py-2 text-sm font-medium text-white shadow-lg">
                {coarse ? `Chạm nút Xem · ${nearLabel}` : `Nhấn E để xem · ${nearLabel}`}
              </div>
            </div>
          )}

          {coarse ? (
            <>
              <VirtualJoystick
                disabled={paused}
                onMove={(x, y) => {
                  controls.current.joyX = x;
                  controls.current.joyY = y;
                }}
              />
              <InteractButton
                enabled={!!nearId && !paused}
                label={nearLabel}
                onPress={() => {
                  if (nearId) onInteract(nearId);
                }}
              />
            </>
          ) : (
            <p className="pointer-events-none absolute bottom-3 left-3 z-20 rounded bg-black/45 px-3 py-1.5 text-xs text-white">
              {inTemple
                ? 'WASD: di chuyển · Kéo chuột: xoay · Cuộn: thu phóng · E: xem · 1/2/3: vái/quỳ lạy/chào · P: chụp ảnh'
                : 'WASD: di chuyển · Kéo chuột: xoay · Cuộn: thu phóng · E: xem · Cách: nhảy · 1/2/3/4: vẫy tay/chào/ngồi/vái · P: chụp ảnh'}
            </p>
          )}
        </>
      )}

      {/* Character customiser overlay (before entering / when changing character) */}
      {phase === 'customize' && (
        <div
          className={`absolute inset-0 z-30 flex items-center justify-center overflow-y-auto p-4 touch-auto select-text ${
            started ? 'bg-black/50' : 'bg-gradient-to-b from-sky-200 to-amber-100'
          }`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="my-auto w-full max-w-3xl">
            <CharacterCustomizer value={config} onChange={setConfig} onDone={startPlaying} />
          </div>
        </div>
      )}

      <JossOfferingDialog
        open={activeId === 'joss-furnace'}
        onOpenChange={(open) => !open && setActiveId(null)}
        onStart={startRitual}
      />
      {Panel && <Panel open onClose={() => setActiveId(null)} config={config} />}
      {ritual && (
        <JossTraditionPanel itemCount={ritual.items.length} done={ritualDone} onFinish={() => setRitual(null)} />
      )}

      <Dialog open={!!content} onOpenChange={(open) => !open && setActiveId(null)}>
        {content && (
          <DialogContent className="max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{content.title}</DialogTitle>
              <DialogDescription className="sr-only">Nội dung điểm tương tác</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-sm leading-relaxed">
              {content.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <DialogFooter>
              <Button onClick={() => setActiveId(null)}>Đóng</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
