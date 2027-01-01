/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/see-through.ts
 * @description Screen-door dissolve for things that hide the character (columns, boards, worshippers).
 *              Discarding pixels keeps the materials opaque: no sorting, no extra draw calls.
 * @version 1.0.0
 * @updated 2027-01-01
 */
import type * as THREE from 'three';

/** Share of the pixels drawn, see viewShare(). */
export interface Share { value: number }

/** Material props; without a share, each instance reads its own from the `aShare` attribute. */
export function seeThrough(share?: Share): Pick<THREE.Material, 'onBeforeCompile' | 'customProgramCacheKey'> {
  return {
    onBeforeCompile: shader => {
      if (share) shader.uniforms.uShare = share;
      shader.vertexShader = `${share ? 'uniform float uShare' : 'attribute float aShare'};\nvarying float vShare;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvShare = ${share ? 'uShare' : 'aShare'};`);
      shader.fragmentShader = `varying float vShare;\n${shader.fragmentShader}`.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vShare < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;`);
    },
    customProgramCacheKey: () => `see-through-${share ? 'uniform' : 'instance'}`,
  };
}

/** Dissolve a whole model (meshes built outside JSX) by one share. */
export function makeSeeThrough(root: THREE.Object3D, share: Share): void {
  const patch = seeThrough(share);
  root.traverse(node => {
    const material = (node as THREE.Mesh).material as THREE.Material | undefined;
    if (!(node as THREE.Mesh).isMesh || !material) return;
    Object.assign(material, patch);
    material.needsUpdate = true;
  });
}
