/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/worshippers-fx.tsx
 * @description Small effects for the demo worshippers: (1) a bundle of lit incense sticks held in
 *              the clasped hands (shared geometries / materials, attached to the chibi rig's left
 *              hand), (2) the "thắp hương" pose — hands raised and clasped in front of the face,
 *              blended over the procedural animation after it ran this frame, and (3) a brief
 *              incense smoke puff at the bát hương when the sticks are planted (one shared
 *              THREE.Points pool for all worshippers).
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TEMPLE_INNER } from '../layout-data';

// ─── Rig access (read-only: the chibi rig keeps its joint groups after merging meshes) ──────
export interface ChibiHands {
  root: THREE.Object3D;
  armL: { root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D };
  armR: { root: THREE.Object3D; mid: THREE.Object3D };
}

const firstGroups = (o: THREE.Object3D) => o.children.filter((c) => !(c instanceof THREE.Mesh) && !(c instanceof THREE.Sprite));

/**
 * Finds the arm joints of the chibi character inside `holder` (root 'chibi-character' →
 * body → spine → [head, armL, armR], limb = root → mid → end). Null when the layout differs.
 */
export function findChibiHands(holder: THREE.Object3D): ChibiHands | null {
  const root = holder.getObjectByName('chibi-character');
  if (!root) return null;
  const body = firstGroups(root)[0];
  const spine = body && firstGroups(body)[0];
  const sg = spine ? firstGroups(spine) : [];
  if (sg.length < 3) return null;
  const limb = (r: THREE.Object3D) => {
    const mid = firstGroups(r)[0];
    const end = mid && firstGroups(mid)[0];
    return mid && end ? { root: r, mid, end } : null;
  };
  const l = limb(sg[1]);
  const r = limb(sg[2]);
  if (!l || !r) return null;
  return { root, armL: l, armR: { root: r.root, mid: r.mid } };
}

/** Hands-clasped pose (same angles as the vái pose of the procedural animation). */
const CLASP = { rx: -1.22, rz: -0.3, ex: -1.4, ey: -0.56 } as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Blend the arms toward hands clasped in front of the face (weight 0..1). */
export function applyClaspPose(h: ChibiHands, w: number): void {
  if (w <= 0.001) return;
  const L = h.armL;
  L.root.rotation.x = lerp(L.root.rotation.x, CLASP.rx, w);
  L.root.rotation.z = lerp(L.root.rotation.z, CLASP.rz, w);
  L.mid.rotation.x = lerp(L.mid.rotation.x, CLASP.ex, w);
  L.mid.rotation.y = lerp(L.mid.rotation.y, CLASP.ey, w);
  const R = h.armR;
  R.root.rotation.x = lerp(R.root.rotation.x, CLASP.rx, w);
  R.root.rotation.z = lerp(R.root.rotation.z, -CLASP.rz, w);
  R.mid.rotation.x = lerp(R.mid.rotation.x, CLASP.ex, w);
  R.mid.rotation.y = lerp(R.mid.rotation.y, -CLASP.ey, w);
  R.mid.rotation.z = lerp(R.mid.rotation.z, 0, w);
}

// ─── Incense bundle prop ────────────────────────────────────────────────────
let propAssets: { stick: THREE.BoxGeometry; tip: THREE.BoxGeometry; stickMat: THREE.MeshStandardMaterial; tipMat: THREE.MeshBasicMaterial } | null =
  null;

function incenseAssets() {
  if (!propAssets) {
    propAssets = {
      stick: new THREE.BoxGeometry(0.012, 0.3, 0.012),
      tip: new THREE.BoxGeometry(0.02, 0.03, 0.02),
      stickMat: new THREE.MeshStandardMaterial({ color: '#a8322a', flatShading: true, roughness: 0.8 }),
      tipMat: new THREE.MeshBasicMaterial({ color: '#ffb347' }),
    };
  }
  return propAssets;
}

/** Three incense sticks fanning out of the hand along its −Y axis (the hand's "fingers"). */
export function createIncenseBundle(): THREE.Group {
  const a = incenseAssets();
  const g = new THREE.Group();
  g.name = 'npc-incense';
  g.position.set(0, -0.07, 0.01);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Group();
    s.rotation.z = (i - 1) * 0.09;
    const stick = new THREE.Mesh(a.stick, a.stickMat);
    stick.position.y = -0.15;
    const tip = new THREE.Mesh(a.tip, a.tipMat);
    tip.position.y = -0.3;
    tip.name = 'tip';
    s.add(stick, tip);
    g.add(s);
  }
  g.visible = false;
  return g;
}

/** Flicker the glowing tips (cheap: scale only). */
export function flickerIncense(bundle: THREE.Group, t: number): void {
  let i = 0;
  for (const s of bundle.children) {
    const tip = s.children[1];
    if (tip) tip.scale.setScalar(0.85 + 0.3 * Math.abs(Math.sin(t * 9 + i * 2.1)));
    i++;
  }
}

// ─── Smoke puffs at the bát hương ───────────────────────────────────────────
const PUFF_BURSTS = 4;
const PER_BURST = 10;
const PUFF_LIFE = 3.2;
const COUNT = PUFF_BURSTS * PER_BURST;

interface Burst {
  x: number;
  y: number;
  z: number;
  /** seconds since spawn; > PUFF_LIFE = idle */
  age: number;
}

const bursts: Burst[] = Array.from({ length: PUFF_BURSTS }, () => ({ x: 0, y: -10, z: 0, age: 99 }));

/** Emit a short puff of incense smoke at a world point (e.g. the top of a bát hương). */
export function spawnIncensePuff(x: number, y: number, z: number): void {
  let slot = bursts[0];
  for (const b of bursts) if (b.age > slot.age) slot = b;
  slot.x = x;
  slot.y = y;
  slot.z = z;
  slot.age = 0;
}

const VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 1.0, 200.0);
  vAlpha = aAlpha;
}
`;
const FRAG = /* glsl */ `
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  gl_FragColor = vec4(0.9, 0.89, 0.87, (1.0 - d) * (1.0 - d) * vAlpha);
}
`;

const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return x - Math.floor(x);
};

/** One Points draw call for every worshipper's incense puffs. */
export function IncensePuffs() {
  const geom = useRef<THREE.BufferGeometry>(null);
  const points = useRef<THREE.Points>(null);
  const buffers = useMemo(
    () => ({ position: new Float32Array(COUNT * 3), size: new Float32Array(COUNT), alpha: new Float32Array(COUNT) }),
    [],
  );
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uScale: { value: 400 } },
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    const g = geom.current;
    if (g) g.boundingSphere = new THREE.Sphere(new THREE.Vector3((TEMPLE_INNER.minX + TEMPLE_INNER.maxX) / 2, 2, 0), 9);
  }, []);

  useFrame(({ camera, size, viewport }, rawDt) => {
    const g = geom.current;
    const pts = points.current;
    if (!g || !pts) return;
    const dt = Math.min(rawDt, 0.05);
    let any = false;
    for (const b of bursts) {
      b.age += dt;
      if (b.age < PUFF_LIFE) any = true;
    }
    pts.visible = any;
    if (!any) return;
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;
    (pts.material as THREE.ShaderMaterial).uniforms.uScale.value = (size.height * viewport.dpr) / (2 * Math.tan((fov * Math.PI) / 360));
    const pos = g.attributes.position.array as Float32Array;
    const sz = g.attributes.aSize.array as Float32Array;
    const al = g.attributes.aAlpha.array as Float32Array;
    for (let bi = 0; bi < PUFF_BURSTS; bi++) {
      const b = bursts[bi];
      for (let k = 0; k < PER_BURST; k++) {
        const i = bi * PER_BURST + k;
        // particles leave one after another over the first ~1.2 s
        const t = b.age - k * 0.12;
        const u = t / (PUFF_LIFE - 1.2);
        if (t < 0 || u >= 1) {
          al[i] = 0;
          pos[i * 3 + 1] = -10;
          continue;
        }
        const ph = hash(i) * Math.PI * 2;
        pos[i * 3] = b.x + Math.sin(t * 1.6 + ph) * 0.18 * u + 0.05 * t;
        pos[i * 3 + 1] = b.y + 0.5 * (1 - Math.pow(1 - u, 1.7));
        pos[i * 3 + 2] = b.z + Math.cos(t * 1.2 + ph) * 0.18 * u;
        sz[i] = 0.06 + 0.5 * Math.sqrt(u);
        al[i] = 0.55 * Math.min(1, t / 0.3) * Math.pow(1 - u, 1.3);
      }
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  });

  return (
    <points ref={points} material={material} renderOrder={3} visible={false}>
      <bufferGeometry ref={geom}>
        <bufferAttribute attach="attributes-position" args={[buffers.position, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[buffers.size, 1]} />
        <bufferAttribute attach="attributes-aAlpha" args={[buffers.alpha, 1]} />
      </bufferGeometry>
    </points>
  );
}
