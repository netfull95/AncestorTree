/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/contest-hud.tsx
 * @description HUD of kéo co, đẩy gậy and đánh đu: where the rope / pole is, rounds won, how high the
 *              swing flies and a ring closing on the round button at the next "dô!". Painted straight
 *              into the DOM every frame. Words say who won, never why: not skill, not chance either.
 * @version 1.1.0
 * @updated 2027-01-02
 */
'use client';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { MATCH_WINS, matchDecided, matchScore, type OutdoorRound, type StationId } from '@/lib/game-outdoor';
import { BEAT_MS, SWING_RADIAN_MS, beatPhase, contestStage, strainAt, swingCueIn, teamOf, type ContestId, type ContestStage } from './folk-rhythm';
import { contestOffset, swingAngle, swingEnergy } from './geometry';
import { localOutcome, localSeat, outdoorNow, type OutdoorRuntime } from './use-outdoor';

export type FolkStation = Exclude<StationId, 'fish'>;
type Runtime = RefObject<OutdoorRuntime>;

/** Furthest the marker travels, in metres of rope. */
const BAR_REACH = 2.2;
const MAX_ANGLE = 0.8;
const RING_MS = 750;

function useFrames(paint: () => void) {
  const latest = useRef(paint);
  useEffect(() => { latest.current = paint; });
  useEffect(() => {
    let frame = requestAnimationFrame(function loop() { latest.current(); frame = requestAnimationFrame(loop); });
    return () => cancelAnimationFrame(frame);
  }, []);
}
const write = (el: HTMLElement | null, text: string) => { if (el && el.textContent !== text) el.textContent = text; };

/** Closes on the button exactly when it is time to press. */
export function BeatRing({ station, runtime, children }: { station: FolkStation; runtime: Runtime; children: ReactNode }) {
  const ring = useRef<HTMLSpanElement>(null);
  useFrames(() => {
    const el = ring.current, r = runtime.current, now = outdoorNow(r);
    if (!el) return;
    let left: number, period: number;
    if (station === 'swing') {
      period = SWING_RADIAN_MS * Math.PI * 2; left = swingCueIn(r.snapshot?.self?.slot ?? 0, now);
    } else {
      const round = r.snapshot?.rounds[station];
      if (contestStage(round, now, r.contest[station]) !== 'play') { el.style.opacity = '0'; return; }
      period = BEAT_MS; left = ((1.5 - beatPhase(round?.start ?? 0, now)) % 1) * BEAT_MS;
    }
    const since = period - left, hit = now < r.rhythmUntil;
    if (since < 260) {
      el.style.transform = `scale(${1.04 + since / 260 * 0.16})`; el.style.opacity = String(1 - since / 260);
    } else {
      const k = Math.min(1, left / RING_MS);
      el.style.transform = `scale(${1.04 + k * 0.6})`; el.style.opacity = String((1 - k) * 0.95);
    }
    el.style.borderColor = hit && since < 400 ? '#86efac' : '#fff7d6';
  });
  return <div className="relative">
    <span ref={ring} aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border-4 opacity-0 shadow-[0_0_10px_rgba(0,0,0,.45)]" />
    {children}
  </div>;
}

export function ContestHud({ station, runtime }: { station: FolkStation; runtime: Runtime }) {
  return station === 'swing' ? <SwingHud runtime={runtime} /> : <TeamBar id={station} runtime={runtime} />;
}

/** Rounds won by blue and red. The new one counts once the rope has settled it. */
function roundsWon(round: OutdoorRound, stage: ContestStage) {
  const { previous } = round;
  if (!previous?.score || stage === 'play' || stage === 'ready') return matchScore(round);
  return previous.score.map((won, team) => won - (stage === 'drag' && team === previous.winner ? 1 : 0));
}
const pips = (won: number) => '●'.repeat(won) + '○'.repeat(Math.max(0, MATCH_WINS - won));
function verdictOf(id: ContestId, outcome: NonNullable<ReturnType<typeof localOutcome>>) {
  const { won, result } = outcome;
  if (!result.score) return won ? 'Bạn thắng!' : 'Thua thì cười!';
  const score = `${result.score[result.winner]}–${result.score[1 - result.winner]}`;
  if (!matchDecided(result)) return won ? 'Thắng keo này rồi!' : 'Thua keo này, bày keo khác!';
  return won ? `Đội bạn thắng ${score}!` : `Đội kia thắng ${score}. Thua thì cười!`;
}

function TeamBar({ id, runtime }: { id: ContestId; runtime: Runtime }) {
  const root = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), marker = useRef<HTMLDivElement>(null), line = useRef<HTMLParagraphElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const blue = useRef<HTMLSpanElement>(null), red = useRef<HTMLSpanElement>(null);
  const blueWon = useRef<HTMLSpanElement>(null), redWon = useRef<HTMLSpanElement>(null);
  useFrames(() => {
    const r = runtime.current, now = outdoorNow(r), view = r.contest[id], round = r.snapshot?.rounds[id];
    const seat = localSeat(r, now, false), playing = seat?.station === id;
    const outcome = playing ? localOutcome(r, now) : null, verdict = outcome ? verdictOf(id, outcome) : '';
    write(result.current, verdict);
    if (root.current) root.current.style.visibility = playing ? 'visible' : 'hidden';
    if (!playing || !seat || !round) return;
    const offset = contestOffset(id, now, r.snapshot, view), team = teamOf(id, seat.slot);
    const at = `${50 + Math.max(-1, Math.min(1, offset / BAR_REACH)) * 50}%`;
    if (marker.current) marker.current.style.left = at;
    // The flag nears the side that is ahead; a pole is pushed away from it, so that bar shows ground held.
    if (id === 'stick' && track.current) track.current.style.background = `linear-gradient(to right, #4a86c9 ${at}, #d8574a ${at})`;
    const mine = id === 'tug' ? 'Đội bạn' : 'Bạn';
    write(blue.current, team === 0 ? mine : 'Xanh'); write(red.current, team === 1 ? mine : 'Đỏ');
    const stage = contestStage(round, now, view);
    if (id === 'tug') roundsWon(round, stage).forEach((won, t) => write((t ? redWon : blueWon).current, pips(won)));
    write(line.current, verdict && stage !== 'ready' ? (stage === 'drag' ? 'Dô… ta!' : verdict)
      : stage !== 'play' ? (id === 'tug' ? `Chuẩn bị keo ${matchScore(round).reduce((a, b) => a + b, 1)}…` : 'Chuẩn bị…')
        : !r.holding ? 'Nghe “Dô!” thì nhấn giữ'
          : strainAt(round, now) > 0.5 ? 'Căng quá, giữ chắc!'
            : now < r.rhythmUntil ? 'Đúng nhịp, đồng lòng!' : id === 'tug' ? 'Đang kéo…' : 'Đang đẩy…');
  });
  return <>
    {/* Screen readers hear only the result, not every beat of the line below */}
    <p ref={result} role="status" className="sr-only" />
    <div ref={root} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-28 z-10 flex justify-center px-3 [@media(max-height:500px)]:top-3" style={{ visibility: 'hidden' }}>
    <div className="w-72 rounded-2xl bg-black/60 px-3 pb-1.5 pt-2 text-white shadow-lg">
      <div className="flex items-center gap-2 text-[11px] font-semibold">
        <span ref={blue} className="w-12 text-right text-sky-200" />
        <div ref={track} className="relative h-2.5 flex-1 rounded-full bg-gradient-to-r from-[#3a72b0] via-stone-200 to-[#c8493c]">
          <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-stone-700/60" />
          <div ref={marker} className={cn('absolute top-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-white bg-red-600 shadow', id === 'tug' ? 'h-5 w-2.5 rounded-sm' : 'h-4 w-4 rounded-full')} style={{ left: '50%' }} />
        </div>
        <span ref={red} className="w-12 text-red-200" />
      </div>
      <div className="mt-1 flex items-center gap-1 text-xs font-medium">
        {id === 'tug' && <span ref={blueWon} className="w-7 text-sky-200" />}
        <p ref={line} className="flex-1 text-center" />
        {id === 'tug' && <span ref={redWon} className="w-7 text-right text-red-200" />}
      </div>
    </div>
    </div>
  </>;
}

/** Live height at the left edge, with a mark where this swing peaks. */
function SwingHud({ runtime }: { runtime: Runtime }) {
  const bob = useRef<HTMLDivElement>(null), peak = useRef<HTMLDivElement>(null), line = useRef<HTMLParagraphElement>(null);
  useFrames(() => {
    const r = runtime.current, now = outdoorNow(r), slot = r.snapshot?.self?.slot ?? 0;
    const height = (angle: number) => `${(1 - Math.cos(angle)) / (1 - Math.cos(MAX_ANGLE)) * 100}%`;
    if (bob.current) bob.current.style.bottom = height(swingAngle(r.snapshot, now));
    if (peak.current) peak.current.style.height = height(0.1 + swingEnergy(r.snapshot, now) * 0.7);
    const cue = swingCueIn(slot, now), other = swingCueIn(1 - slot, now), period = SWING_RADIAN_MS * Math.PI * 2;
    const near = (ms: number) => ms < 350 || ms > period - 450;
    write(line.current, near(cue) ? 'Nhún nào!' : near(other) ? 'Bên kia nhún…' : r.holding ? (now < r.rhythmUntil ? 'Nhịp nhàng quá!' : 'Đang lấy đà…') : 'Giữ nút để nhún lấy đà');
  });
  return <>
    <div className="pointer-events-none absolute left-4 top-36 z-10 flex flex-col items-center gap-1 rounded-full bg-black/45 px-1.5 py-2 text-[10px] font-semibold text-white [@media(max-height:500px)]:top-28" aria-hidden="true">
      Cao
      <div className="relative h-32 w-2.5 overflow-visible rounded-full bg-white/25 [@media(max-height:500px)]:h-16">
        <div ref={peak} className="absolute inset-x-0 bottom-0 rounded-full bg-amber-400/80" />
        <div ref={bob} className="absolute left-1/2 h-3 w-5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white bg-amber-600 shadow" />
      </div>
      Thấp
    </div>
    <div className="pointer-events-none absolute inset-x-0 top-28 z-10 flex justify-center px-3 [@media(max-height:500px)]:top-3">
      <p ref={line} className="rounded-full bg-black/60 px-4 py-1.5 text-center text-sm font-semibold text-white shadow-lg" aria-hidden="true" />
    </div>
  </>;
}
