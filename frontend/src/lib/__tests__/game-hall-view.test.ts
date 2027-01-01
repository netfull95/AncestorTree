/**
 * @project AncestorTree
 * @file src/lib/__tests__/game-hall-view.test.ts
 * @description The worship hall on screen: the camera stays in the room and under the beams, the
 *              character stays in the picture, and worshippers keep out of the player's way.
 * @version 1.0.0
 * @updated 2027-01-01
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAmbientPlayer } from '@/components/game/temple-scene/ambient/ambient-shared';
import { isPlayerAtAltar, releaseSpots, reserveAlternative, reserveSpots } from '@/components/game/temple-scene/ambient/worship-routes';
import { viewShare, type Point } from '@/components/game/temple-scene/camera-bounds';
import { createCameraRig, stepCameraRig, type CameraRig } from '@/components/game/temple-scene/camera-follow';
import { createControlState, type ControlState } from '@/components/game/temple-scene/control-state';
import {
  TEMPLE, TEMPLE_DOORWAY, TEMPLE_HALL, TEMPLE_INNER, TEMPLE_WALLS, WORSHIP_SPOTS, isInsideTemple, primaryWorshipSpot, type AltarId,
} from '@/components/game/temple-scene/layout-data';
import { FRAME } from '@/components/game/temple-scene/worship-hall/hall-frame';

const DT = 1 / 60;
const WEST = Math.PI / 2; // camera yaw behind a character who faces the altars
const STANDING = 1.4, KNEELING = 0.95;
const SKIN = 0.05; // the camera may graze a wall face while the arm is being pulled in
const ZOOMS = [2.5, 5.5, 10, 20, 40];
const PLACES = [
  ...WORSHIP_SPOTS.map(s => [s.x, s.z]),
  ...TEMPLE.doorZ.flatMap(z => [[1.6, z], [0, z], [-3.9, z]]),
  [-5, 5.5], [0.5, -7.3], [-3.9, 0],
];

function controls(distance: number, yaw = WEST, pitch = 0.38): ControlState {
  const c = createControlState();
  c.distance = distance; c.yaw = yaw; c.pitch = pitch;
  return c;
}
/** The camera once it has come to rest. */
function settle(c: ControlState, x: number, z: number, eye = STANDING): CameraRig {
  const rig = createCameraRig();
  for (let t = 0; t < 4; t += DT) stepCameraRig(rig, c, { x, y: eye, z }, isInsideTemple(x, z), DT);
  return rig;
}
function crosses(a: Point, b: Point, box: (typeof FRAME)[number]): boolean {
  let from = 0, to = 1;
  (['x', 'y', 'z'] as const).forEach((axis, i) => {
    const min = box.position[i] - box.size[i] / 2, max = box.position[i] + box.size[i] / 2, d = b[axis] - a[axis];
    if (Math.abs(d) < 1e-9) { if (a[axis] < min || a[axis] > max) to = -1; return; }
    const t0 = (min - a[axis]) / d, t1 = (max - a[axis]) / d;
    from = Math.max(from, Math.min(t0, t1)); to = Math.min(to, Math.max(t0, t1));
  });
  return from <= to;
}
/** Angles (rad) of a point from the centre of the picture: to the right, and up. */
function onScreen(rig: CameraRig, p: Point): { right: number; up: number; ahead: number } {
  const { position: o, look } = rig;
  const f = [look.x - o.x, look.y - o.y, look.z - o.z], n = Math.hypot(...f), [fx, fy, fz] = f.map(v => v / n);
  const level = Math.hypot(fx, fz), d = [p.x - o.x, p.y - o.y, p.z - o.z];
  const ahead = d[0] * fx + d[1] * fy + d[2] * fz;
  const right = (-fz * d[0] + fx * d[2]) / level, up = (-fx * fy * d[0] + level * level * d[1] - fz * fy * d[2]) / level;
  return { ahead, right: Math.atan2(right, ahead), up: Math.atan2(up, ahead) };
}

describe('camera in the worship hall', () => {
  it('rests inside the walls and under the beams, with no wood in front of the character', () => {
    for (const distance of ZOOMS) for (const pitch of [0.08, 0.38, 0.8, 1.25]) for (let yaw = 0; yaw < 6.2; yaw += Math.PI / 6)
      for (const [x, z] of PLACES) for (const eye of [STANDING, KNEELING]) {
        const { position: cam } = settle(controls(distance, yaw, pitch), x, z, eye);
        const at = `zoom ${distance} pitch ${pitch} yaw ${yaw.toFixed(2)} at ${x},${z}`;
        const inside = cam.x > TEMPLE_INNER.minX && cam.x < TEMPLE_INNER.maxX && cam.z > TEMPLE_INNER.minZ && cam.z < TEMPLE_INNER.maxZ;
        expect(inside && cam.y < TEMPLE_HALL.beamY, at).toBe(true);
        for (const target of [eye, 0.3]) expect(FRAME.some(box => crosses(cam, { x, y: target, z }, box)), at).toBe(false);
      }
  }, 30_000);

  it('uses the depth of the room for a far zoom and leaves the zoom itself alone', () => {
    const spot = primaryWorshipSpot('center'), c = controls(40);
    const far = settle(c, spot.x, spot.z).position, near = settle(controls(5.5), spot.x, spot.z).position;
    expect(far.x).toBeGreaterThan(near.x + 1.5);
    expect(c.distance).toBe(40);
  });

  it('shows the worshipper upright with the altar above them', () => {
    for (const altar of ['center', 'left', 'right'] as AltarId[]) for (const distance of ZOOMS) for (const eye of [STANDING, KNEELING]) {
      const spot = primaryWorshipSpot(altar), rig = settle(controls(distance), spot.x, spot.z, eye);
      const body = onScreen(rig, { x: spot.x, y: eye - 0.3, z: spot.z }), shrine = onScreen(rig, { x: TEMPLE_INNER.minX + 0.8, y: 1.9, z: spot.z });
      expect(Math.abs(body.right)).toBeLessThan(0.02);
      expect(Math.abs(body.up)).toBeLessThan(0.2);
      expect(shrine.up).toBeGreaterThan(body.up);
      expect(shrine.up).toBeLessThan(0.48); // half of the vertical field of view
    }
  });

  it('keeps the character low in the picture when there is no room behind them', () => {
    for (const distance of ZOOMS) for (const x of [0.4, -0.5, -1.5]) {
      const head = onScreen(settle(controls(distance), x, TEMPLE.doorZ[1]), { x, y: STANDING, z: TEMPLE.doorZ[1] });
      expect(head.ahead).toBeGreaterThan(0);
      expect(head.up).toBeLessThanOrEqual(0.001);
      expect(head.up).toBeGreaterThan(-0.4);
    }
  });

  it('keeps the character centred when they face the altar at an angle near the door', () => {
    for (const distance of ZOOMS) for (const x of [1.4, 1, 0, -1, -3]) for (let off = -1.5; off <= 1.5; off += 0.1) {
      const spot = { x, y: STANDING, z: TEMPLE.doorZ[1] };
      expect(Math.abs(onScreen(settle(controls(distance, WEST + off), spot.x, spot.z), spot).right), `zoom ${distance} at ${x}, ${off.toFixed(1)} off`).toBeLessThan(0.15);
    }
  });

  it.each([[5.5, 'in'], [20, 'in'], [5.5, 'out'], [20, 'out'], [5.5, 'along the porch'], [20, 'along the porch']] as const)('glides through the doorway at zoom %s, going %s', (distance, way) => {
    const c = controls(distance, way === 'in' ? WEST : -WEST), rig = createCameraRig();
    const target = { x: way === 'in' ? 4 : -2, y: STANDING, z: TEMPLE.doorZ[1] };
    let before: Point | null = null;
    for (let t = 0; t < 7; t += DT) {
      const turned = way === 'along the porch' && target.x > 3;
      if (turned) { target.z += 3 * DT; c.yaw = Math.min(0, c.yaw + 3 * DT); }
      else if (t > 2 && (way === 'in' ? target.x > -3 : target.x < 9)) target.x += way === 'in' ? -3 * DT : 3 * DT;
      stepCameraRig(rig, c, target, isInsideTemple(target.x, target.z), DT);
      const cam = rig.position, at = `camera ${cam.x.toFixed(2)},${cam.y.toFixed(2)},${cam.z.toFixed(2)} character ${target.x.toFixed(2)},${target.z.toFixed(2)}`;
      expect(TEMPLE_WALLS.some(([x0, x1, z0, z1]) => cam.x > x0 + SKIN && cam.x < x1 - SKIN && cam.z > z0 + SKIN && cam.z < z1 - SKIN), at).toBe(false);
      if (cam.x > TEMPLE_INNER.maxX && cam.x < TEMPLE.maxX) expect(cam.y, at).toBeLessThan(TEMPLE_DOORWAY.h);
      if (before && t > 2 && distance < 10 && !turned) expect(Math.hypot(cam.x - before.x, cam.y - before.y, cam.z - before.z), at).toBeLessThan(way === 'in' ? 0.6 : 0.15);
      before = { ...cam };
    }
  });

  it('comes to rest wherever the character stops around the door', () => {
    for (const distance of ZOOMS) for (const pitch of [0.08, 0.38, 0.8]) for (let x = -1; x < 9; x += 0.5) {
      const c = controls(distance, -WEST, pitch), rig = createCameraRig(), target = { x: -2, y: STANDING, z: TEMPLE.doorZ[1] };
      for (let t = 0; t < 7; t += DT) {
        if (target.x < x) target.x += 3 * DT;
        const last = { ...rig.position };
        stepCameraRig(rig, c, target, isInsideTemple(target.x, target.z), DT);
        if (t > 6.5) expect(Math.hypot(rig.position.x - last.x, rig.position.y - last.y), `zoom ${distance} pitch ${pitch} at ${x}`).toBeLessThan(0.01);
      }
    }
  });
});

describe('what hides the character', () => {
  const camera = { x: 0, y: 3.3, z: 0 }, player = { x: -7, z: 0 };
  it('dissolves a column in front of the character, not one beside or beyond', () => {
    expect(viewShare(camera, player, -3, 0.1)).toBe(0);
    expect(viewShare(camera, player, -3, 0.6)).toBe(1);
    expect(viewShare(camera, player, -7.5, 0)).toBe(1);
  });
  it('keeps people in view when the camera looks over their head', () => {
    expect(viewShare(camera, player, -2, 0, 1.6)).toBe(1);
    expect(viewShare(camera, player, -5.5, 0, 1.6)).toBe(0);
  });
  it('fades gradually, so walking past never makes things flicker', () => {
    let last = viewShare(camera, player, -4, -1);
    for (let z = -1; z < 1; z += 0.02) {
      const share = viewShare(camera, player, -4, z);
      expect(Math.abs(share - last)).toBeLessThan(0.25);
      last = share;
    }
  });
  it('shows the people praying in the row behind', () => {
    for (const altar of ['center', 'left', 'right'] as AltarId[]) {
      const spot = primaryWorshipSpot(altar), rig = settle(controls(5.5), spot.x, spot.z);
      for (const s of WORSHIP_SPOTS) if (s.altar === altar && !s.primary) expect(viewShare(rig.position, spot, s.x, s.z, 1.6)).toBe(1);
    }
  });
});

describe('worshippers and the player', () => {
  afterEach(() => { vi.restoreAllMocks(); setAmbientPlayer(0, 20); for (const id of ['a', 'b']) releaseSpots(id); });

  it('never choose the altar where the player is', () => {
    for (const mine of WORSHIP_SPOTS) {
      setAmbientPlayer(mine.x, mine.z);
      expect(isPlayerAtAltar(mine.altar)).toBe(true);
      for (let i = 0; i < 20; i++) {
        const got = reserveSpots('a', 2)!;
        expect(got).toHaveLength(2);
        expect(got.every(s => WORSHIP_SPOTS[s].altar !== mine.altar)).toBe(true);
      }
    }
  });
  it('move to another altar when the player gets there first', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    setAmbientPlayer(0, 20);
    const [spot] = reserveSpots('b', 1)!, { altar, x, z } = WORSHIP_SPOTS[spot];
    setAmbientPlayer(x + 0.9, z);
    const other = reserveAlternative('b', spot)!;
    expect(WORSHIP_SPOTS[other].altar).not.toBe(altar);
  });
});
