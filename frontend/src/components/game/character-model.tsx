/**
 * @project AncestorTree
 * @file src/components/game/character-model.tsx
 * @description 3D player / NPC character: a gentle, thuần Việt chibi figure built procedurally
 *              from CharacterConfig (character/chibi-*.ts) — flat-shaded primitives, friendly face,
 *              Vietnamese wardrobe (áo dài, bà ba, tứ thân, nón lá, khăn đóng...). The rig is
 *              rebuilt only when the visible look changes; animation (idle, walk, jump, wave,
 *              greet bow, sit) is procedural in useFrame with no per-frame React state.
 *              Origin at the feet, facing +Z, height = AGE_PROPORTIONS[age].height; in 'sit' the
 *              origin is at seat height (thighs rest on it).
 *              The previous Quaternius GLB model is archived in character/quaternius/.
 * @version 3.0.0
 * @updated 2026-12-09
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  characterLookFromKey,
  characterLookKey,
  normalizeCharacterConfig,
  type CharacterModelProps,
} from './character-config';
import { buildChibiRig, disposeChibiRig } from './character/chibi-rig';
import { createChibiAnimState, stepChibi, type ChibiAnimState } from './character/chibi-animation';

export function CharacterModel({ config, moving, speed = 1, action = 'none' }: CharacterModelProps) {
  // Rebuild only when the look changes (not on name changes / new object identities)
  const lookKey = characterLookKey(normalizeCharacterConfig(config));
  const rig = useMemo(() => buildChibiRig(characterLookFromKey(lookKey)), [lookKey]);
  useEffect(() => () => disposeChibiRig(rig), [rig]);

  const anim = useRef<ChibiAnimState | null>(null);
  useFrame((_, delta) => {
    if (rig.root.parent?.visible === false) return;
    if (!anim.current) anim.current = createChibiAnimState();
    stepChibi(rig, anim.current, { moving, speed, action }, delta);
  });

  return <primitive object={rig.root} />;
}
