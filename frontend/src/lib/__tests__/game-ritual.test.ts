/**
 * @project AncestorTree
 * @file src/lib/__tests__/game-ritual.test.ts
 * @description Rituals in the worship hall: where they are performed, the step labels shown in the HUD
 *              and a two-handed incense pose without jumps.
 * @version 1.0.0
 * @updated 2027-01-01
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { normalizeCharacterConfig, type CharacterConfig } from '@/components/game/character-config';
import { createChibiAnimState, stepChibi } from '@/components/game/character/chibi-animation';
import { INCENSE_PLANTED_AT, ritualCancelableAt, ritualDuration, type RitualAction } from '@/components/game/character/character-actions';
import { buildChibiRig } from '@/components/game/character/chibi-rig';
import { blockedAt } from '@/components/game/temple-scene/ambient/ambient-shared';
import { ALTARS, TEMPLE_INNER, WORSHIP_SPOTS, isInsideTemple, primaryWorshipSpot, type AltarId } from '@/components/game/temple-scene/layout-data';
import { nearestAltar, ritualPlace, ritualStepAt } from '@/components/game/temple-scene/ritual/ritual-rules';

const RITUALS: RitualAction[] = ['incense', 'vai', 'quy-lay'];
const ALTAR_IDS = Object.keys(ALTARS) as AltarId[];

/** Distinct step labels in order, sampled at 60 fps. */
function steps(action: RitualAction): string[] {
  const list: string[] = [];
  for (let t = 0; t < ritualDuration(action); t += 1 / 60) {
    const s = ritualStepAt(action, t);
    if (list.at(-1) !== s) list.push(s);
  }
  return list;
}

/** Cosine between a heading and the direction to the front of an altar. */
function facing(p: { x: number; z: number; rotY: number }, id: AltarId): number {
  const dx = ALTARS[id].frontX - 1 - p.x, dz = ALTARS[id].z - p.z;
  return (Math.sin(p.rotY) * dx + Math.cos(p.rotY) * dz) / Math.hypot(dx, dz);
}

const isSpot = (p: { x: number; z: number }) => WORSHIP_SPOTS.some((s) => s.x === p.x && s.z === p.z);

describe('ritual steps', () => {
  it('names every step once, in order', () => {
    expect(steps('incense')).toEqual(['Châm hương', 'Nâng hương', 'Vái 1/3', 'Vái 2/3', 'Vái 3/3', 'Dâng hương', 'Hạ tay']);
    expect(steps('vai')).toEqual(['Chắp tay', 'Vái 1/3', 'Vái 2/3', 'Vái 3/3', 'Hạ tay']);
    expect(steps('quy-lay')).toEqual(['Quỳ xuống', 'Lạy 1/3', 'Lạy 2/3', 'Lạy 3/3', 'Đứng dậy']);
  });
  it('can be stopped by moving well before the end', () => {
    for (const a of RITUALS) expect(ritualCancelableAt(a)).toBeLessThan(ritualDuration(a) / 2);
  });
});

describe('ritual place', () => {
  it('uses the mat of the nearest altar', () => {
    for (const id of ALTAR_IDS) {
      const spot = primaryWorshipSpot(id);
      expect(nearestAltar(spot.x + 0.5, spot.z)).toBe(id);
      for (const a of RITUALS) expect(ritualPlace(a, spot.x + 0.5, spot.z + 0.2, [])).toEqual(spot);
    }
  });
  it('leaves the mat to someone already there', () => {
    const spot = primaryWorshipSpot('center');
    const place = ritualPlace('incense', spot.x + 2, spot.z, [spot]);
    expect(Math.hypot(place.x - spot.x, place.z - spot.z)).toBeGreaterThan(0.6);
    expect(isInsideTemple(place.x, place.z)).toBe(true);
    expect(facing(place, 'center')).toBeGreaterThan(0.85);
  });
  it('goes around the column next to a side door', () => {
    const place = ritualPlace('incense', 1, 2.2, []);
    expect(place.via).toBeDefined();
    expect(place).toMatchObject(primaryWorshipSpot(nearestAltar(1, 2.2)));
  });
  it('faces the nearest altar from anywhere in the hall, and always walks up to it for incense', () => {
    for (let x = TEMPLE_INNER.minX + 0.4; x < TEMPLE_INNER.maxX; x += 0.5) {
      for (let z = TEMPLE_INNER.minZ + 0.4; z < TEMPLE_INNER.maxZ; z += 0.5) {
        if (!isInsideTemple(x, z) || blockedAt(x, z, 0.3)) continue;
        for (const a of RITUALS) {
          const place = ritualPlace(a, x, z, []);
          const walk = Math.hypot(place.x - x, place.z - z);
          expect(facing(place, nearestAltar(x, z))).toBeGreaterThan(0.85);
          if (a !== 'incense') expect(walk).toBeLessThanOrEqual(2);
          else expect(isSpot(place)).toBe(true);
        }
      }
    }
  });
});

describe('incense pose', () => {
  it.each(['child', 'adult', 'elder'] as const)('keeps the stick in both hands of a %s without jumps', (age) => {
    const rig = buildChibiRig(normalizeCharacterConfig({ gender: 'male', age, outfit: 'casual' } as CharacterConfig));
    const anim = createChibiAnimState();
    const left = new THREE.Vector3(), right = new THREE.Vector3(), before = new THREE.Vector3();
    for (let i = 0; i < ritualDuration('incense') * 60; i++) {
      stepChibi(rig, anim, { moving: false, speed: 1, action: 'incense' }, 1 / 60);
      rig.armL.end.getWorldPosition(left);
      rig.armR.end.getWorldPosition(right);
      if (i > 0) expect(left.distanceTo(before)).toBeLessThan(0.06);
      if (i / 60 > 0.7 && i / 60 < INCENSE_PLANTED_AT) expect(left.distanceTo(right)).toBeLessThan(0.12);
      before.copy(left);
    }
  });
});
