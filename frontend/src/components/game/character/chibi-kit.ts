/**
 * @project AncestorTree
 * @file src/components/game/character/chibi-kit.ts
 * @description Per-character resource kit for the procedural chibi character: flat-shaded
 *              material cache (per colour), owned geometries (disposed with the character),
 *              shared unit geometries (created once, never disposed) and small mesh helpers.
 * @version 1.0.0
 * @updated 2026-12-08
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ─── Shared unit geometries (scaled per mesh, never disposed) ────────────────

interface UnitGeometries {
  /** Rounded low-poly sphere (head, body parts) */
  sphere: THREE.SphereGeometry;
  /** Coarse sphere (small details: eyes, buttons) */
  dot: THREE.SphereGeometry;
  box: THREE.BoxGeometry;
  /** 12-sided cylinder, height 1, centred */
  cylinder: THREE.CylinderGeometry;
}

let units: UnitGeometries | null = null;

export function unitGeometries(): UnitGeometries {
  if (!units) {
    units = {
      sphere: new THREE.SphereGeometry(1, 18, 12),
      dot: new THREE.SphereGeometry(1, 8, 6),
      box: new THREE.BoxGeometry(1, 1, 1),
      cylinder: new THREE.CylinderGeometry(1, 1, 1, 12),
    };
  }
  return units;
}

// ─── Colour helpers ──────────────────────────────────────────────────────────

/** Soft skin tone shared by every character */
export const SKIN = '#f7d6b8';

/** Returns `color` multiplied by `factor` (clamped) as a hex string. */
export function shade(color: string, factor: number): string {
  const c = new THREE.Color(color).multiplyScalar(factor);
  c.r = Math.min(1, c.r);
  c.g = Math.min(1, c.g);
  c.b = Math.min(1, c.b);
  return `#${c.getHexString()}`;
}

/** Linear mix of two colours (t = 0 → a, 1 → b). */
export function mix(a: string, b: string, t: number): string {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

/** Perceived lightness 0..1 */
export function lightness(color: string): number {
  const c = new THREE.Color(color);
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

// ─── Kit ─────────────────────────────────────────────────────────────────────

export interface MaterialOptions {
  /** roughness (default 0.85; silk ≈ 0.5) */
  rough?: number;
  /** render both faces (open shells such as hair curtains) */
  double?: boolean;
  /** smooth shading instead of flat (tiny details) */
  smooth?: boolean;
}

export interface MeshOptions {
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number] | number;
  /** cast shadows (default true) */
  shadow?: boolean;
  name?: string;
}

/** Owns every material / non-shared geometry created for one character instance. */
export class ChibiKit {
  private readonly materials = new Map<string, THREE.MeshStandardMaterial>();
  private readonly geometries: THREE.BufferGeometry[] = [];

  mat(color: string, opts: MaterialOptions = {}): THREE.MeshStandardMaterial {
    const rough = opts.rough ?? 0.85;
    const key = `${color}|${rough}|${opts.double ? 1 : 0}|${opts.smooth ? 1 : 0}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: rough,
        metalness: 0,
        flatShading: !opts.smooth,
        side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  /** Registers a geometry created for this character so it is disposed with it. */
  own<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, o: MeshOptions = {}): THREE.Mesh {
    const m = new THREE.Mesh(geometry, material);
    if (o.pos) m.position.set(o.pos[0], o.pos[1], o.pos[2]);
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.scale !== undefined) {
      if (typeof o.scale === 'number') m.scale.setScalar(o.scale);
      else m.scale.set(o.scale[0], o.scale[1], o.scale[2]);
    }
    m.castShadow = o.shadow ?? true;
    m.receiveShadow = false;
    if (o.name) m.name = o.name;
    parent.add(m);
    return m;
  }

  /** Ellipsoid with radii (x, y, z) */
  ball(parent: THREE.Object3D, color: string | THREE.Material, radii: [number, number, number], o: MeshOptions = {}): THREE.Mesh {
    const material = typeof color === 'string' ? this.mat(color) : color;
    return this.mesh(parent, unitGeometries().sphere, material, { ...o, scale: radii });
  }

  /** Small coarse ellipsoid (facial details, buttons) — no shadow */
  dot(parent: THREE.Object3D, color: string, radii: [number, number, number], o: MeshOptions = {}): THREE.Mesh {
    return this.mesh(parent, unitGeometries().dot, this.mat(color, { smooth: true }), { shadow: false, ...o, scale: radii });
  }

  /** Box with full sizes (x, y, z) */
  box(parent: THREE.Object3D, color: string, size: [number, number, number], o: MeshOptions = {}): THREE.Mesh {
    return this.mesh(parent, unitGeometries().box, this.mat(color), { ...o, scale: size });
  }

  /** Capsule hanging down from the parent origin (limb), radius r, total length len. */
  limb(parent: THREE.Object3D, material: THREE.Material, r: number, len: number, rBottom = r): THREE.Mesh {
    const geo = this.own(taperedCapsule(r, rBottom, len));
    return this.mesh(parent, geo, material);
  }

  dispose(): void {
    for (const m of this.materials.values()) m.dispose();
    for (const g of this.geometries) g.dispose();
    this.materials.clear();
    this.geometries.length = 0;
  }
}

// ─── Geometry builders (owned per character) ─────────────────────────────────

/**
 * Capsule from y = 0 (top, radius rTop) down to y = -len (bottom, radius rBottom), built as a
 * lathe so both ends are rounded. Used for arms and legs.
 */
export function taperedCapsule(rTop: number, rBottom: number, len: number, segments = 10): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const capSteps = 3;
  // bottom cap (from the pole up)
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(a) * rBottom, -len + rBottom - Math.cos(a) * rBottom));
  }
  // top cap (from the equator to the pole)
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(a) * rTop, -rTop + Math.sin(a) * rTop));
  }
  pts[pts.length - 1].x = 0.0001;
  pts[0].x = 0.0001;
  return new THREE.LatheGeometry(pts, segments);
}

/** Lathe from a profile of [radius, y] pairs (bottom → top), elliptic in z by `depth`. */
export function latheShape(profile: [number, number][], depth: number, segments = 14): THREE.LatheGeometry {
  const geo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)),
    segments,
  );
  geo.scale(1, 1, depth);
  return geo;
}

/** Thin board, `wTop` wide at y = 0 and `wBottom` at y = -h, thickness `d` (áo dài panels). */
export function taperedBoard(wTop: number, wBottom: number, h: number, d: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1, 2, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) + 0.5; // 1 top, 0 bottom
    const w = wBottom + (wTop - wBottom) * t;
    pos.setXYZ(i, pos.getX(i) * w, (t - 1) * h, pos.getZ(i) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Skirt frustum from y = 0 (rTop) down to y = -h (rBottom); `pleats` > 0 makes a zig-zag rim. */
export function skirtShape(rTop: number, rBottom: number, h: number, depth: number, pleats = 0): THREE.CylinderGeometry {
  const seg = pleats > 0 ? pleats * 2 : 14;
  const geo = new THREE.CylinderGeometry(rTop, rBottom, h, seg, 2, true);
  geo.translate(0, -h / 2, 0);
  if (pleats > 0) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const idx = Math.round(((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / pleats));
      if (idx % 2 === 1) {
        const k = 1 - 0.09 * (0.3 + 0.7 * (-pos.getY(i) / h));
        pos.setX(i, x * k);
        pos.setZ(i, z * k);
      }
    }
  }
  geo.scale(1, 1, depth);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Draw-call reduction: under every joint, the direct child meshes sharing a material are merged
 * into a single mesh (their local transforms baked in). Joint groups themselves are kept, so
 * the animation is unaffected. Merged geometries are owned by the kit.
 */
export function mergeByMaterial(root: THREE.Object3D, kit: ChibiKit): void {
  const parents: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) parents.push(o);
  });
  for (const parent of parents) {
    const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
    for (const child of parent.children) {
      if (!(child instanceof THREE.Mesh) || Array.isArray(child.material) || child.children.length > 0) continue;
      const list = byMaterial.get(child.material) ?? [];
      list.push(child);
      byMaterial.set(child.material, list);
    }
    for (const [material, meshes] of byMaterial) {
      if (meshes.length < 2) continue;
      const parts = meshes.map((m) => {
        m.updateMatrix();
        const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
        // keep only the attributes every part has
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        return g;
      });
      const merged = mergeGeometries(parts, false);
      for (const p of parts) p.dispose();
      if (!merged) continue;
      kit.own(merged);
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = meshes.some((m) => m.castShadow);
      for (const m of meshes) parent.remove(m);
      parent.add(mesh);
    }
  }
}
