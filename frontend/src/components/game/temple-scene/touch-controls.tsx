/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/touch-controls.tsx
 * @description Mobile controls (shown only on `pointer: coarse`): virtual joystick bottom-left,
 *              reporting its axes via onMove. The round button bottom-right is hud/context-button.tsx.
 * @version 1.1.1
 * @updated 2027-01-02
 */
'use client';

import { useEffect, useRef, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/lib/utils';

const COARSE_QUERY = '(pointer: coarse)';

function subscribeCoarse(cb: () => void) {
  const mq = window.matchMedia(COARSE_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

/** true on touch-first devices (`pointer: coarse`). */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia(COARSE_QUERY).matches,
    () => false,
  );
}

const JOY_RADIUS = 48;

export interface VirtualJoystickProps {
  /** Receives the stick position, each axis in −1..1 (y: +1 = forward). Keep it stable: the stick is let go when it changes. */
  onMove: (x: number, y: number) => void;
  disabled: boolean;
}

export function VirtualJoystick({ onMove, disabled }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  // Taken away mid-push (a game starts): nobody would report the release.
  useEffect(() => () => onMove(0, 0), [onMove]);

  const update = (e: ReactPointerEvent<HTMLDivElement>) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS) {
      dx = (dx / len) * JOY_RADIUS;
      dy = (dy / len) * JOY_RADIUS;
    }
    onMove(dx / JOY_RADIUS, -dy / JOY_RADIUS);
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const release = () => {
    pointerId.current = null;
    onMove(0, 0);
    if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
  };

  return (
    <div
      ref={baseRef}
      aria-label="Cần điều khiển"
      className={cn(
        'absolute bottom-8 left-8 z-20 max-[350px]:left-2 flex h-32 w-32 touch-none select-none items-center justify-center rounded-full border-2 border-white/60 bg-black/25',
        disabled && 'opacity-40',
      )}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (disabled || pointerId.current !== null) return;
        pointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerId === pointerId.current) update(e);
      }}
      onPointerUp={(e) => {
        if (e.pointerId === pointerId.current) release();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === pointerId.current) release();
      }}
    >
      <div ref={knobRef} className="h-14 w-14 rounded-full bg-white/80 shadow-md" />
    </div>
  );
}
