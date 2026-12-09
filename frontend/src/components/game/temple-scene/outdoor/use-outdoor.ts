/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/use-outdoor.ts
 * @description Shared server snapshots, explicit local practice and serialized commands.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { createLocalFishing, applyLocalFishing, tickLocalFishing, isLocalFishingCommand, withLocalFishing, type LocalFishing, type LocalFishingCommand } from '@/lib/game-local-fishing';
import { isSwimmingAt } from './geometry';
import { STATIONS, STATION_IDS, RELEASE_POINT, POND } from '@/lib/game-outdoor';
import { createOutdoorSessionId } from '@/lib/game-outdoor-session';
import { advanceOutdoor, applyOutdoor, createOutdoorState, outdoorSnapshot, type OutdoorCommand, type OutdoorSnapshot, type OutdoorState } from '@/lib/game-outdoor';
import type { CharacterConfig } from '../../character-config';
import type { LocalPlayerState } from '../player-state';

export interface OutdoorRuntime {
  snapshot: OutdoorSnapshot | null; receivedAt: number;
  fishing?: LocalFishing;
  holding: boolean; mode: 'shared' | 'practice';
}
export const outdoorNow = (r: OutdoorRuntime) => r.snapshot ? r.snapshot.now + Math.max(0, performance.now() - r.receivedAt) : 0;
export function useOutdoor(enabled: boolean, config: CharacterConfig, player: RefObject<LocalPlayerState>) {
  const runtime = useRef<OutdoorRuntime>({ snapshot: null, receivedAt: 0, holding: false, mode: 'shared' });
  const [snapshot, setSnapshot] = useState<OutdoorSnapshot | null>(null);
  const [mode, setMode] = useState<'shared' | 'practice'>('shared');
  const [status, setStatus] = useState<'connecting' | 'ready' | 'unavailable'>('connecting');
  const [authenticated, setAuthenticated] = useState(false);
  const [busy, setBusy] = useState(false);
  const fishing = useRef(createLocalFishing(0));
  const base = useRef<OutdoorSnapshot | null>(null);
  const baseReceived = useRef(0);
  const lastLocalPaint = useRef(0);
  const fallback = useRef<OutdoorState | null>(null);
  const [context, setContext] = useState({ swimming: false, release: false, near: null as import('@/lib/game-outdoor').StationId | null });
  const demo = useRef<OutdoorState | null>(null);
  const session = useRef('');
  const name = useRef('Khách');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const retryAt = useRef(0);
  const failedPolls = useRef(0);
  const mounted = useRef(false);
  useEffect(() => { name.current = config.name?.trim().slice(0, 24) || 'Khách'; }, [config.name]);
  const accept = useCallback((next: OutdoorSnapshot) => {
    if (!mounted.current) return;
    base.current = next; baseReceived.current = performance.now();
    runtime.current.fishing = fishing.current;
    next = withLocalFishing(next, fishing.current, Date.now());
    const previousSnapshot = runtime.current.snapshot;
    const previous = previousSnapshot?.self;
    if (previous?.station && !next.self?.station && previous.station !== 'fish') {
      const result = next.rounds[previous.station].previous;
      if ((previous.station === 'swing' && next.now >= previous.joinedAt + 60_000) || (previous.station !== 'swing' && result && previousSnapshot && next.now >= previousSnapshot.rounds[previous.station].end && next.now - result.at < 8000)) {
        toast.info(previous.station === 'swing' ? 'Hết lượt đu. Hãy nhường chỗ; chọn Chơi lại khi muốn tham gia tiếp.'
          : `Kết thúc ván · ${result?.winner === (previous.station === 'tug' ? Math.floor(previous.slot / 3) : previous.slot) ? 'Bạn thắng' : 'Bạn thua'} (kết quả ngẫu nhiên).`);
      }
      runtime.current.holding = false;
    }
    runtime.current.snapshot = next;
    runtime.current.receivedAt = performance.now();
    setSnapshot(next);
  }, []);
  const request = useCallback(async (command?: OutdoorCommand) => {
    if (!session.current || !mounted.current) return;
    if (runtime.current.mode === 'practice') {
      const now = Date.now();
      demo.current ??= createOutdoorState(now);
      if (command) applyOutdoor(demo.current, 'practice', name.current, command, now);
      else advanceOutdoor(demo.current, now);
      accept(outdoorSnapshot(demo.current, 'practice', now));
      setStatus('ready');
      return;
    }
    const response = await fetch(command ? '/api/game/outdoor' : `/api/game/outdoor?session=${session.current}`, {
      method: command ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(12000),
      ...(command ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session: session.current, name: name.current, command }) } : {}),
    });
    const data = await response.json();
    if (!mounted.current || runtime.current.mode !== 'shared') return;
    if (!response.ok) {
      if (response.status === 401) setAuthenticated(false);
      if (response.status >= 500) setStatus('unavailable');
      throw new Error(data.error || 'Không kết nối được khu vui chơi.');
    }
    failedPolls.current = 0; retryAt.current = 0;
    setAuthenticated(data.authenticated === true);
    setStatus('ready');
    accept(data.snapshot);
  }, [accept]);
  const publishLocal = useCallback((force = true) => {
    const now = Date.now();
    tickLocalFishing(fishing.current, now);
    runtime.current.fishing = fishing.current;
    fallback.current ??= createOutdoorState(now);
    advanceOutdoor(fallback.current, now);
    const source = base.current ? { ...base.current, now: base.current.now + performance.now() - baseReceived.current }
      : outdoorSnapshot(fallback.current, null, now);
    if (base.current) {
      const { energy, drive } = base.current.swing;
      source.swing = { drive, energy: drive + (energy - drive) * Math.exp(-(source.now - base.current.now) / 1800) };
    }
    const repaint = force || !runtime.current.snapshot || (fishing.current.player.station === 'fish' && now - lastLocalPaint.current >= 200);
    const next = withLocalFishing(source, fishing.current, now);
    runtime.current.snapshot = next; runtime.current.receivedAt = performance.now();
    if (fishing.current.player.station === 'fish') runtime.current.holding = fishing.current.player.holding;
    if (repaint) { lastLocalPaint.current = now; setSnapshot(next); }
  }, []);
  const send = useCallback((command: LocalFishingCommand) => {
    if (isLocalFishingCommand(fishing.current, command)) {
      try {
        if (command.type === 'join' && pending.current) throw new Error('Chờ thao tác trước hoàn tất rồi thử lại nhé.');
        if ((command.type === 'join' || command.type === 'release') && base.current?.self?.station) throw new Error('Hãy dừng trò chơi hiện tại trước.');
        applyLocalFishing(fishing.current, command, Date.now());
        publishLocal();
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Không thực hiện được thao tác.'); }
      return Promise.resolve();
    }
    if (command.type === 'store-fish') return Promise.resolve();
    if (command.type === 'join' && fishing.current.player.station) return Promise.resolve();
    if (pending.current >= 3) return Promise.resolve();
    pending.current++;
    setBusy(true);
    const next = queue.current.then(() => request(command)).catch((error: unknown) => {
      runtime.current.holding = false;
      if (mounted.current) toast.error(error instanceof Error ? error.message : 'Không thực hiện được thao tác.');
    }).finally(() => { pending.current--; if (mounted.current) setBusy(pending.current > 0); });
    queue.current = next;
    return next;
  }, [request, publishLocal]);
  const hold = useCallback((holding: boolean) => {
    if (runtime.current.holding === holding) return;
    runtime.current.holding = holding;
    void send({ type: 'hold', holding });
  }, [send]);
  useEffect(() => {
    if (!enabled) return;
    mounted.current = true;
    const activeRuntime = runtime.current;
    const activeFishing = fishing.current;
    try { session.current = sessionStorage.getItem('ancestor-outdoor-session') || createOutdoorSessionId(); sessionStorage.setItem('ancestor-outdoor-session', session.current); }
    catch { session.current = createOutdoorSessionId(); }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (stopped) return;
      const p = player.current;
      const nearby = isSwimmingAt(p.x, p.z) || STATION_IDS.some(id => id !== 'fish' && Math.hypot(p.x - STATIONS[id].x, p.z - STATIONS[id].z) < 12);
      const needsSharedState = nearby || !!base.current?.self?.station;
      if (!pending.current && !document.hidden && (runtime.current.mode === 'practice' || (needsSharedState && Date.now() >= retryAt.current))) {
        const next = queue.current.then(() => request(base.current?.self?.station && fishing.current.player.station !== 'fish'
          ? { type: 'heartbeat', holding: runtime.current.holding } : undefined))
          .catch(() => {
            if (!stopped) {
              setStatus('unavailable');
              failedPolls.current++;
              retryAt.current = Date.now() + Math.min(30_000, 5000 * 2 ** Math.min(3, failedPolls.current - 1));
            }
          });
        queue.current = next;
        await next;
      }
      if (!stopped) timer = setTimeout(poll, runtime.current.mode === 'practice' ? 500 : 1500);
    };
    timer = setTimeout(poll, 0);
    const localTimer = setInterval(() => {
      publishLocal(false);
      const p = player.current;
      const next = { swimming: isSwimmingAt(p.x, p.z), release: Math.hypot(p.x - RELEASE_POINT.x, p.z - RELEASE_POINT.z) < 4,
        near: STATION_IDS.find(id => (id !== 'fish' || p.x < POND.maxX + 3) && Math.hypot(p.x - STATIONS[id].x, p.z - STATIONS[id].z) < (id === 'fish' ? 8 : 5.5)) ?? null };
      setContext(prev => prev.swimming === next.swimming && prev.release === next.release && prev.near === next.near ? prev : next);
    }, 100);
    const release = () => hold(false);
    const visibility = () => { if (document.hidden) release(); };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', visibility);
    return () => { stopped = true; mounted.current = false; clearTimeout(timer); clearInterval(localTimer); activeFishing.player.holding = false; activeRuntime.holding = false;
      window.removeEventListener('blur', release); document.removeEventListener('visibilitychange', visibility); };
  }, [enabled, request, hold, publishLocal, player]);
  const changeMode = useCallback(async (next: 'shared' | 'practice') => {
    retryAt.current = 0; failedPolls.current = 0;
    if (next === runtime.current.mode) { setStatus('connecting'); return; }
    if (runtime.current.snapshot?.self?.station) await send({ type: 'leave' });
    runtime.current.mode = next; runtime.current.holding = false; runtime.current.snapshot = null;
    demo.current = null; base.current = null; setSnapshot(null); setMode(next); setStatus('connecting');
  }, [send]);
  return { runtime, snapshot, mode, status, authenticated, busy, send, hold, changeMode, player, context, fishing };
}
export type OutdoorController = ReturnType<typeof useOutdoor>;
