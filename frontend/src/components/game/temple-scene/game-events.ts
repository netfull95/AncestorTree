/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/game-events.ts
 * @description Tiny typed event bus between DOM UI (dialogs, buttons) and the 3D scene, e.g.
 *              "feed the fish" pressed in a panel → fish swim to the food in the canvas.
 *              Also carries player signals from the frame loop: entering / leaving the worship
 *              hall and the start of an emote (NPCs may answer wave / greet / vái).
 * @version 1.2.0
 * @updated 2026-12-09
 */

import type { PlayerAction } from '../character-config';

export interface GameEventMap {
  /** Player tossed fish food at the basin (world position of the toss). */
  'feed-fish': { x: number; z: number };
  /** A koi in the basin ate a food pellet (world position of the bite). */
  'fish-ate': { x: number; z: number };
  /** Local player entered (true) / left (false) the worship hall; emitted only on change. */
  'player-zone': { inTemple: boolean };
  /**
   * Local player STARTED an emote ('wave' | 'greet' | 'vai' | 'quy-lay'; never jump / sit):
   * position + heading at the start (heading 0 = facing +Z).
   */
  'player-emote': { action: Extract<PlayerAction, 'wave' | 'greet' | 'vai' | 'quy-lay' | 'incense'>; x: number; z: number; rotY: number };
}

type Handler<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

const handlers = new Map<keyof GameEventMap, Set<(payload: never) => void>>();

export function emitGameEvent<K extends keyof GameEventMap>(type: K, payload: GameEventMap[K]): void {
  handlers.get(type)?.forEach((h) => (h as Handler<K>)(payload));
}

/** Subscribe; returns an unsubscribe function (use inside useEffect). */
export function onGameEvent<K extends keyof GameEventMap>(type: K, handler: Handler<K>): () => void {
  let set = handlers.get(type);
  if (!set) {
    set = new Set();
    handlers.set(type, set);
  }
  const h = handler as (payload: never) => void;
  set.add(h);
  return () => {
    set.delete(h);
  };
}
