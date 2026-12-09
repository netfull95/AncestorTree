/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/incense-smoke.tsx
 * @description "Hương khói nghi ngút": incense smoke for every burner in the hall as ONE
 *              THREE.Points draw call with a tiny soft-sprite shader. Puffs are recycled on the
 *              CPU (≈ 34 per source): they rise and slow down, curl sideways, grow, drift toward
 *              the open doors and fade. Updates stop while the camera is far from the hall.
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TEMPLE_INNER } from '../layout-data';
import { HALL_COLORS, SMOKE, type Vec3 } from './altar-config';

const VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
varying float vSeed;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 1.0, 256.0);
  vAlpha = aAlpha;
  vSeed = fract(position.x * 7.13 + position.z * 3.71);
}
`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
varying float vSeed;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  // soft puff with a little lumpy variation so overlapping sprites read as wisps
  float lump = 0.85 + 0.15 * sin((p.x + vSeed) * 6.0) * sin((p.y - vSeed) * 5.0);
  float a = (1.0 - d) * (1.0 - d) * lump * vAlpha;
  gl_FragColor = vec4(uColor, a);
}
`;

/** Updates pause when the camera is farther than this from the hall centre (m). */
const ACTIVE_RANGE = 32;

/** Deterministic 0..1 hash (render must stay pure — no Math.random in useMemo). */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface Puff {
  src: number;
  age: number;
  life: number;
  phase: number;
  curl: number;
}

function makePuffs(count: number, sourceCount: number): Puff[] {
  return Array.from({ length: count }, (_, i) => {
    const life = SMOKE.life * (0.75 + hash(i) * 0.5);
    // stagger ages so the column is already full on first sight
    return { src: i % sourceCount, age: hash(i + 0.5) * life, life, phase: hash(i + 0.25) * Math.PI * 2, curl: 0.6 + hash(i + 0.75) * 0.8 };
  });
}

export function IncenseSmoke({ sources }: { sources: Vec3[] }) {
  const count = sources.length * SMOKE.perSource;
  const geomRef = useRef<THREE.BufferGeometry>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const buffers = useMemo(
    () => ({
      position: new Float32Array(count * 3),
      size: new Float32Array(count),
      alpha: new Float32Array(count),
    }),
    [count],
  );
  const puffsRef = useRef<Puff[] | null>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uScale: { value: 400 },
          uColor: { value: new THREE.Color(...HALL_COLORS.smoke) },
        },
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  const center = useMemo(
    () => new THREE.Vector3((TEMPLE_INNER.minX + TEMPLE_INNER.maxX) / 2, 2, (TEMPLE_INNER.minZ + TEMPLE_INNER.maxZ) / 2),
    [],
  );

  useEffect(() => {
    const g = geomRef.current;
    if (!g) return;
    // static bounds covering the hall so frustum culling still works while particles move
    g.boundingSphere = new THREE.Sphere(center, 10);
  }, [center]);

  useFrame(({ camera, size, viewport }, rawDt) => {
    const g = geomRef.current;
    const pts = pointsRef.current;
    if (!g || !pts) return;
    if (camera.position.distanceTo(center) > ACTIVE_RANGE) return;
    const dt = Math.min(rawDt, 0.05);
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;
    const mat = pts.material as THREE.ShaderMaterial;
    mat.uniforms.uScale.value = (size.height * viewport.dpr) / (2 * Math.tan((fov * Math.PI) / 360));
    const position = g.attributes.position.array as Float32Array;
    const sz = g.attributes.aSize.array as Float32Array;
    const alpha = g.attributes.aAlpha.array as Float32Array;
    if (!puffsRef.current || puffsRef.current.length !== count) puffsRef.current = makePuffs(count, sources.length);
    const puffs = puffsRef.current;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      p.age += dt;
      if (p.age > p.life) {
        p.age -= p.life;
        p.phase = Math.random() * Math.PI * 2;
        p.curl = 0.6 + Math.random() * 0.8;
      }
      const t = p.age;
      const u = t / p.life;
      const s = sources[p.src];
      // rise fast near the sticks, slowing as the smoke spreads
      const rise = SMOKE.rise * p.life * (1 - Math.pow(1 - u, 1.6)) * 0.75;
      const amp = SMOKE.curl * p.curl * u;
      position[i * 3] = s[0] + SMOKE.driftX * t + Math.sin(t * 1.25 + p.phase) * amp * 0.6;
      position[i * 3 + 1] = s[1] + rise;
      position[i * 3 + 2] = s[2] + Math.cos(t * 0.9 + p.phase * 1.3) * amp;
      sz[i] = SMOKE.size0 + (SMOKE.size1 - SMOKE.size0) * Math.sqrt(u);
      const fadeIn = Math.min(1, t / 0.5);
      alpha[i] = SMOKE.alpha * fadeIn * Math.pow(1 - u, 1.4);
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} material={material} renderOrder={2}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[buffers.position, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[buffers.size, 1]} />
        <bufferAttribute attach="attributes-aAlpha" args={[buffers.alpha, 1]} />
      </bufferGeometry>
    </points>
  );
}
