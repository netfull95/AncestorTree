/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/temple-game.tsx
 * @description Top-level client component of the temple game: character customiser overlay,
 *              3D canvas (dynamic, ssr: false), keyboard / mouse / touch input, HUD,
 *              interaction prompt and the interaction dialog (single onInteract path),
 *              joss-paper burning ritual at the furnace, player action bar and photo capture (P).
 *              Action keys follow the zone reported by the player ('player-zone' event): outside
 *              Space / 1 / 2 / 3 / 4 = nhảy / vẫy tay / chào / ngồi / vái; inside the worship hall
 *              1 / 2 / 3 = thắp hương / vái / quỳ lạy (Space ignored), E = the meaning of the ritual.
 *              Dragging looks around; on release the camera returns behind the character.
 * @version 1.6.0
 * @updated 2027-01-02
 */
'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, Camera, Hand, Loader2, UserRound, Volume2, VolumeX } from 'lucide-react';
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
import { ContextButton, ContextControls, HudHint } from './hud/context-button';
import { NO_RITUAL, RitualControls, type RitualProgress } from './hud/ritual-controls';
import { capturePhoto } from './hud/photo-capture';
import { INTERACTION_CONTENT } from './interaction-content';
import { INTERACTION_POINTS, type InteractionPointId } from './layout-data';
import { VirtualJoystick, useCoarsePointer } from './touch-controls';
import { JossOfferingDialog, JossTraditionPanel } from './joss-offering';
import type { JossItemId } from './joss-paper-content';
import { INTERACTION_PANELS } from './interaction-panels';
import { createLocalPlayerState } from './player-state';
import { useMultiplayer } from './multiplayer/use-multiplayer';
import { MultiplayerHud } from './multiplayer/multiplayer-hud';
import { SPAWN } from './layout-data';
import { onGameEvent } from './game-events';
import { useOutdoor } from './outdoor/use-outdoor';
import { OutdoorHud } from './outdoor/outdoor-hud';
import { setMuted, unlockSound, useMuted } from './outdoor/folk-sound';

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
  const [rite, setRite] = useState<RitualProgress>(NO_RITUAL);
  const controls = useRef<ControlState>(createControlState());
  const localPlayer = useRef(createLocalPlayerState(SPAWN[0], SPAWN[1]));
  const outdoor = useOutdoor(started, config, localPlayer);
  const multiplayer = useMultiplayer({ enabled: started && outdoor.mode === 'shared', config, local: localPlayer });
  const holdOutdoor = outdoor.hold;
  const playing = !!outdoor.snapshot?.self?.station;
  const activityControls = !inTemple && (playing || outdoor.context.swimming || outdoor.context.release || !!outdoor.context.near);
  const drag = useRef<{ id: number; x: number; y: number; touch: boolean } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef<number | null>(null);
  const coarse = useCoarsePointer();
  const muted = useMuted();
  const paused = phase !== 'play' || activeId !== null || ritual !== null;
  // In the hall E / the info button always has something to say: this altar, otherwise the ritual itself.
  const altarNear = nearId === 'altar-left' || nearId === 'altar-right';
  const interactId = !inTemple ? nearId : rite.step ? null : altarNear ? nearId : 'incense';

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
    holdOutdoor(false);
    const c = controls.current;
    c.keys.clear();
    c.joyX = 0;
    c.joyY = 0;
    drag.current = null; touches.current.clear(); pinchDistance.current = null;
    c.orbiting = false;
  }, [paused, holdOutdoor]);

  // Inside / outside the worship hall (emitted by <Player> only when it changes).
  useEffect(() => onGameEvent('player-zone', ({ inTemple: inside }) => {
    setInTemple(inside);
    setRite(NO_RITUAL);
  }), []);
  useEffect(() => onGameEvent('player-ritual', setRite), []);
  useEffect(() => {
    window.addEventListener('click', unlockSound, true);
    return () => window.removeEventListener('click', unlockSound, true);
  }, []);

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
        if (activityControls) return;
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
      if (paused || isTyping(e) || !INTERACT_KEYS.has(e.code) || !interactId) return;
      e.preventDefault();
      onInteract(interactId);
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
  }, [paused, interactId, onInteract, inTemple, activityControls]);

  // Free look: mouse drag anywhere (desktop), one-finger drag on the right half (mobile).
  // The camera holds still while dragging / pinching and eases back behind the character after.
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (paused) return;
    const touch = e.pointerType !== 'mouse';
    if (touch) {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      if (touches.current.size === 2) {
        const [a, b] = [...touches.current.values()];
        pinchDistance.current = Math.hypot(a.x - b.x, a.y - b.y); drag.current = null;
        controls.current.orbiting = true; return;
      }
    }
    if (drag.current) return;
    if (!touch && e.button !== 0) return;
    if (touch && !playing && e.clientX < window.innerWidth / 2) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, touch };
    controls.current.orbiting = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (paused) return;
    if (touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size >= 2) {
        const [a, b] = [...touches.current.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance.current && distance > 8) controls.current.distance = clamp(controls.current.distance * pinchDistance.current / distance, DISTANCE_MIN, DISTANCE_MAX);
        pinchDistance.current = distance; return;
      }
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const k = d.touch ? 0.008 : 0.005;
    const c = controls.current;
    c.lookYaw -= (e.clientX - d.x) * k;
    c.pitch = clamp(c.pitch + (e.clientY - d.y) * k, PITCH_MIN, PITCH_MAX);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    touches.current.delete(e.pointerId); pinchDistance.current = null;
    if (drag.current?.id === e.pointerId) drag.current = null;
    controls.current.orbiting = drag.current !== null || touches.current.size > 1;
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
  const onStick = useCallback((x: number, y: number) => {
    controls.current.joyX = x;
    controls.current.joyY = y;
  }, []);

  const nearLabel = inTemple ? null : labelOf(nearId);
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
          outdoor={outdoor.runtime}
          outdoorSnapshot={outdoor.snapshot}
        />
      )}

      {/* HUD */}
      {phase === 'play' && (
        <>
          {outdoor.mode === 'shared' && <MultiplayerHud multiplayer={multiplayer} config={config} paused={paused} />}
          <OutdoorHud game={outdoor} paused={paused} inTemple={inTemple} />
          <div className="absolute left-3 top-3 z-20 flex gap-2" onPointerDown={(e) => e.stopPropagation()}>
            <Button asChild size="sm" variant="secondary" className={`bg-white/85 shadow ${coarse ? 'h-11 w-11 p-0' : ''}`}>
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className={coarse ? 'sr-only' : undefined}>Thoát</span>
              </Link>
            </Button>
            <Button size="sm" variant="secondary" className={`bg-white/85 shadow ${coarse ? 'h-11 w-11 p-0' : ''}`} onClick={() => setPhase('customize')}>
              <UserRound className="h-4 w-4" aria-hidden="true" />
              <span className={coarse ? 'sr-only' : undefined}>Nhân vật</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className={`bg-white/85 shadow ${coarse ? 'h-11 w-11 p-0' : ''}`}
              title={coarse ? undefined : 'Chụp ảnh (phím P)'}
              onClick={(e) => {
                capturePhoto(controls.current);
                e.currentTarget.blur();
              }}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span className={coarse ? 'sr-only' : undefined}>Chụp ảnh</span>
            </Button>
            <Button size="sm" variant="secondary" className={`bg-white/85 shadow ${coarse ? 'h-11 w-11 p-0' : ''}`} aria-pressed={!muted}
              onClick={(e) => {
                setMuted(!muted);
                e.currentTarget.blur();
              }}
            >
              {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
              <span className={coarse ? 'sr-only' : undefined}>Âm thanh</span>
            </Button>
          </div>

          {inTemple ? <RitualControls
            progress={rite}
            disabled={paused}
            infoTitle={INTERACTION_CONTENT[interactId ?? 'incense']?.title ?? ''}
            onAction={(a) => requestAction(controls.current, a)}
            onInfo={() => interactId && onInteract(interactId)}
          /> : !activityControls && <ActionBar
            disabled={paused || rite.step !== null || playing}
            coarse={coarse}
            onAction={(a) => requestAction(controls.current, a)}
          />}

          {nearLabel && !paused && (
            <HudHint>{coarse ? `Chạm nút Xem · ${nearLabel}` : `Nhấn E để xem · ${nearLabel}`}</HudHint>
          )}

          {coarse ? (
            <>
              {!playing && <VirtualJoystick disabled={paused} onMove={onStick} />}
              {!inTemple && !activityControls && <ContextControls>
                <ContextButton
                  label="Xem"
                  ariaLabel={nearLabel ? `Xem ${nearLabel}` : 'Tương tác'}
                  Icon={Hand}
                  disabled={!nearId || paused}
                  onPress={() => {
                    if (nearId) onInteract(nearId);
                  }}
                />
              </ContextControls>}
            </>
          ) : (
            <p className="pointer-events-none absolute bottom-3 left-3 z-20 rounded bg-black/45 px-3 py-1.5 text-xs text-white">
              {activityControls ? 'WASD: di chuyển / bơi · Kéo chuột: ngắm cảnh · Dùng nút hoạt động góc phải · P: chụp ảnh' : inTemple
                ? 'WASD: di chuyển · Kéo chuột: ngắm cảnh · Cuộn: thu phóng · 1/2/3: thắp hương/vái/quỳ lạy · E: ý nghĩa · P: chụp ảnh'
                : 'WASD: di chuyển · Kéo chuột: ngắm cảnh · Cuộn: thu phóng · E: xem · Cách: nhảy · 1/2/3/4: vẫy tay/chào/ngồi/vái · P: chụp ảnh'}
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
