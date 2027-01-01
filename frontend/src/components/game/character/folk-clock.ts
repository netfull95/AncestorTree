/**
 * @project AncestorTree
 * @file src/components/game/character/folk-clock.ts
 * @description Shared rhythm of the folk games (kéo co, đẩy gậy, đánh đu) and the grip points where
 *              hands meet the rope, pole and swing.
 * @version 1.0.0
 * @updated 2027-01-01
 */

/** Written once per frame by the outdoor scene, so every body moves with the rope, pole or swing. */
export const folkClock = {
  pull: { heave: 0, strain: 0 },
  push: { heave: 0, strain: 0 },
  swing: { angle: 0, phase: 0 },
};

/** How hard someone goes at it. Travels as the `speed` of the action, so remote players show it too. */
export const EFFORT = { rest: 0, beaten: 0.25, steady: 1, deep: 1.5, cheer: 2 } as const;

/** Metres: bodies stand `side` away from the rope / pole; the swing poles hang at ±swingX. */
export const GRIP = { side: 0.27, rope: 0.84, pole: 0.74, swingX: 0.5, swingZ: 0.5 } as const;

/** Share of a crouch (0..1) for a swing partner: each one dips on their own pass through the bottom. */
export const swingDip = (phase: number, slot: number): number => Math.max(0, Math.cos(phase) * (slot ? -1 : 1)) ** 1.5;
