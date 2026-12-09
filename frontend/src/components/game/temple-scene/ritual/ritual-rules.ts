/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/ritual-rules.ts
 * @description Which player actions are allowed where. Inside the worship hall (gian thờ) the
 *              player keeps a respectful manner: no jumping, waving or sitting — vái, quỳ lạy and
 *              the folded-arm greeting are offered instead. Outside the existing actions stay, plus
 *              vái (e.g. at the gate / furnace); quỳ lạy only inside. Pure functions (unit-testable).
 * @version 1.0.0
 * @updated 2026-12-09
 */

import type { PlayerAction } from '../../character-config';

export type ActionId = Exclude<PlayerAction, 'none'>;

const INSIDE: ReadonlySet<ActionId> = new Set<ActionId>(['incense', 'vai', 'quy-lay']);
const OUTSIDE: ReadonlySet<ActionId> = new Set<ActionId>(['jump', 'wave', 'greet', 'sit', 'vai']);

export function isActionAllowed(action: ActionId, inTemple: boolean): boolean {
  return (inTemple ? INSIDE : OUTSIDE).has(action);
}

/** Short Vietnamese hint for a refused action (null = no hint needed). */
export function refusedActionHint(action: ActionId, inTemple: boolean): string | null {
  if (inTemple) return 'Trong gian thờ xin giữ trang nghiêm — hãy thắp hương, vái hoặc quỳ lạy.';
  if (action === 'incense') return 'Hãy vào gian thờ để thắp hương.';
  if (action === 'quy-lay') return 'Hãy vào gian thờ để quỳ lạy.';
  return null;
}
