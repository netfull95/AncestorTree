/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/control-state.ts
 * @description Mutable input state shared between DOM controls (keyboard, joystick, drag)
 *              and the R3F frame loop. Kept in a ref to avoid React re-renders per frame.
 *              Also carries one-shot requests (action buttons/keys, photo capture) that the
 *              player's frame loop consumes. Action keys depend on the zone: outside Space / 1-4 =
 *              nhảy / vẫy tay / chào / ngồi / vái; inside the worship hall 1 / 2 / 3 = thắp hương / vái / quỳ lạy.
 * @version 1.3.0
 * @updated 2027-01-01
 */

import type { PlayerAction } from '../character-config';

/** Receives the captured PNG (null if the browser could not encode the canvas). */
export type PhotoCallback = (blob: Blob | null) => void;

export interface ControlState {
  /** Pressed keyboard codes (KeyW, ArrowUp, …). */
  keys: Set<string>;
  /** Virtual joystick, each axis in −1..1 (y: +1 = forward). */
  joyX: number;
  joyY: number;
  /** View behind the character (radians), see camera-follow.ts. yaw 0 = camera south of the player, looking north. */
  yaw: number;
  /** Free look added to yaw while dragging; eases back to 0 on release. */
  lookYaw: number;
  pitch: number;
  /** true while a drag / pinch holds the camera. */
  orbiting: boolean;
  /** Steering frame frozen while pulling back (null = steer relative to yaw). */
  turnYaw: number | null;
  /** Camera distance (m). */
  distance: number;
  /** Pending action request (consumed by <Player> on the next frame). */
  pendingAction: Exclude<PlayerAction, 'none'> | null;
  /** Pending photo request (consumed by <Player> right after the camera update). */
  pendingPhoto: PhotoCallback | null;
}

export const PITCH_MIN = 0.08;
export const PITCH_MAX = 1.25;
export const DEFAULT_PITCH = 0.38;
export const DISTANCE_MIN = 2.5;
export const DISTANCE_MAX = 40;

export function createControlState(): ControlState {
  return {
    keys: new Set(),
    joyX: 0,
    joyY: 0,
    yaw: 0,
    lookYaw: 0,
    pitch: DEFAULT_PITCH,
    orbiting: false,
    turnYaw: null,
    distance: 5.5,
    pendingAction: null,
    pendingPhoto: null,
  };
}

/** Queue an action (jump / wave / greet / sit toggle) for the player's next frame. */
export function requestAction(c: ControlState, action: Exclude<PlayerAction, 'none'>): void {
  c.pendingAction = action;
}

/** Look north from the spectator area after an outdoor round. */
export function faceFinishedGame(c: ControlState): void {
  c.yaw = 0;
  c.lookYaw = 0;
}

/** Queue a screenshot of the 3D view; `done` receives the PNG blob. */
export function requestPhoto(c: ControlState, done: PhotoCallback): void {
  c.pendingPhoto = done;
}

/** Read and clear the pending action request (called from the frame loop). */
export function takePendingAction(c: ControlState): Exclude<PlayerAction, 'none'> | null {
  const a = c.pendingAction;
  c.pendingAction = null;
  return a;
}

/** Read and clear the pending photo request (called from the frame loop). */
export function takePendingPhoto(c: ControlState): PhotoCallback | null {
  const cb = c.pendingPhoto;
  c.pendingPhoto = null;
  return cb;
}

/** Keyboard shortcuts outside the worship hall (Space = jump, 1/2/3/4 = wave / greet / sit / vái). */
export const ACTION_KEYS: Readonly<Record<string, Exclude<PlayerAction, 'none'>>> = {
  Space: 'jump',
  Digit1: 'wave',
  Numpad1: 'wave',
  Digit2: 'greet',
  Numpad2: 'greet',
  Digit3: 'sit',
  Numpad3: 'sit',
  Digit4: 'vai',
  Numpad4: 'vai',
};

/** Keyboard shortcuts inside the worship hall (1/2/3 = thắp hương / vái / quỳ lạy; Space does nothing). */
export const TEMPLE_ACTION_KEYS: Readonly<Record<string, Exclude<PlayerAction, 'none'>>> = {
  Digit1: 'incense',
  Numpad1: 'incense',
  Digit2: 'vai',
  Numpad2: 'vai',
  Digit3: 'quy-lay',
  Numpad3: 'quy-lay',
};

/** Action for a key code in the current zone (null when the key has no action there). */
export function actionForKey(code: string, inTemple: boolean): Exclude<PlayerAction, 'none'> | null {
  return (inTemple ? TEMPLE_ACTION_KEYS : ACTION_KEYS)[code] ?? null;
}

/** true for every key that is an action key in either zone (so it is never typed into the page). */
export function isActionKey(code: string): boolean {
  return code in ACTION_KEYS || code in TEMPLE_ACTION_KEYS;
}

const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
export const MOVE_KEYS = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT]);

/** Combined move input (keyboard + joystick), magnitude clamped to 1. */
export function readMoveInput(c: ControlState): { x: number; y: number } {
  const has = (codes: string[]) => codes.some((k) => c.keys.has(k));
  let x = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0) + c.joyX;
  let y = (has(FORWARD) ? 1 : 0) - (has(BACK) ? 1 : 0) + c.joyY;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}
