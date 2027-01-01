/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/game-events.ts
 * @description Tiny typed event bus between DOM UI (dialogs, buttons) and the 3D scene, e.g.
 *              "feed the fish" pressed in a panel → fish swim to the food in the canvas.
 *              Also carries player signals from the frame loop: entering / leaving the worship
 *              hall, the start of an emote (NPCs may answer wave / greet / vái) and the current
 *              step of a ritual (the HUD shows it in place of the ritual buttons).
 * @version 1.3.0
 * @updated 2027-01-01
 */

import type { PlayerAction } from '../character-config';
import type { RitualAction } from '../character/character-actions';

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
  'player-emote': { action: Extract<PlayerAction, 'wave' | 'greet' | 'vai' | 'quy-lay'>; x: number; z: number; rotY: number };
  /** Ritual progress of the local player; emitted only when one of the fields changes. */
  'player-ritual': {
    /** Short Vietnamese step label, null = free to start another action */
    step: string | null;
    /** Moving now stops the ritual */
    canStop: boolean;
    /** The ritual that was just completed (not stopped early), with step null */
    finished: RitualAction | null;
  };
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
