/**
 * @project AncestorTree
 * @file src/components/game/character/chibi-head.ts
 * @description Head of the procedural chibi character: friendly face (eyes with highlights,
 *              brows, small smile, blush), hair styles (ngắn, húi cua, rẽ ngôi, hói đỉnh, dài
 *              thẳng, đuôi ngựa, tết, búi, ngang vai, hai bím), headwear (nón lá, khăn đóng, khăn
 *              vấn, mũ lưỡi trai) and glasses.
 * @version 1.0.1
 * @updated 2026-12-09
 */

import * as THREE from 'three';
import { hairColorHex } from '../character-config';
import { SKIN, lightness, mix, shade, unitGeometries } from './chibi-kit';
import type { ChibiRig } from './chibi-rig';

/** Head ellipsoid radii as factors of r */
const HEAD = { x: 1.02, y: 0.97, z: 0.95 } as const;

/** z of the face surface at (x, y) (head space, centred on the skull). */
function faceZ(r: number, x: number, y: number): number {
  const k = 1 - (x / (HEAD.x * r)) ** 2 - (y / (HEAD.y * r)) ** 2;
  return HEAD.z * r * Math.sqrt(Math.max(0, k));
}

function addSwing(rig: ChibiRig, parent: THREE.Object3D, pos: [number, number, number], baseX: number, baseZ = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.userData.baseX = baseX;
  g.userData.baseZ = baseZ;
  g.rotation.set(baseX, 0, baseZ);
  parent.add(g);
  rig.swings.push(g);
  return g;
}

export function buildHead(rig: ChibiRig): void {
  const { kit, dims: d, config: c } = rig;
  const r = d.r;
  const skull = new THREE.Group();
  skull.position.y = d.headLift;
  rig.head.add(skull);

  // Head + ears
  kit.ball(skull, SKIN, [HEAD.x * r, HEAD.y * r, HEAD.z * r]);
  for (const s of [-1, 1]) kit.ball(skull, SKIN, [r * 0.14, r * 0.2, r * 0.1], { pos: [s * r * 0.99, -r * 0.1, -r * 0.02] });

  buildFace(rig, skull);
  buildHair(rig, skull);
  buildHeadwear(rig, skull);
  if (c.accessories.includes('kinh')) buildGlasses(rig, skull);
}

function buildFace(rig: ChibiRig, skull: THREE.Group): void {
  const { kit, dims: d, config: c } = rig;
  const r = d.r;
  const child = c.age === 'child';
  const elder = c.age === 'elder';
  const hair = hairColorHex(c.hairColor);
  const eyeY = -r * 0.08;
  const eyeX = r * 0.34;
  const eyeS = child ? 1.15 : 1;
  for (const s of [-1, 1]) {
    const x = s * eyeX;
    const z = faceZ(r, x, eyeY);
    kit.dot(skull, '#2a2020', [r * 0.085 * eyeS, r * (elder ? 0.075 : 0.11) * eyeS, r * 0.05], {
      pos: [x, eyeY, z - r * 0.015],
      rot: [0, s * 0.35, 0],
    });
    kit.dot(skull, '#ffffff', [r * 0.03, r * 0.03, r * 0.02], {
      pos: [x + r * 0.03, eyeY + r * 0.04, z + r * 0.025],
    });
    // brows
    const by = eyeY + r * (elder ? 0.2 : 0.22);
    kit.box(skull, lightness(hair) > 0.5 ? '#9a9590' : shade(hair, 1.1), [r * 0.2, r * 0.04, r * 0.03], {
      pos: [x, by, faceZ(r, x, by) + r * 0.005],
      rot: [-0.2, s * 0.35, s * (elder ? 0.18 : -0.06)],
      shadow: false,
    });
    // blush
    const bx = s * r * 0.55;
    const byy = -r * 0.27;
    kit.dot(skull, c.gender === 'female' || child ? '#f4a09a' : '#f0b4a4', [r * 0.12, r * 0.065, r * 0.03], {
      pos: [bx, byy, faceZ(r, bx, byy) - r * 0.01],
      rot: [0.2, s * 0.55, 0],
    });
  }
  // nose + smile
  kit.dot(skull, shade(SKIN, 0.92), [r * 0.06, r * 0.05, r * 0.05], { pos: [0, -r * 0.2, faceZ(r, 0, -r * 0.2)] });
  const my = -r * 0.3;
  kit.mesh(skull, kit.own(new THREE.TorusGeometry(r * 0.09, r * 0.022, 4, 10, Math.PI)), kit.mat('#b65a54', { smooth: true }), {
    pos: [0, my + r * 0.04, faceZ(r, 0, my) - r * 0.005],
    rot: [0.35, 0, Math.PI],
    shadow: false,
  });
  // grandpa beard
  if (elder && c.gender === 'male') {
    const beard = mix(hair, '#ffffff', 0.25);
    kit.ball(skull, beard, [r * 0.15, r * 0.24, r * 0.1], { pos: [0, -r * 0.74, faceZ(r, 0, -r * 0.6) - r * 0.08], rot: [0.35, 0, 0] });
    for (const s of [-1, 1]) {
      kit.dot(skull, beard, [r * 0.12, r * 0.04, r * 0.04], {
        pos: [s * r * 0.1, -r * 0.24, faceZ(r, s * r * 0.1, -r * 0.24) + r * 0.01],
        rot: [0, 0, s * -0.3],
      });
    }
  }
}

function capGeometry(rig: ChibiRig, thetaStart: number, thetaLength: number, phiStart = 0, phiLength = 2): THREE.SphereGeometry {
  return rig.kit.own(
    new THREE.SphereGeometry(1, 16, 9, phiStart * Math.PI, phiLength * Math.PI, thetaStart * Math.PI, thetaLength * Math.PI),
  );
}

function buildHair(rig: ChibiRig, skull: THREE.Group): void {
  const { kit, dims: d, config: c } = rig;
  const r = d.r;
  const color = c.hair === 'hui-cua' ? mix(hairColorHex(c.hairColor), SKIN, 0.3) : hairColorHex(c.hairColor);
  const mat = kit.mat(color);
  const shell = kit.mat(color, { double: true });
  const covered = c.headwear === 'khan-dong' || c.headwear === 'mu-luoi-trai';
  const tilt = -0.62;

  // Base: top cap, or just a band at the sides / back (balding style or under a hat)
  if (c.hair === 'hoi-dinh' || covered) {
    // sides + back only (phi π·0.85 … π·2.15 = left ear → back → right ear)
    kit.mesh(skull, capGeometry(rig, 0.36, 0.22, 0.85, 1.3), shell, { rot: [tilt * 0.6, 0, 0], scale: r * 1.04 });
  } else if (c.hair === 'hui-cua') {
    kit.mesh(skull, capGeometry(rig, 0, 0.5), mat, { rot: [tilt, 0, 0], scale: [r * 1.04, r * 1.0, r * 1.02] });
  } else {
    kit.mesh(skull, capGeometry(rig, 0, 0.55), mat, { rot: [tilt, 0, 0], scale: [r * 1.07, r * 1.04, r * 1.06] });
  }

  const fringe = () =>
    kit.ball(skull, mat, [r * 0.62, r * 0.17, r * 0.3], { pos: [r * 0.06, r * 0.72, r * 0.52], rot: [0.75, 0, -0.1] });
  const curtain = (thetaStart: number, thetaLen: number, top: number, bottom: number, r1: number, r2: number) => {
    const h = top - bottom;
    const geo = kit.own(new THREE.CylinderGeometry(r1, r2, h, 16, 1, true, thetaStart * Math.PI, thetaLen * Math.PI));
    kit.mesh(skull, geo, shell, { pos: [0, top - h / 2, 0], scale: [1, 1, 0.92] });
  };

  switch (c.hair) {
    case 'ngan':
      if (!covered) fringe();
      break;
    case 're-ngoi':
      if (!covered) {
        kit.ball(skull, mat, [r * 0.78, r * 0.3, r * 0.62], { pos: [-r * 0.18, r * 0.74, r * 0.3], rot: [0.35, 0, 0.22] });
        kit.ball(skull, mat, [r * 0.5, r * 0.24, r * 0.5], { pos: [r * 0.5, r * 0.64, r * 0.25], rot: [0.3, 0, -0.35] });
      }
      break;
    case 'dai-thang':
      curtain(0.38, 1.24, covered ? r * 0.05 : r * 0.3, -r * 1.85, r * 1.07, r * 1.14);
      if (!covered) fringe();
      for (const s of [-1, 1]) kit.ball(skull, mat, [r * 0.17, r * 0.62, r * 0.15], { pos: [s * r * 0.9, -r * 0.42, r * 0.28] });
      break;
    case 'ngang-vai':
      curtain(0.3, 1.4, covered ? r * 0.05 : r * 0.3, -r * 1.05, r * 1.08, r * 1.2);
      if (!covered) fringe();
      break;
    case 'duoi-ngua': {
      kit.ball(skull, mat, [r * 0.24, r * 0.24, r * 0.24], { pos: [0, r * 0.36, -r * 1.04] });
      kit.ball(skull, '#e0505a', [r * 0.16, r * 0.1, r * 0.1], { pos: [0, r * 0.42, -r * 1.2] });
      const tail = addSwing(rig, skull, [0, r * 0.36, -r * 1.16], 0.3);
      kit.limb(tail, mat, r * 0.24, r * 1.45, r * 0.1);
      break;
    }
    case 'tet': {
      const braid = addSwing(rig, skull, [0, -r * 0.2, -r * 0.98], 0.14);
      for (let i = 0; i < 6; i++) {
        const k = 1 - i * 0.07;
        kit.ball(braid, mat, [r * 0.22 * k, r * 0.18 * k, r * 0.2 * k], { pos: [(i % 2 ? 1 : -1) * r * 0.03, -r * 0.27 * i, 0] });
      }
      kit.ball(braid, '#dc3c3c', [r * 0.16, r * 0.08, r * 0.12], { pos: [0, -r * 1.55, 0] });
      kit.limb(braid, mat, r * 0.1, r * 0.3, r * 0.04).position.y = -r * 1.58;
      break;
    }
    case 'buoi':
      if (c.headwear !== 'khan-van' && !covered) {
        kit.ball(skull, mat, [r * 0.44, r * 0.4, r * 0.4], { pos: [0, r * 0.72, -r * 0.7] });
        kit.mesh(skull, unitGeometries().cylinder, kit.mat('#8a5a32'), {
          pos: [0, r * 0.8, -r * 0.7],
          rot: [0, 0, Math.PI / 2 - 0.3],
          scale: [r * 0.03, r * 0.95, r * 0.03],
        });
      }
      break;
    case 'hai-bim':
      for (const s of [-1, 1]) {
        const tail = addSwing(rig, skull, [s * r * 1.0, r * 0.22, -r * 0.25], 0.15, s * 0.55);
        kit.ball(tail, mat, [r * 0.2, r * 0.2, r * 0.2]);
        kit.limb(tail, mat, r * 0.2, r * 0.95, r * 0.08);
        kit.ball(tail, '#f06a7a', [r * 0.09, r * 0.14, r * 0.14], { pos: [s * r * 0.06, r * 0.08, 0] });
      }
      break;
    case 'hui-cua':
    case 'hoi-dinh':
      break;
  }
}

function buildHeadwear(rig: ChibiRig, skull: THREE.Group): void {
  const { kit, dims: d, config: c } = rig;
  const r = d.r;
  switch (c.headwear) {
    case 'none':
      return;
    case 'non-la': {
      const hat = new THREE.Group();
      hat.position.y = r * 0.5;
      hat.rotation.x = -0.12;
      skull.add(hat);
      const h = r * 1.05;
      kit.mesh(hat, kit.own(new THREE.ConeGeometry(r * 1.8, h, 20, 2)), kit.mat('#e8d49a'), { pos: [0, h / 2, 0] });
      // woven rings
      for (const k of [0.3, 0.62]) {
        kit.mesh(hat, kit.own(new THREE.TorusGeometry(r * 1.8 * (1 - k), r * 0.018, 3, 20)), kit.mat('#cbb57a'), {
          pos: [0, h * k, 0],
          rot: [Math.PI / 2, 0, 0],
          shadow: false,
        });
      }
      // chin strap
      kit.mesh(skull, kit.own(new THREE.TorusGeometry(r * 1.0, r * 0.025, 3, 16, Math.PI)), kit.mat('#f1ebe0'), {
        pos: [0, -r * 0.02, r * 0.18],
        rot: [0.2, 0, Math.PI],
        scale: [1.0, 1.0, 1],
        shadow: false,
      });
      return;
    }
    case 'khan-dong': {
      const khan = new THREE.Group();
      khan.rotation.x = -0.12;
      skull.add(khan);
      const torus = kit.own(new THREE.TorusGeometry(1, 0.1, 6, 18));
      const rings: [number, number][] = [
        [0.3, 1.02],
        [0.48, 1.03],
        [0.66, 0.98],
      ];
      rings.forEach(([y, s], i) => {
        kit.mesh(khan, torus, kit.mat(i % 2 ? '#2f3778' : '#23285a'), { pos: [0, r * y, 0], rot: [Math.PI / 2, 0, 0], scale: r * s });
      });
      kit.mesh(khan, unitGeometries().cylinder, kit.mat('#23285a'), { pos: [0, r * 0.86, 0], scale: [r * 0.92, r * 0.22, r * 0.9] });
      return;
    }
    case 'khan-van': {
      // Khăn vấn: a thick cloth band wrapped horizontally around the head — the FRONT sits
      // higher (forehead stays visible), the BACK drops lower over the bun/nape.
      // Torus lies in the XY plane; rot.x = π/2 makes it horizontal, then a NEGATIVE extra
      // tilt raises the front (+Z) and lowers the back.
      const color = '#3a2a36';
      const band = new THREE.Group();
      band.position.set(0, r * 0.42, -r * 0.05);
      band.rotation.x = -0.34;
      skull.add(band);
      kit.mesh(band, kit.own(new THREE.TorusGeometry(r * 0.98, r * 0.17, 8, 22)), kit.mat(color), {
        rot: [Math.PI / 2, 0, 0],
      });
      kit.mesh(band, kit.own(new THREE.TorusGeometry(r * 0.9, r * 0.12, 6, 22)), kit.mat(shade(color, 1.35)), {
        pos: [0, r * 0.16, -r * 0.02],
        rot: [Math.PI / 2, 0, 0],
      });
      // diagonal fold across the front where the wrap crosses
      kit.box(band, shade(color, 0.85), [r * 0.5, r * 0.09, r * 0.12], {
        pos: [0, r * 0.08, r * 0.98],
        rot: [0, 0, 0.35],
        shadow: false,
      });
      return;
    }
    case 'mu-luoi-trai': {
      const color = shade(c.topColor, lightness(c.topColor) > 0.85 ? 0.95 : 0.9);
      const cap = new THREE.Group();
      cap.position.y = r * 0.06;
      cap.rotation.x = -0.16;
      skull.add(cap);
      kit.mesh(cap, capGeometry(rig, 0, 0.5), kit.mat(color), { scale: [r * 1.09, r * 1.02, r * 1.09] });
      kit.dot(cap, shade(color, 0.8), [r * 0.08, r * 0.05, r * 0.08], { pos: [0, r * 1.02, 0] });
      kit.mesh(
        cap,
        kit.own(new THREE.CylinderGeometry(r * 0.82, r * 0.82, r * 0.05, 14, 1, false, -Math.PI / 2, Math.PI)),
        kit.mat(shade(color, 0.85)),
        { pos: [0, r * 0.12, r * 0.55], rot: [0.12, 0, 0] },
      );
      return;
    }
  }
}

function buildGlasses(rig: ChibiRig, skull: THREE.Group): void {
  const { kit, dims: d } = rig;
  const r = d.r;
  const frame = kit.mat(rig.config.age === 'elder' ? '#8a6a3a' : '#3a302c');
  const ring = kit.own(new THREE.TorusGeometry(r * 0.15, r * 0.022, 4, 14));
  const y = -r * 0.08;
  for (const s of [-1, 1]) {
    const x = s * r * 0.34;
    const z = faceZ(r, x, y) + r * 0.05;
    kit.mesh(skull, ring, frame, { pos: [x, y, z], rot: [0, s * 0.3, 0], shadow: false });
    // temple arm to the ear
    const ax = s * r * 0.5;
    const az = faceZ(r, s * r * 0.5, y) + r * 0.02;
    const bx = s * r * 1.0;
    const bz = 0;
    const len = Math.hypot(bx - ax, bz - az);
    kit.box(skull, '#3a302c', [r * 0.025, r * 0.025, len], {
      pos: [(ax + bx) / 2, y + r * 0.02, (az + bz) / 2],
      rot: [0, Math.atan2(bx - ax, bz - az) + Math.PI, 0],
      shadow: false,
    });
  }
  kit.box(skull, '#3a302c', [r * 0.12, r * 0.025, r * 0.025], { pos: [0, y + r * 0.03, faceZ(r, 0, y) + r * 0.06], shadow: false });
}
