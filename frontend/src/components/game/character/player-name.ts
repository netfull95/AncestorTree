/**
 * @project AncestorTree
 * @file src/components/game/character/player-name.ts
 * @description Display-name sanitising for the game character (strip control / bidi
 *              characters, collapse whitespace, limit to PLAYER_NAME_MAX code points).
 * @version 1.0.0
 * @updated 2026-12-03
 */

import { PLAYER_NAME_MAX } from '../character-config';

// C0/C1 controls, zero-width / bidi formatting characters and line / paragraph separators.
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

function limit(value: string): string {
  return Array.from(value).slice(0, PLAYER_NAME_MAX).join('');
}

/** Light clean-up while typing: keeps spaces where they are (so words can be typed). */
export function cleanPlayerNameInput(raw: string): string {
  return limit(raw.replace(CONTROL_CHARS, '').replace(/\s/g, ' '));
}

/** Final form: no control characters, single spaces, trimmed, length-limited. */
export function sanitizePlayerName(raw: string): string {
  return limit(raw.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim()).trim();
}
