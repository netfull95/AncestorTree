/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/use-outdoor.ts
 * @description Shared server snapshots, explicit local practice and serialized commands.
 * @version 1.3.0
 * @updated 2027-01-02
 */
'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { createLocalFishing, applyLocalFishing, tickLocalFishing, isLocalFishingCommand, parseFishLog, withLocalFishing, type LocalFishing, type LocalFishingCommand } from '@/lib/game-local-fishing';
import { EFFORT } from '../../character/folk-clock';
import { NEWS_MS, PARTY_MS, contestEffort, contestStage, createContestView, rhythmUntil, teamOf, type ContestId, type ContestStage, type ContestView } from './folk-rhythm';
import { isSwimmingAt } from './geometry';
import { STATIONS, STATION_IDS, RELEASE_POINT, POND } from '@/lib/game-outdoor';
import { createOutdoorSessionId } from '@/lib/game-outdoor-session';
import { advanceOutdoor, applyOutdoor, createOutdoorState, outdoorSnapshot, swingEnergyAfter, type OutdoorCommand, type OutdoorResult, type OutdoorSnapshot, type OutdoorState, type StationId } from '@/lib/game-outdoor';
import type { CharacterConfig } from '../../character-config';
import { GAME_TOAST } from '../hud/game-toast';
import type { LocalPlayerState } from '../player-state';

export interface OutdoorRuntime {
  snapshot: OutdoorSnapshot | null; receivedAt: number;
  fishing?: LocalFishing;
  holding: boolean; mode: 'shared' | 'practice';
  contest: Record<ContestId, ContestView>;
  /** The match just ended: the player stays in place for the last heave and the cheering */
  finale: { station: ContestId; slot: number; until: number } | null;
  /** Pressed on the beat: pull deeper until then */
  rhythmUntil: number;
}
const FISH_LOG_KEY = 'game.fish-log';
/** Short buzz per fishing event, on phones that support it */
const BUZZ = { bite: [60, 40, 60], run: 35, landed: [40, 60, 90], miss: 120 };
const buzz = (event: keyof typeof BUZZ) => { navigator.vibrate?.(BUZZ[event]); };
export const outdoorNow = (r: OutdoorRuntime) => r.snapshot ? r.snapshot.now + Math.max(0, performance.now() - r.receivedAt) : 0;
/** Where the local player is taking part. Pushing the stick cuts the celebration short. */
export function localSeat(r: OutdoorRuntime, now: number, walking: boolean): { station: StationId; slot: number } | null {
  const self = r.snapshot?.self;
  if (r.finale && (self?.station || walking || now >= r.finale.until)) r.finale = null;
  return self?.station ? { station: self.station, slot: self.slot } : r.finale;
}
/** How the round that just ended went for the local player, until the next one starts. Null for whoever joined after it. */
export function localOutcome(r: OutdoorRuntime, now: number): { stage: ContestStage; won: boolean; result: OutdoorResult } | null {
  const self = r.snapshot?.self, { station, slot } = r.finale ?? self ?? { station: null, slot: 0 };
  if (station !== 'tug' && station !== 'stick') return null;
  const round = r.snapshot?.rounds[station], result = round?.previous, stage = contestStage(round, now, r.contest[station]);
  if (!result || stage === 'play' || (!r.finale && self && self.joinedAt >= result.at)) return null;
  return { stage, result, won: result.winner === teamOf(station, slot) };
}
export function localEffort(r: OutdoorRuntime, now: number, paused: boolean): number {
  const outcome = localOutcome(r, now);
  if (outcome) return contestEffort(outcome.stage, outcome.won);
  return !r.holding || paused ? EFFORT.rest : now < r.rhythmUntil ? EFFORT.deep : EFFORT.steady;
}
/** Letting go for the next "dô!" is part of the rhythm, so only a longer pause is reported. */
const RELEASE_GRACE_MS = { tug: 1000, stick: 1000, swing: 2000 };
export function useOutdoor(enabled: boolean, config: CharacterConfig, player: RefObject<LocalPlayerState>) {
  const runtime = useRef<OutdoorRuntime>({ snapshot: null, receivedAt: 0, holding: false, mode: 'shared',
    contest: { tug: createContestView(), stick: createContestView() }, finale: null, rhythmUntil: 0 });
  const [snapshot, setSnapshot] = useState<OutdoorSnapshot | null>(null);
  const [mode, setMode] = useState<'shared' | 'practice'>('shared');
  const [status, setStatus] = useState<'connecting' | 'ready' | 'unavailable'>('connecting');
  const [authenticated, setAuthenticated] = useState(false);
  const [busy, setBusy] = useState(false);
  const fishing = useRef(createLocalFishing(0));
  const base = useRef<OutdoorSnapshot | null>(null);
  const baseReceived = useRef(0);
  const lastLocalPaint = useRef(0);
  const shown = useRef({ phase: fishing.current.phase, run: fishing.current.run, log: fishing.current.log });
  const fallback = useRef<OutdoorState | null>(null);
  const [context, setContext] = useState({ swimming: false, release: false, near: null as StationId | null });
  const demo = useRef<OutdoorState | null>(null);
  const session = useRef('');
  const name = useRef('Khách');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  /** Pending commands the buttons wait for; holding and letting go is not one of them */
  const waiting = useRef(0);
  const retryAt = useRef(0);
  const failedPolls = useRef(0);
  const mounted = useRef(false);
  /** What the server was last told; `runtime.holding` follows the finger at once */
  const sentHold = useRef(false);
  const [swingOver, setSwingOver] = useState(false);
  const swingOverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { name.current = config.name?.trim().slice(0, 24) || 'Khách'; }, [config.name]);
  const accept = useCallback((next: OutdoorSnapshot) => {
    if (!mounted.current) return;
    const heardAt = base.current?.now ?? Infinity;
    base.current = next; baseReceived.current = performance.now();
    runtime.current.fishing = fishing.current;
    next = withLocalFishing(next, fishing.current, Date.now());
    const previous = runtime.current.snapshot?.self;
    if (previous?.station && !next.self?.station && previous.station !== 'fish') {
      const { station, slot } = previous;
      if (station === 'swing') {
        if (next.now >= previous.joinedAt + 60_000) {
          setSwingOver(true);
          clearTimeout(swingOverTimer.current);
          swingOverTimer.current = setTimeout(() => setSwingOver(false), 6000);
        }
      } else {
        const result = next.rounds[station].previous;
        if (result && result.at > heardAt && next.now - result.at < NEWS_MS) // not when leaving halfway or coming back to the tab later
          runtime.current.finale = { station, slot, until: next.now + PARTY_MS };
      }
      runtime.current.holding = sentHold.current = false;
      clearTimeout(releaseTimer.current);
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
      // The request limit protects the shared server, not a game on this device
      if (demo.current.players.practice) demo.current.players.practice.requests = 0;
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
    const { phase, run, log, miss } = fishing.current, before = shown.current;
    const changed = phase !== before.phase || run !== before.run;
    if (phase !== before.phase) {
      if (phase === 'bite' || phase === 'landed') buzz(phase);
      else if (phase === 'idle' && miss) buzz('miss');
    } else if (phase === 'fight' && run === 'run' && changed) buzz('run');
    if (log !== before.log) {
      try { localStorage.setItem(FISH_LOG_KEY, JSON.stringify(log)); } catch { /* private mode: keep it for this visit */ }
    }
    shown.current = { phase, run, log };
    fallback.current ??= createOutdoorState(now);
    advanceOutdoor(fallback.current, now);
    const source = base.current ? { ...base.current, now: base.current.now + performance.now() - baseReceived.current }
      : outdoorSnapshot(fallback.current, null, now);
    if (base.current) {
      source.swing = { drive: base.current.swing.drive, energy: swingEnergyAfter(base.current.swing, source.now - base.current.now) };
    }
    const repaint = force || changed || !runtime.current.snapshot || (fishing.current.player.station === 'fish' && now - lastLocalPaint.current >= (phase === 'fight' ? 90 : 200));
    const next = withLocalFishing(source, fishing.current, now);
    runtime.current.snapshot = next; runtime.current.receivedAt = performance.now();
    if (fishing.current.player.station === 'fish') runtime.current.holding = fishing.current.player.holding;
    if (repaint) { lastLocalPaint.current = now; setSnapshot(next); }
  }, []);
  const send = useCallback((command: LocalFishingCommand, quiet = false) => {
    if (isLocalFishingCommand(fishing.current, command)) {
      try {
        if (command.type === 'join' && pending.current) throw new Error('Chờ thao tác trước hoàn tất rồi thử lại nhé.');
        if ((command.type === 'join' || command.type === 'release') && base.current?.self?.station) throw new Error('Hãy dừng trò chơi hiện tại trước.');
        applyLocalFishing(fishing.current, command, Date.now());
        publishLocal();
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Không thực hiện được thao tác.', GAME_TOAST); }
      return Promise.resolve();
    }
    if (command.type === 'store-fish') return Promise.resolve();
    if (command.type === 'join' && fishing.current.player.station) return Promise.resolve();
    if (pending.current >= 3 && command.type !== 'leave') return Promise.resolve(); // "Dừng" always gets through
    pending.current++;
    if (!quiet) { waiting.current++; setBusy(true); }
    const next = queue.current.then(() => request(command)).catch((error: unknown) => {
      runtime.current.holding = sentHold.current = false;
      if (mounted.current) toast.error(error instanceof Error ? error.message : 'Không thực hiện được thao tác.', GAME_TOAST);
    }).finally(() => { pending.current--; if (!quiet) waiting.current--; if (mounted.current) setBusy(waiting.current > 0); });
    queue.current = next;
    return next;
  }, [request, publishLocal]);
  const hold = useCallback((holding: boolean) => {
    const r = runtime.current;
    if (r.holding === holding) return;
    r.holding = holding;
    const seat = r.snapshot?.self;
    if (!seat?.station || seat.station === 'fish') { void send({ type: 'hold', holding }); return; }
    const { station, slot } = seat;
    const report = () => {
      if (sentHold.current === r.holding) return;
      sentHold.current = r.holding;
      void send({ type: 'hold', holding: r.holding }, true);
    };
    clearTimeout(releaseTimer.current);
    if (!holding) { releaseTimer.current = setTimeout(report, RELEASE_GRACE_MS[station]); return; }
    report();
    r.rhythmUntil = rhythmUntil(station, slot, outdoorNow(r), r.snapshot, station === 'swing' ? undefined : r.contest[station]);
    if (r.rhythmUntil) navigator.vibrate?.(18);
  }, [send]);
  useEffect(() => {
    if (!enabled) return;
    mounted.current = true;
    const activeRuntime = runtime.current;
    const activeFishing = fishing.current;
    try { session.current = sessionStorage.getItem('ancestor-outdoor-session') || createOutdoorSessionId(); sessionStorage.setItem('ancestor-outdoor-session', session.current); }
    catch { session.current = createOutdoorSessionId(); }
    if (!Object.keys(activeFishing.log).length) {
      try { activeFishing.log = parseFishLog(localStorage.getItem(FISH_LOG_KEY)); } catch { /* storage blocked */ }
      shown.current.log = activeFishing.log;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (stopped) return;
      const p = player.current;
      const nearby = isSwimmingAt(p.x, p.z) || STATION_IDS.some(id => id !== 'fish' && Math.hypot(p.x - STATIONS[id].x, p.z - STATIONS[id].z) < 12);
      const needsSharedState = nearby || !!base.current?.self?.station;
      if (!pending.current && !document.hidden && (runtime.current.mode === 'practice' || (needsSharedState && Date.now() >= retryAt.current))) {
        const next = queue.current.then(() => request(base.current?.self?.station && fishing.current.player.station !== 'fish'
          ? { type: 'heartbeat', holding: sentHold.current } : undefined))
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
      // The closest one wins: the reach of kéo co and đẩy gậy overlaps
      let near: StationId | null = null, closest = Infinity;
      for (const id of STATION_IDS) {
        const distance = Math.hypot(p.x - STATIONS[id].x, p.z - STATIONS[id].z);
        if (distance < closest && distance < (id === 'fish' ? 8 : 5.5) && (id !== 'fish' || p.x < POND.maxX + 3)) { near = id; closest = distance; }
      }
      const next = { near, swimming: isSwimmingAt(p.x, p.z), release: Math.hypot(p.x - RELEASE_POINT.x, p.z - RELEASE_POINT.z) < 4 };
      setContext(prev => prev.swimming === next.swimming && prev.release === next.release && prev.near === next.near ? prev : next);
    }, 100);
    const release = () => hold(false);
    const visibility = () => { if (document.hidden) release(); };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', visibility);
    return () => { stopped = true; mounted.current = false; clearTimeout(timer); clearInterval(localTimer); clearTimeout(releaseTimer.current); clearTimeout(swingOverTimer.current); activeFishing.player.holding = false; activeRuntime.holding = false;
      window.removeEventListener('blur', release); document.removeEventListener('visibilitychange', visibility); };
  }, [enabled, request, hold, publishLocal, player]);
  const changeMode = useCallback(async (next: 'shared' | 'practice') => {
    retryAt.current = 0; failedPolls.current = 0;
    if (next === runtime.current.mode) { setStatus('connecting'); return; }
    if (runtime.current.snapshot?.self?.station) await send({ type: 'leave' });
    runtime.current.mode = next; runtime.current.holding = sentHold.current = false; runtime.current.snapshot = null; runtime.current.finale = null;
    demo.current = null; base.current = null; setSnapshot(null); setMode(next); setStatus('connecting');
  }, [send]);
  return { runtime, snapshot, mode, status, authenticated, busy, send, hold, changeMode, player, context, fishing, swingOver };
}
export type OutdoorController = ReturnType<typeof useOutdoor>;
