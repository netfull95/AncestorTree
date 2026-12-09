/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/worship-hall/worship-hall.tsx
 * @description Worship hall (gian thờ) inside the main temple — mounted from <Temple>:
 *              interior shell, the three altars, incense sticks + drifting smoke and the warm
 *              interior lights (one point light per altar, no shadows).
 * @version 1.0.0
 * @updated 2026-12-09
 */
'use client';

import { ALTARS } from '../layout-data';
import { CentralAltar, SideAltar } from './altars';
import { HALL_LIGHTS, OBJECTS, SMOKE_SOURCES, altarAnchors } from './altar-config';
import { HallStructure } from './hall-structure';
import { IncenseSmoke } from './incense-smoke';
import { IncenseSticks, type StickSet } from './ritual-objects';

const STICK_SETS: StickSet[] = [
  { position: altarAnchors(ALTARS.center).burner, scale: 1, count: OBJECTS.incense.count },
  { position: altarAnchors(ALTARS.left).burner, scale: OBJECTS.sideBurnerScale, count: OBJECTS.incense.sideCount },
  { position: altarAnchors(ALTARS.right).burner, scale: OBJECTS.sideBurnerScale, count: OBJECTS.incense.sideCount },
];

export function WorshipHall() {
  return (
    <group>
      <HallStructure />
      <CentralAltar spec={ALTARS.center} />
      <SideAltar spec={ALTARS.left} seed={4127} />
      <SideAltar spec={ALTARS.right} seed={8803} />
      <IncenseSticks sets={STICK_SETS} />
      <IncenseSmoke sources={SMOKE_SOURCES} />
      {HALL_LIGHTS.map((l) => (
        <pointLight
          key={l.altar}
          position={[ALTARS[l.altar].frontX + l.dx, l.y, ALTARS[l.altar].z]}
          color="#ffcf98"
          intensity={l.intensity}
          distance={l.distance}
          decay={1.4}
        />
      ))}
    </group>
  );
}
