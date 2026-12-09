/**
 * @project AncestorTree
 * @file src/components/game/character/character-storage.ts
 * @description localStorage-backed store for the player's CharacterConfig
 *              (key 'game.character'), with shape validation and a
 *              useSyncExternalStore-friendly API (SSR-safe, no hydration mismatch).
 *              `name` is optional (older saved configs without it still load); v2 wardrobe
 *              fields are filled in by normalizeCharacterConfig (legacy configs still load).
 * @version 1.2.0
 * @updated 2026-12-08
 */

import { DEFAULT_CHARACTER, normalizeCharacterConfig, type CharacterConfig } from '../character-config';
import { cleanPlayerNameInput } from './player-name';

export const CHARACTER_STORAGE_KEY = 'game.character';

/**
 * Parses + validates a stored value; returns null when it is not a JSON object. Every field is
 * checked against allowlists by normalizeCharacterConfig (invalid / missing → defaults), so
 * legacy v1 configs ({gender, age, outfit, topColor, bottomColor}) still load.
 */
export function parseCharacterConfig(raw: string | null): CharacterConfig | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const config: CharacterConfig = normalizeCharacterConfig(data);
  // A malformed name is dropped rather than discarding the whole look.
  // Only strip control chars + length here: the customiser stores the name while it is being
  // typed (spaces included); it is trimmed / collapsed on blur and before entering the game.
  // An empty string is kept (field cleared mid-edit); the customiser drops it on blur.
  const name = (data as Record<string, unknown>).name;
  if (typeof name === 'string') config.name = cleanPlayerNameInput(name);
  return config;
}

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedConfig: CharacterConfig = DEFAULT_CHARACTER;
/** Used only when localStorage is unavailable (private mode, sandboxed iframe...). */
let memoryOverride: CharacterConfig | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(CHARACTER_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Client snapshot — referentially stable while the stored string is unchanged. */
export function getCharacterSnapshot(): CharacterConfig {
  if (memoryOverride) return memoryOverride;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedConfig = parseCharacterConfig(raw) ?? DEFAULT_CHARACTER;
  }
  return cachedConfig;
}

/** Server / hydration snapshot — always the default, so markup matches. */
export function getCharacterServerSnapshot(): CharacterConfig {
  return DEFAULT_CHARACTER;
}

export function subscribeCharacter(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === CHARACTER_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function saveCharacterConfig(next: CharacterConfig): void {
  try {
    window.localStorage.setItem(CHARACTER_STORAGE_KEY, JSON.stringify(next));
    memoryOverride = null;
  } catch {
    memoryOverride = next;
  }
  listeners.forEach((l) => l());
}
