/**
 * @project AncestorTree
 * @file src/components/game/character/chibi-wardrobe.ts
 * @description Vietnamese wardrobe for the procedural chibi character: tops (áo phông, sơ mi,
 *              bà ba, áo dài, tứ thân, áo khoác), bottoms (quần âu, jean, lụa, chân váy, váy xếp
 *              ly), shoes and the body accessories (gậy, túi). Garments are attached to the rig
 *              joints so they follow the limbs; long panels / skirts are animated by chibi-animation.
 * @version 1.0.0
 * @updated 2026-12-08
 */

import * as THREE from 'three';
import { SKIN, latheShape, lightness, shade, skirtShape, taperedBoard, unitGeometries } from './chibi-kit';
import type { ChibiRig, PanelPair } from './chibi-rig';

const SHOE = { male: '#3e2e26', female: '#6b3f35' } as const;

// ─── Bottoms ─────────────────────────────────────────────────────────────────

/** Skirt length below the hip joint, as a fraction of the leg length. */
const SKIRT_LEN = { child: 0.46, youth: 0.56, adult: 0.7, elder: 0.78 } as const;

export function buildBottom(rig: ChibiRig): void {
  const { kit, dims: d, config: c } = rig;
  const L = d.torsoLen;
  const skirt = c.bottom === 'chan-vay' || c.bottom === 'vay-xep-ly';
  const silk = c.bottom === 'quan-lua';
  const jean = c.bottom === 'quan-jean';
  const cloth = kit.mat(c.bottomColor, { rough: silk ? 0.5 : jean ? 0.95 : 0.85 });
  const skin = kit.mat(SKIN);
  const shoe = kit.mat(SHOE[c.gender]);

  // Pelvis (covers the hip joints between the thighs)
  kit.ball(rig.body, skirt ? skin : cloth, [d.torsoW * 0.9, L * 0.2, d.torsoD * 0.88], { pos: [0, L * 0.02, 0] });

  for (const leg of [rig.legL, rig.legR]) {
    // Thigh + shin
    if (skirt) {
      kit.limb(leg.root, skin, d.legR * 0.92, d.thighLen + d.legR * 0.5, d.legR * 0.85);
      kit.limb(leg.mid, skin, d.legR * 0.82, d.shinLen + d.legR * 0.2, d.legR * 0.72);
      // short white socks
      kit.mesh(leg.end, unitGeometries().cylinder, kit.mat('#f4f2ee'), {
        pos: [0, d.footH * 0.55, 0],
        scale: [d.legR * 0.8, d.footH * 0.9, d.legR * 0.8],
      });
    } else if (silk) {
      kit.limb(leg.root, cloth, d.legR * 1.18, d.thighLen + d.legR * 0.6, d.legR * 1.12);
      // wide straight silk leg (open frustum) so the shoe stays visible
      const h = d.shinLen - d.footH * 0.1;
      const geo = kit.own(new THREE.CylinderGeometry(d.legR * 1.1, d.legR * 1.4, h, 10, 1, true));
      kit.mesh(leg.mid, geo, kit.mat(c.bottomColor, { rough: 0.5, double: true }), { pos: [0, -h / 2, 0] });
      kit.limb(leg.mid, skin, d.legR * 0.7, d.shinLen, d.legR * 0.6);
    } else {
      kit.limb(leg.root, cloth, d.legR * 1.06, d.thighLen + d.legR * 0.6, d.legR);
      if (jean && c.age === 'child') {
        // rolled-up jeans (3/4 length) on children
        kit.limb(leg.mid, skin, d.legR * 0.82, d.shinLen + d.legR * 0.2, d.legR * 0.74);
        kit.limb(leg.mid, cloth, d.legR * 1.02, d.shinLen * 0.5, d.legR * 1.02);
        kit.mesh(leg.mid, unitGeometries().cylinder, kit.mat(shade(c.bottomColor, 1.3), { rough: 0.95 }), {
          pos: [0, -d.shinLen * 0.47, 0],
          scale: [d.legR * 1.1, d.shinLen * 0.12, d.legR * 1.1],
        });
      } else {
        kit.limb(leg.mid, cloth, d.legR * 0.98, d.shinLen + d.footH * 0.1, d.legR * 0.94);
        if (jean) {
          kit.mesh(leg.mid, unitGeometries().cylinder, kit.mat(shade(c.bottomColor, 1.3), { rough: 0.95 }), {
            pos: [0, -d.shinLen + d.footH * 0.25, 0],
            scale: [d.legR * 1.02, d.footH * 0.55, d.legR * 1.02],
          });
        }
      }
    }
    // Rounded shoe
    kit.ball(leg.end, shoe, [d.legR * 1.02, d.footH * 0.5, d.legR * 1.55], { pos: [0, 0, d.legR * 0.5] });
  }

  if (skirt) {
    const pleated = c.bottom === 'vay-xep-ly';
    const waist = L * 0.16;
    const len = waist + d.hipY * SKIRT_LEN[c.age] * (pleated ? 0.92 : 1);
    const group = new THREE.Group();
    group.position.y = waist;
    rig.body.add(group);
    const geo = kit.own(
      skirtShape(d.torsoW * 0.9, d.torsoW * (pleated ? 1.42 : 1.3), len, 0.86, pleated ? 10 : 0),
    );
    kit.mesh(group, geo, kit.mat(c.bottomColor, { double: true }));
    // when sitting the skirt folds forward over the thighs (waist → knees)
    group.userData.sitScaleY = Math.min(1, (waist + d.thighLen * 1.05) / len);
    rig.skirt = group;
  }
}

// ─── Tops ────────────────────────────────────────────────────────────────────

interface TorsoOptions {
  /** hem height (spine space, negative = below the hip joint) */
  hem: number;
  /** hem radius factor */
  flare?: number;
  /** waist factor (áo dài is fitted) */
  waist?: number;
  /** overall width factor (jacket) */
  bulk?: number;
}

function torso(rig: ChibiRig, color: string, o: TorsoOptions): void {
  const { kit, dims: d } = rig;
  const L = d.torsoLen;
  const w = d.torsoW * (o.bulk ?? 1);
  const flare = o.flare ?? 1;
  const waist = o.waist ?? 0.96;
  const geo = kit.own(
    latheShape(
      [
        [0, o.hem],
        [w * 0.92 * flare, o.hem],
        [w * 0.95 * Math.max(waist, flare * 0.97), Math.min(o.hem + L * 0.12, L * 0.1)],
        [w * waist, L * 0.32],
        [w, L * 0.6],
        [w * 0.99, L * 0.82],
        [w * 0.82, L * 0.95],
        [w * 0.45, L * 1.03],
        [0, L * 1.06],
      ],
      d.torsoD / d.torsoW,
    ),
  );
  kit.mesh(rig.spine, geo, kit.mat(color));
}

/** z of the front surface of the torso (spine space) */
function frontZ(rig: ChibiRig, bulk = 1): number {
  return rig.dims.torsoD * bulk;
}

interface SleeveOptions {
  long: boolean;
  /** forearm sleeve end radius factor (bà ba / áo dài flare) */
  cuffFlare?: number;
  cuffColor?: string;
}

function sleeves(rig: ChibiRig, color: string, o: SleeveOptions): void {
  const { kit, dims: d } = rig;
  const cloth = kit.mat(color);
  const skin = kit.mat(SKIN);
  for (const arm of [rig.armL, rig.armR]) {
    if (o.long) {
      kit.limb(arm.root, cloth, d.armR * 1.12, d.upperArm + d.armR * 0.6, d.armR * 1.04);
      kit.limb(arm.mid, cloth, d.armR * 1.04, d.foreArm + d.armR * 0.3, d.armR * (o.cuffFlare ?? 1));
      if (o.cuffColor) {
        kit.mesh(arm.mid, unitGeometries().cylinder, kit.mat(o.cuffColor), {
          pos: [0, -d.foreArm + d.armR * 0.35, 0],
          scale: [d.armR * (o.cuffFlare ?? 1) * 1.08, d.armR * 0.6, d.armR * (o.cuffFlare ?? 1) * 1.08],
        });
      }
    } else {
      kit.limb(arm.root, skin, d.armR * 0.95, d.upperArm + d.armR * 0.5, d.armR * 0.9);
      kit.limb(arm.mid, skin, d.armR * 0.9, d.foreArm + d.armR * 0.2, d.armR * 0.82);
      kit.limb(arm.root, cloth, d.armR * 1.28, d.upperArm * 0.55 + d.armR * 0.3, d.armR * 1.22);
    }
  }
}

function buttons(rig: ChibiRig, color: string, count: number, from: number, to: number, z: number): void {
  const { kit, dims: d } = rig;
  for (let i = 0; i < count; i++) {
    const y = from + ((to - from) * i) / Math.max(1, count - 1);
    kit.dot(rig.spine, color, [d.r * 0.035, d.r * 0.035, d.r * 0.02], { pos: [0, y, z] });
  }
}

/** Front / back tunic panels hinged at the waist (body space), two segments each. */
function panel(
  rig: ChibiRig,
  color: string,
  z: number,
  widths: [number, number, number],
  lengths: [number, number],
  split = 0,
): PanelPair {
  const { kit, dims: d } = rig;
  const mat = kit.mat(color, { double: true, rough: 0.6 });
  const upper = new THREE.Group();
  upper.position.set(0, d.torsoLen * 0.14, z);
  rig.body.add(upper);
  const lower = new THREE.Group();
  lower.position.y = -lengths[0];
  upper.add(lower);
  const t = d.r * 0.03;
  const parts = split > 0 ? [-1, 1] : [0];
  for (const side of parts) {
    const scale = split > 0 ? (1 - split) / 2 : 1;
    const x = side * (widths[1] * (1 + split)) * 0.25;
    const g1 = kit.own(taperedBoard(widths[0] * scale, widths[1] * scale, lengths[0] + t, t));
    kit.mesh(upper, g1, mat, { pos: [x, 0, 0] });
    const g2 = kit.own(taperedBoard(widths[1] * scale, widths[2] * scale, lengths[1], t));
    kit.mesh(lower, g2, mat, { pos: [x, 0, 0] });
  }
  return { upper, lower };
}

function hueDistance(a: string, b: string): number {
  const ha = { h: 0, s: 0, l: 0 };
  const hb = { h: 0, s: 0, l: 0 };
  new THREE.Color(a).getHSL(ha);
  new THREE.Color(b).getHSL(hb);
  const dh = Math.abs(ha.h - hb.h);
  return Math.min(dh, 1 - dh) + Math.abs(ha.s - hb.s) * 0.3 + Math.abs(ha.l - hb.l) * 0.3;
}

export function buildTop(rig: ChibiRig): void {
  const { kit, dims: d, config: c } = rig;
  const L = d.torsoLen;
  const w = d.torsoW;
  const col = c.topColor;
  const fz = frontZ(rig);
  switch (c.top) {
    case 'ao-phong': {
      torso(rig, col, { hem: -L * 0.08, flare: 1.02 });
      sleeves(rig, col, { long: false });
      // ribbed round neck
      kit.mesh(rig.spine, kit.own(new THREE.TorusGeometry(w * 0.42, d.r * 0.04, 4, 14)), kit.mat(shade(col, 0.85)), {
        pos: [0, L * 1.0, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [1, d.torsoD / d.torsoW, 1],
        shadow: false,
      });
      break;
    }
    case 'ao-so-mi': {
      torso(rig, col, { hem: -L * 0.06 });
      sleeves(rig, col, { long: true, cuffColor: shade(col, 0.92) });
      const light = shade(col, lightness(col) > 0.8 ? 0.94 : 1.15);
      for (const s of [-1, 1]) {
        kit.box(rig.spine, light, [w * 0.36, L * 0.07, d.r * 0.04], {
          pos: [s * w * 0.2, L * 0.97, fz * 0.62],
          rot: [-0.55, s * 0.35, s * 0.55],
          shadow: false,
        });
      }
      kit.box(rig.spine, shade(col, 0.9), [w * 0.12, L * 0.82, d.r * 0.03], { pos: [0, L * 0.45, fz * 0.99], shadow: false });
      buttons(rig, shade(col, 0.7), 4, L * 0.78, L * 0.12, fz * 1.02);
      break;
    }
    case 'ao-ba-ba': {
      torso(rig, col, { hem: -L * 0.24, flare: 1.14 });
      sleeves(rig, col, { long: true, cuffFlare: 1.45 });
      buttons(rig, shade(col, 0.72), 5, L * 0.86, L * 0.02, fz * 1.01);
      // soft round neckline
      kit.mesh(rig.spine, kit.own(new THREE.TorusGeometry(w * 0.4, d.r * 0.03, 4, 14)), kit.mat(shade(col, 0.88)), {
        pos: [0, L * 1.0, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [1, d.torsoD / d.torsoW, 1],
        shadow: false,
      });
      break;
    }
    case 'ao-dai': {
      torso(rig, col, { hem: -L * 0.08, waist: 0.9 });
      sleeves(rig, col, { long: true });
      // mandarin collar
      kit.mesh(rig.spine, unitGeometries().cylinder, kit.mat(col), {
        pos: [0, L * 1.02, 0],
        scale: [w * 0.4, L * 0.16, d.torsoD * 0.45],
      });
      const female = c.gender === 'female';
      if (female) {
        // diagonal closure (tà áo) from the collar to under the right arm
        kit.box(rig.spine, shade(col, 0.78), [w * 0.75, d.r * 0.035, d.r * 0.03], {
          pos: [-w * 0.42, L * 0.86, fz * 0.88],
          rot: [0, 0.35, 0.42],
          shadow: false,
        });
      } else {
        buttons(rig, shade(col, 0.7), 3, L * 0.92, L * 0.7, fz * 0.95);
      }
      const upLen = d.thighLen + L * 0.14;
      const lowLen = d.shinLen * (female ? 0.78 : 0.3);
      rig.front = panel(rig, col, fz * 0.66, [w * 1.4, w * 1.6, w * 1.7], [upLen, lowLen]);
      rig.back = panel(rig, col, -fz * 0.66, [w * 1.4, w * 1.6, w * 1.7], [upLen, lowLen]);
      break;
    }
    case 'ao-tu-than': {
      torso(rig, col, { hem: -L * 0.05 });
      sleeves(rig, col, { long: true, cuffColor: shade(col, 0.8) });
      const yem = hueDistance(col, '#d94a3d') < 0.1 ? '#f2c14e' : '#d94a3d';
      const sash = yem === '#f2c14e' ? '#7fb069' : '#f2c14e';
      // yếm (bodice) showing through the open front, with the tunic edges
      kit.box(rig.spine, yem, [w * 0.62, L * 0.62, d.r * 0.05], { pos: [0, L * 0.6, fz * 0.97], shadow: false });
      for (const s of [-1, 1]) {
        kit.box(rig.spine, shade(col, 0.75), [w * 0.12, L * 0.72, d.r * 0.06], {
          pos: [s * w * 0.36, L * 0.58, fz * 0.98],
          rot: [0, 0, s * 0.16],
          shadow: false,
        });
      }
      // sash around the waist + hanging ends
      kit.mesh(rig.spine, kit.own(new THREE.TorusGeometry(w * 0.95, d.r * 0.08, 5, 16)), kit.mat(sash), {
        pos: [0, L * 0.18, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [1, d.torsoD / d.torsoW, 1],
      });
      for (const s of [-1, 1]) {
        const tail = new THREE.Group();
        tail.position.set(s * w * 0.14, L * 0.16, fz * 1.02);
        tail.userData.baseX = -0.05;
        tail.userData.baseZ = s * 0.06;
        rig.body.add(tail);
        kit.box(tail, sash, [w * 0.16, L * 0.62, d.r * 0.03], { pos: [0, -L * 0.31, 0] });
        rig.swings.push(tail);
      }
      const upLen = d.thighLen + L * 0.14;
      rig.back = panel(rig, col, -fz * 0.74, [w * 1.4, w * 1.6, w * 1.7], [upLen, d.shinLen * 0.6]);
      rig.front = panel(rig, shade(col, 0.95), fz * 0.8, [w * 1.4, w * 1.5, w * 1.5], [upLen, d.shinLen * 0.25], 0.18);
      break;
    }
    case 'ao-khoac': {
      const bulk = 1.07;
      torso(rig, col, { hem: -L * 0.1, bulk });
      sleeves(rig, col, { long: true, cuffColor: shade(col, 0.82) });
      const inner = lightness(col) > 0.7 ? '#3a3f4f' : '#f4f1ea';
      const fzb = frontZ(rig, bulk);
      kit.box(rig.spine, inner, [w * 0.4, L * 0.86, d.r * 0.04], { pos: [0, L * 0.47, fzb * 0.98], shadow: false });
      for (const s of [-1, 1]) {
        kit.box(rig.spine, shade(col, 0.82), [w * 0.08, L * 0.92, d.r * 0.05], {
          pos: [s * w * 0.24, L * 0.46, fzb * 0.99],
          shadow: false,
        });
        kit.box(rig.spine, shade(col, 0.88), [w * 0.32, L * 0.16, d.r * 0.04], {
          pos: [s * w * 0.56, L * 0.16, fzb * 0.86],
          rot: [0, s * 0.55, 0],
          shadow: false,
        });
      }
      // collar + hem band
      kit.mesh(rig.spine, kit.own(new THREE.TorusGeometry(w * 0.5, d.r * 0.08, 5, 14)), kit.mat(shade(col, 0.88)), {
        pos: [0, L * 0.98, 0],
        rot: [Math.PI / 2 - 0.25, 0, 0],
        scale: [1, d.torsoD / d.torsoW, 1],
      });
      kit.mesh(rig.spine, kit.own(new THREE.TorusGeometry(w * bulk * 0.92, d.r * 0.05, 4, 16)), kit.mat(shade(col, 0.85)), {
        pos: [0, -L * 0.08, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [1, d.torsoD / d.torsoW, 1],
        shadow: false,
      });
      break;
    }
  }
}

// ─── Body accessories ────────────────────────────────────────────────────────

/** Arm pose (rad) the elder keeps on the cane-holding left arm. */
export const CANE_ARM_X = -0.3;
export const CANE_ELBOW_X = -0.35;

export function buildAccessories(rig: ChibiRig): void {
  const { kit, dims: d, config: c } = rig;
  const L = d.torsoLen;
  if (c.accessories.includes('gay')) {
    // Hand height in the cane pose (approx.) → the cane reaches the ground
    const reach =
      d.upperArm * Math.cos(CANE_ARM_X) + d.foreArm * Math.cos(CANE_ARM_X + CANE_ELBOW_X) + d.handR * 0.6;
    const len = d.hipY + d.shoulderY - reach;
    const cane = new THREE.Group();
    cane.position.set(0, -d.handR * 0.6, d.handR * 0.2);
    rig.armL.end.add(cane);
    const wood = kit.mat('#7a5232');
    const rad = d.r * 0.05;
    kit.mesh(cane, unitGeometries().cylinder, wood, { pos: [0, -len / 2 + d.handR, 0], scale: [rad, len + d.handR * 2, rad] });
    kit.mesh(cane, kit.own(new THREE.TorusGeometry(d.handR * 0.9, rad, 4, 10, Math.PI)), wood, {
      pos: [0, d.handR * 2, d.handR * 0.9],
      rot: [0, Math.PI / 2, 0],
    });
    rig.cane = cane;
  }
  if (c.accessories.includes('tui')) {
    const leather = '#a8683f';
    const bagX = -d.torsoW * 1.02;
    const bagY = L * 0.14;
    kit.box(rig.spine, leather, [d.r * 0.2, d.r * 0.42, d.r * 0.5], { pos: [bagX, bagY, d.torsoD * 0.2] });
    kit.box(rig.spine, shade(leather, 0.8), [d.r * 0.04, d.r * 0.18, d.r * 0.52], {
      pos: [bagX - d.r * 0.1, bagY + d.r * 0.08, d.torsoD * 0.2],
      shadow: false,
    });
    // strap from the left shoulder across the chest to the bag
    const a = new THREE.Vector3(d.torsoW * 0.6, L * 0.98, d.torsoD * 0.55);
    const b = new THREE.Vector3(bagX + d.r * 0.05, bagY + d.r * 0.2, d.torsoD * 0.55);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.z = d.torsoD * 1.04;
    const len = a.distanceTo(b);
    kit.box(rig.spine, shade(leather, 0.85), [d.r * 0.07, len, d.r * 0.03], {
      pos: [mid.x, mid.y, mid.z],
      rot: [0, 0, Math.atan2(b.x - a.x, a.y - b.y)],
      shadow: false,
    });
  }
}
