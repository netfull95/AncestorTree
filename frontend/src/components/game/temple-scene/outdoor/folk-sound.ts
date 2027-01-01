/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/folk-sound.ts
 * @description Drum, "Hò… dô!" and cheers of the folk games, made with Web Audio on the shared beat (no
 *              audio files). Heard near a game, louder up close; muting is remembered on this device.
 * @version 1.0.0
 * @updated 2027-01-02
 */
'use client';
import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { STATIONS } from '@/lib/game-outdoor';
import type { LocalPlayerState } from '../player-state';
import { STEP_MS, contestStage, folkCues, strainAt, type ContestId, type ContestStage, type FolkCue } from './folk-rhythm';
import { outdoorNow, type OutdoorRuntime } from './use-outdoor';

// ─── Output ──────────────────────────────────────────────────────────────────
let audio: { context: AudioContext; out: GainNode } | null = null;
let volume = 0;
/** Browsers only start sound from a tap, and phones stop it again after a call, so every tap asks. */
export function unlockSound() {
  if (!audio) {
    if (typeof AudioContext === 'undefined') return;
    const context = new AudioContext(), out = context.createGain();
    out.gain.value = 0;
    out.connect(context.createDynamicsCompressor()).connect(context.destination);
    audio = { context, out };
  }
  if (audio.context.state !== 'running') audio.context.resume().catch(() => { /* asked again on the next tap */ });
}
function setVolume(next: number) {
  if (!audio || next === volume) return;
  volume = next;
  audio.out.gain.setTargetAtTime(next, audio.context.currentTime, 0.08);
}

// ─── On / off ────────────────────────────────────────────────────────────────
const MUTE_KEY = 'game.muted';
const listeners = new Set<() => void>();
let muted = false;
try { muted = typeof window !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage blocked */ }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useMuted = () => useSyncExternalStore(subscribe, () => muted, () => false);
export function setMuted(next: boolean) {
  muted = next;
  if (next) setVolume(0);
  try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* keep it for this visit */ }
  listeners.forEach(listener => listener());
}

// ─── Instruments ─────────────────────────────────────────────────────────────
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseOf(context: BaseAudioContext) {
  let noise = noises.get(context);
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(context, noise);
  }
  return noise;
}
/** Silence → level → silence. Exponential ramps never reach zero, hence the small floor. */
function envelope(context: BaseAudioContext, out: AudioNode, at: number, level: number, attack: number, hold: number, release: number) {
  const node = context.createGain();
  node.gain.setValueAtTime(0.0001, at);
  node.gain.exponentialRampToValueAtTime(level, at + attack);
  node.gain.setValueAtTime(level, at + attack + hold);
  node.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
  node.connect(out);
  return node;
}
function tone(context: BaseAudioContext, out: AudioNode, at: number, type: OscillatorType, from: number, to: number, glide: number, seconds: number) {
  const node = context.createOscillator();
  node.type = type;
  node.frequency.setValueAtTime(from, at);
  node.frequency.exponentialRampToValueAtTime(to, at + glide);
  node.connect(out);
  node.start(at); node.stop(at + seconds);
}
function hiss(context: BaseAudioContext, out: AudioNode, at: number, type: BiquadFilterType, frequency: number, q: number, level: number, attack: number, release: number) {
  const filter = context.createBiquadFilter(), node = context.createBufferSource();
  filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
  node.buffer = noiseOf(context);
  node.connect(filter).connect(envelope(context, out, at, level, attack, 0, release));
  node.start(at, Math.random()); node.stop(at + attack + release);
}

/** "Tùng": a low body, an overtone that small phone speakers can still carry, and the slap of the stick. */
function drum(context: BaseAudioContext, out: AudioNode, at: number, level: number, ring: number) {
  tone(context, envelope(context, out, at, 0.9 * level, 0.004, 0, ring), at, 'sine', 165, 78, 0.1, ring);
  tone(context, envelope(context, out, at, 0.4 * level, 0.004, 0, ring * 0.45), at, 'triangle', 300, 190, 0.07, ring);
  hiss(context, out, at, 'lowpass', 1100, 0.7, 0.4 * level, 0.002, 0.05);
}
/** "Cắc", on the wooden rim. */
function tap(context: BaseAudioContext, out: AudioNode, at: number) {
  tone(context, envelope(context, out, at, 0.26, 0.002, 0, 0.05), at, 'triangle', 980, 820, 0.03, 0.06);
  hiss(context, out, at, 'bandpass', 2300, 2, 0.48, 0.002, 0.035);
}

/** Small group shouting together: pitches and timing a little apart, one voice an octave up. */
const CROWD = [0.89, 0.97, 1, 1.05, 1.13, 1.98];
interface Shout { pitch: [number, number]; seconds: number; level: number; formants: [from: number, to: number, share: number][] }
// "Hò…" falls like its tone mark; "dô!" opens from a closed "d" into a short, higher "ô".
const HO: Shout = { pitch: [172, 136], seconds: 0.62, level: 0.5, formants: [[560, 600, 1], [840, 900, 0.7], [2450, 2500, 0.16]] };
const DO: Shout = { pitch: [212, 196], seconds: 0.36, level: 0.95, formants: [[290, 440, 1], [1700, 800, 0.7], [2500, 2400, 0.16]] };
function shout(context: BaseAudioContext, out: AudioNode, at: number, { pitch, seconds, level, formants }: Shout) {
  const release = seconds * 0.4, mouth = formants.map(([from, to, share]) => {
    const filter = context.createBiquadFilter(), gain = context.createGain();
    filter.type = 'bandpass'; filter.Q.value = 5;
    filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + 0.07);
    gain.gain.value = share;
    filter.connect(gain).connect(out);
    return filter;
  });
  CROWD.forEach((ratio, i) => {
    const start = at + (i * 0.618 % 1) * 0.035, voice = envelope(context, mouth[0], start, level * (ratio > 1.5 ? 0.22 : 0.5), 0.035, seconds - release - 0.035, release);
    mouth.slice(1).forEach(filter => voice.connect(filter));
    tone(context, voice, start, 'sawtooth', pitch[0] * ratio, pitch[1] * ratio, seconds, seconds);
  });
}

/** Clapping, with a few happy calls over it. */
function cheer(context: BaseAudioContext, out: AudioNode, at: number) {
  for (let i = 0; i < 34; i++) hiss(context, out, at + Math.random() * 2.1, 'bandpass', 1100 + Math.random() * 900, 1.4, 0.1 + Math.random() * 0.14, 0.002, 0.05);
  for (const [wait, pitch] of [[0, 1.5], [0.12, 1.9], [0.5, 1.7]]) {
    shout(context, out, at + wait, { pitch: [150 * pitch, 190 * pitch], seconds: 0.7, level: 0.26, formants: [[500, 720, 1], [1700, 1250, 0.6], [2700, 2600, 0.2]] });
  }
}

export function playCue(context: BaseAudioContext, out: AudioNode, cue: FolkCue, at: number) {
  if (cue === 'drum') drum(context, out, at, 1, 0.45);
  else if (cue === 'roll') drum(context, out, at, 0.5, 0.17);
  else if (cue === 'tap') tap(context, out, at);
  else if (cue === 'cheer') cheer(context, out, at);
  else {
    hiss(context, out, at, 'bandpass', cue === 'ho' ? 1300 : 4200, 1, cue === 'ho' ? 0.06 : 0.05, 0.03, 0.07); // the consonant
    shout(context, out, at, cue === 'ho' ? HO : DO);
  }
}

// ─── Conductor ───────────────────────────────────────────────────────────────
/** Metres from the middle of a game: full volume, and out of earshot. */
const CLOSE = 4, FAR = 17;
/** Cues are booked this early, so a slow frame does not make the drum stumble. */
const LEAD_MS = 120;
const mod = (a: number, b: number) => ((a % b) + b) % b;

export function useFolkSound(runtime: RefObject<OutdoorRuntime>, player: RefObject<LocalPlayerState>) {
  const heard = useRef({ round: '', step: 0, stage: 'play' as ContestStage });
  useEffect(() => {
    void audio?.context.resume();
    return () => { setVolume(0); void audio?.context.suspend(); };
  }, []);
  useFrame(() => {
    if (!audio || muted || audio.context.state !== 'running') return;
    const { context, out } = audio, r = runtime.current, p = player.current, h = heard.current;
    const away = (id: ContestId) => Math.hypot(p.x - STATIONS[id].x, p.z - STATIONS[id].z);
    // Each game keeps its own beat: only the nearer one is heard.
    const id = away('tug') <= away('stick') ? 'tug' : 'stick', round = r.snapshot?.rounds[id];
    const nearness = Math.min(1, Math.max(0, (FAR - away(id)) / (FAR - CLOSE)));
    setVolume(Math.round(nearness ** 2 * 20) / 20);
    if (!round || !volume) return;
    const now = outdoorNow(r), step = Math.floor((now + LEAD_MS - round.start) / STEP_MS), key = `${id}${round.start}`;
    if (h.round === key && h.step === step) return;
    h.round = key; h.step = step;
    const time = round.start + step * STEP_MS, at = context.currentTime + Math.max(0, time - now) / 1000;
    const stage = contestStage(round, time, r.contest[id]);
    for (const cue of folkCues(stage, mod(step, 8), strainAt(round, time))) playCue(context, out, cue, at);
    if (stage === 'party' && h.stage !== 'party') playCue(context, out, 'cheer', at);
    h.stage = stage;
  });
}
