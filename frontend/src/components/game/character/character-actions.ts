/**
 * @project AncestorTree
 * @file src/components/game/character/character-actions.ts
 * @description Shared timing / geometry constants for character actions (jump, wave, greet,
 *              sit, vái, quỳ lạy) so the player controller and the character model stay in sync.
 *              Also holds the ritual timelines (vái 3 lần, quỳ lạy 3 lần) as pure functions of
 *              the elapsed time, used by the procedural animation and the player rules.
 * @version 1.1.0
 * @updated 2026-12-09
 */

import type { PlayerAction } from '../character-config';

/** Duration (s) of the timed one-shot emotes (wave, greet). */
export const EMOTE_DURATION = 1.8;

/** Crouch time (s) before the jump impulse is applied. */
export const JUMP_WINDUP = 0.1;

/**
 * Seat height (m) of the stone benches (top of the slab). While sitting, the model origin is
 * placed at this height and the 'sit' pose puts the hips at the origin.
 */
export const BENCH_SEAT_HEIGHT = 0.465;

// ─── Rituals ────────────────────────────────────────────────────────────────

/** Number of bows / prostrations in one ritual sequence. */
export const RITUAL_BOW_COUNT = 3;

/** vái: clasp hands (0..VAI_BOWS_START), three bows of VAI_BOW_PERIOD, then lower the hands. */
export const VAI_BOWS_START = 0.6;
export const VAI_BOW_PERIOD = 1.2;
export const VAI_DURATION = VAI_BOWS_START + RITUAL_BOW_COUNT * VAI_BOW_PERIOD + 0.5; // 4.7 s

/** quỳ lạy: kneel down (0..QUY_LAY_BOWS_START), three prostrations, then stand up. */
export const QUY_LAY_BOWS_START = 1.3;
export const QUY_LAY_BOW_PERIOD = 1.6;
export const QUY_LAY_DURATION = QUY_LAY_BOWS_START + RITUAL_BOW_COUNT * QUY_LAY_BOW_PERIOD + 1.2; // 7.3 s

export const INCENSE_DURATION = 10;
export type RitualAction = Extract<PlayerAction, 'vai' | 'quy-lay' | 'incense'>;

export function isRitualAction(a: PlayerAction): a is RitualAction {
  return a === 'vai' || a === 'quy-lay' || a === 'incense';
}

export function ritualDuration(a: RitualAction): number {
  return a === 'incense' ? INCENSE_DURATION : a === 'vai' ? VAI_DURATION : QUY_LAY_DURATION;
}

/** Time (s) after which a ritual may be cancelled by moving (= end of the first bow). */
export function ritualCancelableAt(a: RitualAction): number {
  return a === 'incense' ? 3 : a === 'vai' ? VAI_BOWS_START + VAI_BOW_PERIOD : QUY_LAY_BOWS_START + QUY_LAY_BOW_PERIOD;
}

/** Pose weights (0..1) of a ritual at time t. */
export interface RitualPose {
  /** hands clasped (chắp tay) in front of the face */
  clasp: number;
  /** standing bow depth (vái) */
  bow: number;
  /** kneeling (quỳ) */
  kneel: number;
  /** prostration depth while kneeling (lạy) */
  prost: number;
}

const ss = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Writes the ritual pose for `action` at `t` seconds into `out` (zeros for other actions). */
export function ritualPoseAt(action: PlayerAction, t: number, out: RitualPose): RitualPose {
  out.clasp = 0;
  out.bow = 0;
  out.kneel = 0;
  out.prost = 0;
  if (action === 'incense') {
    out.clasp = ss(1, 2, t) * (1 - ss(8.3, 9.7, t));
    const u = t - 3;
    if (u >= 0 && u < 3.6) {
      const k = u % 1.2;
      out.bow = ss(0, 0.5, k) * (1 - ss(0.65, 1.15, k));
    }
  } else if (action === 'vai') {
    const D = VAI_DURATION;
    out.clasp = ss(0, 0.5, t) * (1 - ss(D - 0.5, D - 0.05, t));
    const u = t - VAI_BOWS_START;
    if (u >= 0 && u < RITUAL_BOW_COUNT * VAI_BOW_PERIOD) {
      const k = u % VAI_BOW_PERIOD;
      out.bow = ss(0, 0.5, k) * (1 - ss(0.65, 1.15, k));
    }
  } else if (action === 'quy-lay') {
    const D = QUY_LAY_DURATION;
    out.kneel = ss(0.1, 1.05, t) * (1 - ss(D - 1.15, D - 0.1, t));
    out.clasp = ss(0, 0.6, t) * (1 - ss(D - 0.45, D - 0.05, t));
    const u = t - QUY_LAY_BOWS_START;
    if (u >= 0 && u < RITUAL_BOW_COUNT * QUY_LAY_BOW_PERIOD) {
      const k = u % QUY_LAY_BOW_PERIOD;
      out.prost = ss(0, 0.65, k) * (1 - ss(0.9, 1.5, k));
    }
  }
  return out;
}
