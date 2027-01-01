/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/folk-rhythm.ts
 * @description Rhythm and staging of kéo co, đẩy gậy and đánh đu, derived from the shared clock so every
 *              screen hears the same "Hò… dô!". Only how it looks and sounds: who wins is decided in game-outdoor.ts.
 * @version 1.1.0
 * @updated 2027-01-02
 */
import { STATIONS, type OutdoorRound, type OutdoorSnapshot, type StationId } from '@/lib/game-outdoor';
import { EFFORT } from '../../character/folk-clock';

export type ContestId = 'tug' | 'stick';
/** drag: the losing side is pulled over; party: cheers; ready: back to the middle; play: the contest. */
export type ContestStage = 'drag' | 'party' | 'ready' | 'play';

/** "Hò…" fills the first half of a beat, "dô!" lands in the middle. */
export const BEAT_MS = 1600;
/** Drum and voices move in eighths of a beat. */
export const STEP_MS = BEAT_MS / 8;
export const DRAG_MS = 900;
export const PARTY_MS = 3600;
export const READY_MS = 4800;
/** A result older than this is no news any more: no heave, no cheering. */
export const NEWS_MS = 5000;
/** Swing clock: ms per radian, a 3.6 s period like a real swing of this height. */
export const SWING_RADIAN_MS = 580;
const SWING_PERIOD_MS = SWING_RADIAN_MS * Math.PI * 2;
const HIT_MS = 300;

export const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mod = (a: number, b: number) => ((a % b) + b) % b;

export const teamOf = (id: ContestId, slot: number) => (id === 'tug' ? Math.floor(slot / 3) : slot);
export const beatPhase = (start: number, now: number) => mod(now - start, BEAT_MS) / BEAT_MS;
/** How much weight is thrown in at this point of the beat, 0..1. */
export const heaveAt = (phase: number) => smooth(0.4, 0.54, phase) * (1 - smooth(0.76, 1, phase));
/**
 * 0..1 over the last seconds: both sides lock up around the middle, so nothing hints at the winner.
 * It lets go again when the next round is late to arrive (slow network).
 */
export const strainAt = (round: OutdoorRound | undefined, now: number) => (round ? (1 - smooth(1500, 5500, round.end - now)) * (1 - smooth(4000, 6000, now - round.end)) : 0);

/** What one client remembers about a contest: results arrive up to a poll late, presses are instant. */
export interface ContestView {
  round: number;
  /** When this client learned the last result */
  seenAt: number;
  /** Share of the players who are pulling, smoothed */
  share: number;
  /** Slots real players held when the round ended; they celebrate there before an NPC steps in */
  vacated: number[];
  last: OutdoorSnapshot | null;
}
export const createContestView = (): ContestView => ({ round: 0, seenAt: 0, share: 1, vacated: [], last: null });

export function activeShare(id: ContestId, snapshot: OutdoorSnapshot | null, selfHolding?: boolean) {
  const { capacity } = STATIONS[id];
  let idle = 0;
  for (const seat of snapshot?.seats[id] ?? []) if (!(seat.self ? selfHolding ?? seat.holding : seat.holding)) idle++;
  return (capacity - idle) / capacity;
}

/** Once per frame. */
export function watchContest(view: ContestView, id: ContestId, snapshot: OutdoorSnapshot, now: number, selfHolding: boolean, dt: number) {
  const round = snapshot.rounds[id];
  if (snapshot !== view.last) {
    if (round.number !== view.round) {
      // Someone arriving mid-round should not see the last result replayed.
      view.seenAt = view.last && now - round.start < NEWS_MS ? now : round.start;
      view.vacated = view.last ? view.last.seats[id].map(seat => seat.slot) : [];
      view.round = round.number;
    }
    view.last = snapshot;
  }
  view.share += (activeShare(id, snapshot, selfHolding) - view.share) * (1 - Math.exp(-6 * dt));
}

export function contestStage(round: OutdoorRound | undefined, now: number, view?: ContestView): ContestStage {
  if (!round?.previous) return 'play';
  const t = now - (view?.seenAt ?? round.start);
  return t < DRAG_MS ? 'drag' : t < PARTY_MS ? 'party' : t < READY_MS ? 'ready' : 'play';
}

export type FolkCue = 'tap' | 'roll' | 'drum' | 'ho' | 'do' | 'cheer';
const ROLL: FolkCue[] = ['roll'], TAP: FolkCue[] = ['tap'], CALL: FolkCue[] = ['tap', 'ho'], GO: FolkCue[] = ['drum', 'do'], QUIET: FolkCue[] = [];
const PARTY: FolkCue[][] = [['drum'], TAP, ['drum'], TAP, ['drum'], ROLL, ['drum'], TAP];
/** What is heard on this eighth of the beat (0..7): "cắc, cắc, tùng", then a roll while both sides lock up. */
export function folkCues(stage: ContestStage, step: number, strain = 0): readonly FolkCue[] {
  if (stage === 'ready') return QUIET;
  if (stage === 'party') return PARTY[step];
  if (stage === 'drag') return ROLL;
  return step === 0 ? CALL : step === 4 ? GO : strain > 0.5 ? ROLL : step === 2 ? TAP : QUIET;
}

/** Effort of an NPC, or of a real player once the round is over. */
export function contestEffort(stage: ContestStage, won: boolean, strain = 0): number {
  if (stage === 'drag') return won ? EFFORT.deep : EFFORT.steady;
  if (stage === 'party') return won ? EFFORT.cheer : EFFORT.beaten;
  if (stage === 'ready') return EFFORT.rest;
  return strain > 0.5 ? EFFORT.deep : EFFORT.steady;
}

export const swingPhase = (now: number) => mod(now / SWING_RADIAN_MS, Math.PI * 2);
/** ms until this partner next passes the lowest point facing forward, which is their turn to dip. */
export const swingCueIn = (slot: number, now: number) => mod((slot ? SWING_PERIOD_MS / 2 : 0) - now, SWING_PERIOD_MS);

/** Pressing in time deepens the pull until the returned moment; 0 = off the beat, which still pulls. */
export function rhythmUntil(station: StationId, slot: number, now: number, snapshot: OutdoorSnapshot | null, view?: ContestView): number {
  if (station === 'swing') {
    const cue = swingCueIn(slot, now);
    return Math.min(cue, SWING_PERIOD_MS - cue) <= HIT_MS ? now + SWING_PERIOD_MS + HIT_MS : 0;
  }
  const round = station === 'fish' ? undefined : snapshot?.rounds[station];
  if (!round || contestStage(round, now, view) !== 'play') return 0;
  const late = (beatPhase(round.start, now) - 0.5) * BEAT_MS;
  return Math.abs(late) <= HIT_MS ? now - late + BEAT_MS / 2 : 0;
}
