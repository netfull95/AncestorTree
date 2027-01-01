/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/fish-shapes.ts
 * @description Drawing data of every fish species, shared by the 3D model and the log's side-view icons.
 *              Lengths are fractions of the whole fish: t runs from the nose (0) to the tail tip (1).
 * @version 1.0.0
 * @updated 2027-01-01
 */
import type { FishId } from '@/lib/game-local-fishing';

export type Pt = readonly [t: number, y: number];
/** Distances from the body axis at t: up, down and sideways */
export type Station = readonly [t: number, top: number, bottom: number, half: number];
export interface FishShape {
  /** Rays: a flat disc, drawn from above in the icon */
  flat?: boolean;
  body: readonly Station[];
  /** Dorsal, anal and tail fins as outlines in the side plane; each starts inside the body */
  fins: readonly (readonly Pt[])[];
  /** Paired fins: where they leave the body, how long, and how far they droop (0 flat … 1 straight down) */
  pairs: readonly { t: number; y: number; length: number; droop: number }[];
  eye: { t: number; y: number; r: number };
  back: string;
  side: string;
  belly: string;
  fin: string;
  /** Scale size in texture pixels; none for scaleless fish */
  scales?: number;
  pattern?: 'bars' | 'blotches' | 'spots' | 'gills';
  barbels?: readonly number[];
  glow?: string;
}

const roundTail = (h: number): Pt[] => [[0.75, h * 0.4], [0.84, h * 0.92], [0.92, h], [0.98, h * 0.7], [1, 0], [0.98, -h * 0.7], [0.92, -h], [0.84, -h * 0.92], [0.75, -h * 0.4]];
const forkTail = (h: number, notch = 0.89): Pt[] => [[0.75, 0.035], [0.83, h * 0.5], [0.92, h * 0.88], [1, h], [0.965, h * 0.5], [notch, 0], [0.965, -h * 0.5], [1, -h], [0.92, -h * 0.88], [0.83, -h * 0.5], [0.75, -0.035]];

const CARP: Omit<FishShape, 'back' | 'side' | 'belly' | 'fin'> = {
  body: [[0, 0, 0, 0], [0.02, 0.028, 0.03, 0.028], [0.1, 0.085, 0.07, 0.065], [0.2, 0.14, 0.105, 0.088], [0.34, 0.178, 0.125, 0.098], [0.48, 0.155, 0.12, 0.088], [0.62, 0.105, 0.09, 0.06], [0.74, 0.06, 0.056, 0.032], [0.82, 0.05, 0.05, 0.012]],
  fins: [
    [[0.31, 0.14], [0.34, 0.25], [0.37, 0.262], [0.43, 0.225], [0.54, 0.19], [0.64, 0.17], [0.68, 0.135], [0.64, 0.06]],
    [[0.59, -0.07], [0.61, -0.155], [0.64, -0.165], [0.69, -0.11], [0.68, -0.045]],
    forkTail(0.17),
  ],
  pairs: [{ t: 0.25, y: -0.06, length: 0.14, droop: 0.45 }, { t: 0.44, y: -0.1, length: 0.11, droop: 0.7 }],
  eye: { t: 0.105, y: 0.04, r: 0.022 },
  scales: 15,
  barbels: [0.05, 0.032],
};

export const FISH_SHAPES: Record<FishId, FishShape> = {
  // Oval, olive-brown, spiny dorsal and a round tail
  perch: {
    body: [[0, 0, 0, 0], [0.02, 0.035, 0.035, 0.03], [0.1, 0.095, 0.08, 0.07], [0.22, 0.148, 0.122, 0.092], [0.38, 0.168, 0.145, 0.096], [0.54, 0.145, 0.13, 0.076], [0.68, 0.095, 0.085, 0.045], [0.8, 0.062, 0.06, 0.014]],
    fins: [
      [[0.24, 0.12], [0.27, 0.205], [0.3, 0.188], [0.33, 0.235], [0.365, 0.212], [0.4, 0.245], [0.44, 0.215], [0.48, 0.238], [0.52, 0.2], [0.58, 0.225], [0.66, 0.2], [0.72, 0.14], [0.68, 0.05]],
      [[0.5, -0.1], [0.53, -0.18], [0.57, -0.165], [0.63, -0.2], [0.7, -0.165], [0.73, -0.11], [0.68, -0.05]],
      roundTail(0.115),
    ],
    pairs: [{ t: 0.27, y: -0.04, length: 0.14, droop: 0.35 }, { t: 0.34, y: -0.12, length: 0.1, droop: 0.75 }],
    eye: { t: 0.1, y: 0.035, r: 0.027 },
    back: '#4e5b2f', side: '#9d9a4f', belly: '#eadfa6', fin: '#a97f3e', scales: 11,
  },
  // Deep silver body, small mouth
  crucian: {
    body: [[0, 0, 0, 0], [0.02, 0.03, 0.03, 0.026], [0.1, 0.1, 0.078, 0.06], [0.22, 0.175, 0.125, 0.084], [0.36, 0.215, 0.15, 0.09], [0.5, 0.185, 0.145, 0.078], [0.64, 0.115, 0.1, 0.05], [0.75, 0.062, 0.058, 0.028], [0.82, 0.055, 0.052, 0.01]],
    fins: [
      [[0.34, 0.17], [0.37, 0.285], [0.41, 0.285], [0.5, 0.245], [0.6, 0.215], [0.67, 0.175], [0.64, 0.07]],
      [[0.59, -0.08], [0.62, -0.18], [0.66, -0.175], [0.7, -0.11], [0.68, -0.045]],
      forkTail(0.16),
    ],
    pairs: [{ t: 0.25, y: -0.06, length: 0.12, droop: 0.45 }, { t: 0.42, y: -0.12, length: 0.11, droop: 0.75 }],
    eye: { t: 0.1, y: 0.045, r: 0.026 },
    back: '#6c7766', side: '#c9cfc0', belly: '#fbfaf0', fin: '#a2a894', scales: 13,
  },
  // Dark upright bars, long dorsal, pinkish tail
  tilapia: {
    body: [[0, 0, 0, 0], [0.02, 0.035, 0.035, 0.03], [0.1, 0.1, 0.082, 0.066], [0.22, 0.17, 0.13, 0.086], [0.37, 0.2, 0.15, 0.09], [0.52, 0.175, 0.14, 0.074], [0.66, 0.112, 0.1, 0.046], [0.76, 0.068, 0.064, 0.026], [0.82, 0.06, 0.058, 0.012]],
    fins: [
      [[0.24, 0.14], [0.28, 0.235], [0.34, 0.265], [0.42, 0.275], [0.52, 0.262], [0.63, 0.245], [0.74, 0.18], [0.7, 0.05]],
      [[0.52, -0.11], [0.55, -0.19], [0.61, -0.205], [0.71, -0.165], [0.7, -0.05]],
      roundTail(0.13),
    ],
    pairs: [{ t: 0.26, y: -0.03, length: 0.18, droop: 0.3 }, { t: 0.33, y: -0.12, length: 0.12, droop: 0.75 }],
    eye: { t: 0.105, y: 0.05, r: 0.027 },
    back: '#5b6672', side: '#b4b7b0', belly: '#f2ece0', fin: '#d98f86', scales: 13, pattern: 'bars',
  },
  // Silver-white, big head with a low eye and an upturned mouth
  'silver-carp': {
    body: [[0, 0.012, 0, 0], [0.02, 0.045, 0.02, 0.035], [0.1, 0.1, 0.07, 0.078], [0.2, 0.135, 0.115, 0.094], [0.33, 0.15, 0.145, 0.094], [0.47, 0.135, 0.14, 0.08], [0.61, 0.095, 0.1, 0.056], [0.74, 0.052, 0.052, 0.028], [0.82, 0.045, 0.045, 0.01]],
    fins: [
      [[0.42, 0.11], [0.45, 0.24], [0.475, 0.235], [0.52, 0.15], [0.55, 0.06]],
      [[0.56, -0.09], [0.59, -0.18], [0.63, -0.16], [0.72, -0.085], [0.7, -0.03]],
      forkTail(0.19, 0.87),
    ],
    pairs: [{ t: 0.28, y: -0.08, length: 0.16, droop: 0.5 }, { t: 0.43, y: -0.11, length: 0.1, droop: 0.75 }],
    eye: { t: 0.1, y: -0.012, r: 0.023 },
    back: '#7f959c', side: '#dde5e6', belly: '#ffffff', fin: '#9fb0b3', scales: 7,
  },
  'common-carp': { ...CARP, back: '#6d5423', side: '#c8983f', belly: '#f6e4b0', fin: '#b0622f' },
  // No scales, broad flat head with long barbels, ribbon fins
  catfish: {
    body: [[0, 0, 0, 0.02], [0.02, 0.022, 0.025, 0.062], [0.08, 0.045, 0.045, 0.092], [0.18, 0.068, 0.07, 0.1], [0.3, 0.078, 0.092, 0.084], [0.45, 0.076, 0.084, 0.066], [0.62, 0.066, 0.066, 0.045], [0.76, 0.052, 0.05, 0.026], [0.84, 0.045, 0.044, 0.01]],
    fins: [
      [[0.27, 0.05], [0.3, 0.115], [0.4, 0.132], [0.56, 0.128], [0.72, 0.11], [0.79, 0.085], [0.77, 0.025]],
      [[0.44, -0.05], [0.47, -0.118], [0.6, -0.118], [0.73, -0.1], [0.78, -0.075], [0.76, -0.025]],
      roundTail(0.085),
    ],
    pairs: [{ t: 0.2, y: -0.03, length: 0.12, droop: 0.2 }, { t: 0.42, y: -0.07, length: 0.07, droop: 0.6 }],
    eye: { t: 0.075, y: 0.03, r: 0.013 },
    back: '#574526', side: '#9a7c3d', belly: '#eed9a0', fin: '#6f582d', barbels: [0.2, 0.15, 0.1],
  },
  // Long cylinder, no barbels, short dorsal
  'grass-carp': {
    body: [[0, 0, 0, 0], [0.02, 0.032, 0.03, 0.032], [0.1, 0.076, 0.064, 0.07], [0.22, 0.108, 0.092, 0.088], [0.38, 0.118, 0.104, 0.09], [0.54, 0.104, 0.095, 0.074], [0.68, 0.072, 0.068, 0.048], [0.78, 0.05, 0.048, 0.026], [0.84, 0.046, 0.044, 0.01]],
    fins: [
      [[0.41, 0.09], [0.44, 0.2], [0.47, 0.198], [0.52, 0.13], [0.54, 0.05]],
      [[0.66, -0.05], [0.68, -0.125], [0.71, -0.12], [0.76, -0.065], [0.74, -0.025]],
      forkTail(0.15),
    ],
    pairs: [{ t: 0.23, y: -0.05, length: 0.13, droop: 0.45 }, { t: 0.44, y: -0.08, length: 0.1, droop: 0.7 }],
    eye: { t: 0.085, y: 0.022, r: 0.019 },
    back: '#4b5a3a', side: '#9fa163', belly: '#f0ecc6', fin: '#6f7350', scales: 14,
  },
  // Pointed snake-like head, dark blotches, fins running along the whole back and belly
  snakehead: {
    body: [[0, 0, 0, 0.01], [0.02, 0.022, 0.026, 0.034], [0.09, 0.05, 0.052, 0.066], [0.2, 0.076, 0.08, 0.082], [0.36, 0.092, 0.094, 0.08], [0.54, 0.084, 0.084, 0.064], [0.7, 0.066, 0.064, 0.042], [0.8, 0.052, 0.05, 0.022], [0.85, 0.046, 0.045, 0.01]],
    fins: [
      [[0.27, 0.06], [0.3, 0.135], [0.38, 0.15], [0.56, 0.148], [0.72, 0.135], [0.8, 0.105], [0.78, 0.03]],
      [[0.42, -0.06], [0.45, -0.135], [0.58, -0.138], [0.72, -0.118], [0.78, -0.09], [0.76, -0.03]],
      roundTail(0.095),
    ],
    pairs: [{ t: 0.24, y: -0.035, length: 0.13, droop: 0.3 }, { t: 0.34, y: -0.07, length: 0.08, droop: 0.65 }],
    eye: { t: 0.085, y: 0.028, r: 0.017 },
    back: '#30342c', side: '#76796a', belly: '#e3ddc6', fin: '#474a3d', scales: 9, pattern: 'blotches',
  },
  'red-carp': { ...CARP, fins: [CARP.fins[0], CARP.fins[1], forkTail(0.2, 0.86)], back: '#c8321a', side: '#f0602a', belly: '#ffe3c2', fin: '#ef5526' },
  // Flat diamond with a whip tail, eyes on top
  ray: {
    flat: true,
    body: [[0, 0, 0, 0.02], [0.03, 0.02, 0.012, 0.09], [0.1, 0.045, 0.018, 0.2], [0.22, 0.062, 0.022, 0.36], [0.31, 0.06, 0.022, 0.4], [0.4, 0.05, 0.02, 0.31], [0.5, 0.034, 0.016, 0.14], [0.56, 0.02, 0.012, 0.04], [0.7, 0.011, 0.009, 0.014], [1, 0.002, 0.002, 0.002]],
    fins: [[[0.6, 0.005], [0.65, 0.045], [0.68, 0.035], [0.7, 0.002]]],
    pairs: [],
    eye: { t: 0.1, y: 0.045, r: 0.02 },
    back: '#6f5c94', side: '#8f7ab2', belly: '#f3ecf7', fin: '#5d4b80', pattern: 'spots',
  },
  // Torpedo with a tall fin, gill slits and an uneven tail
  shark: {
    body: [[0, 0, 0, 0.01], [0.02, 0.022, 0.018, 0.03], [0.1, 0.06, 0.045, 0.066], [0.22, 0.092, 0.076, 0.088], [0.36, 0.102, 0.086, 0.092], [0.52, 0.08, 0.072, 0.072], [0.68, 0.046, 0.044, 0.042], [0.8, 0.026, 0.026, 0.022], [0.87, 0.022, 0.022, 0.008]],
    fins: [
      [[0.33, 0.07], [0.38, 0.17], [0.43, 0.235], [0.455, 0.238], [0.45, 0.16], [0.475, 0.06]],
      [[0.66, 0.03], [0.69, 0.07], [0.715, 0.07], [0.72, 0.02]],
      [[0.62, -0.04], [0.65, -0.085], [0.68, -0.08], [0.69, -0.025]],
      [[0.8, 0.02], [0.88, 0.09], [0.97, 0.215], [1, 0.22], [0.965, 0.1], [0.915, 0.005], [0.935, -0.07], [0.95, -0.115], [0.925, -0.115], [0.86, -0.055], [0.8, -0.02]],
    ],
    pairs: [{ t: 0.3, y: -0.055, length: 0.21, droop: 0.28 }, { t: 0.6, y: -0.045, length: 0.08, droop: 0.4 }],
    eye: { t: 0.1, y: 0.018, r: 0.015 },
    back: '#4d6b80', side: '#7f9db0', belly: '#f7fafb', fin: '#55748a', pattern: 'gills',
  },
  // The legend: long flowing fins and a warm glow
  'golden-carp': {
    ...CARP,
    fins: [
      [[0.29, 0.14], [0.33, 0.29], [0.37, 0.33], [0.43, 0.27], [0.55, 0.24], [0.68, 0.235], [0.74, 0.17], [0.66, 0.06]],
      [[0.57, -0.07], [0.6, -0.2], [0.65, -0.225], [0.71, -0.13], [0.68, -0.045]],
      [[0.73, 0.035], [0.8, 0.11], [0.89, 0.22], [1, 0.3], [0.985, 0.18], [0.91, 0.07], [0.86, 0], [0.91, -0.07], [0.985, -0.18], [1, -0.3], [0.89, -0.22], [0.8, -0.11], [0.73, -0.035]],
    ],
    pairs: [{ t: 0.25, y: -0.06, length: 0.2, droop: 0.4 }, { t: 0.44, y: -0.1, length: 0.15, droop: 0.65 }],
    barbels: [0.1, 0.06],
    back: '#d98a12', side: '#ffc936', belly: '#fff4c4', fin: '#ff9f2e', glow: '#7a4a00',
  },
};

/** Smooth body sections between the drawn stations (Catmull-Rom through uneven t). */
export function bodyAt(shape: FishShape, t: number): { top: number; bottom: number; half: number } {
  const s = shape.body, last = s.length - 1;
  let i = 0;
  while (i < last - 1 && t > s[i + 1][0]) i++;
  const span = s[i + 1][0] - s[i][0], u = Math.min(1, Math.max(0, (t - s[i][0]) / span));
  const at = (k: 1 | 2 | 3) => {
    const slope = (a: number, b: number) => (s[b][k] - s[a][k]) / (s[b][0] - s[a][0]) * span;
    const m0 = slope(Math.max(0, i - 1), i + 1), m1 = slope(i, Math.min(last, i + 2));
    const u2 = u * u, u3 = u2 * u;
    return Math.max(0, (2 * u3 - 3 * u2 + 1) * s[i][k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * s[i + 1][k] + (u3 - u2) * m1);
  };
  return { top: at(1), bottom: at(2), half: at(3) };
}
export const bodyEnd = (shape: FishShape) => shape.body[shape.body.length - 1][0];
