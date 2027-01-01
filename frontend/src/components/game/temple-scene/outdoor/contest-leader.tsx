/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/contest-leader.tsx
 * @description Cầm trịch of kéo co and đẩy gậy: raises the pennant on "hò…", brings it down and strikes the
 *              drum on "dô!", then points the pennant at the winning side.
 * @version 1.0.0
 * @updated 2027-01-02
 */
'use client';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CharacterConfig } from '../../character-config';
import { CharacterModel } from '../../character-model';
import { findChibiHands, type ChibiHands } from '../ambient/worshippers-fx';
import { beatPhase, contestStage, heaveAt, smooth, strainAt, type ContestId } from './folk-rhythm';
import { DRUM, LEADER_SPOT } from './geometry';
import { outdoorNow, type OutdoorRuntime } from './use-outdoor';

const LOOK: Record<ContestId, CharacterConfig> = {
  // No cane for the elder: both hands are busy. Neither wears the blue or red of a team.
  tug: { gender: 'male', age: 'elder', outfit: 'aodai', top: 'ao-dai', topColor: '#5b3a78', bottomColor: '#f2ead8', headwear: 'khan-dong', accessories: [] },
  stick: { gender: 'male', age: 'adult', outfit: 'aodai', top: 'ao-dai', topColor: '#2f6b4f', bottomColor: '#f2ead8', headwear: 'khan-dong', accessories: [] },
};
/** Shoulder angles: straight ahead is −π/2, overhead −π. */
const ARM = { up: -2.95, down: -1.35, point: -1.75, stickUp: -1.5, strike: -0.72 };
const POINT_TURN = 1.15;
const PENNANT = { length: 0.62, height: 0.4, segments: 6 };

/** Held like the incense: the hand's "fingers" run along −Y. */
function createProps() {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), new THREE.MeshStandardMaterial({ color: '#8a5a2b' }));
  pole.position.y = -0.36;
  const { length, height, segments } = PENNANT;
  const shape = new THREE.PlaneGeometry(length, height, segments, 1).translate(length / 2, 0, 0);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) * (1 - at.getX(i) / length * 0.92)); // tapers to a tail
  const cloth = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: '#d3322a', side: THREE.DoubleSide }));
  cloth.position.y = -0.64;
  const group = new THREE.Group();
  group.add(pole, cloth);
  const drumstick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.34, 6), pole.material);
  drumstick.position.y = -0.2;
  const flutter = (now: number, lift: number) => {
    for (let i = 0; i < at.count; i++) { const x = at.getX(i); at.setZ(i, Math.sin(now / 130 - x * 9) * x * (0.1 + lift * 0.16)); }
    at.needsUpdate = true;
  };
  const dispose = () => { for (const mesh of [pole, cloth, drumstick]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); } };
  return { group, drumstick, flutter, dispose };
}

function Drum({ skin }: { skin: RefObject<THREE.Mesh | null> }) {
  return <group position={[DRUM.x, 0, DRUM.z]}>
    <mesh position={[0, DRUM.y - 0.17, 0]} castShadow><cylinderGeometry args={[DRUM.radius * 0.9, DRUM.radius * 0.9, 0.34, 12]} /><meshStandardMaterial color="#a3271f" /></mesh>
    <mesh position={[0, DRUM.y - 0.17, 0]}><cylinderGeometry args={[DRUM.radius, DRUM.radius, 0.14, 12]} /><meshStandardMaterial color="#b5342a" /></mesh>
    <mesh ref={skin} position={[0, DRUM.y, 0]}><cylinderGeometry args={[DRUM.radius * 0.92, DRUM.radius * 0.92, 0.03, 14]} /><meshStandardMaterial color="#efdcae" /></mesh>
    {[0, 1, 2].map(i => { const a = i * Math.PI * 2 / 3; return <mesh key={i} position={[Math.sin(a) * 0.2, 0.2, Math.cos(a) * 0.2]}><cylinderGeometry args={[0.025, 0.025, 0.4, 5]} /><meshStandardMaterial color="#6a4d32" /></mesh>; })}
  </group>;
}

export function ContestLeader({ id, runtime }: { id: ContestId; runtime: RefObject<OutdoorRuntime> }) {
  const root = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), skin = useRef<THREE.Mesh>(null);
  const hands = useRef<ChibiHands | null>(null);
  const props = useMemo(createProps, []);
  const spot = LEADER_SPOT[id];
  useEffect(() => () => { props.group.removeFromParent(); props.dispose(); }, [props]);
  // Runs after CharacterModel has posed the body in this frame, like the worshippers' hands.
  useFrame(({ camera }, dt) => {
    if (!root.current || !body.current) return;
    root.current.visible = body.current.visible = Math.hypot(camera.position.x - spot.x, camera.position.z - spot.z) < 35;
    if (!root.current.visible) return;
    hands.current ??= findChibiHands(body.current);
    const h = hands.current;
    if (!h) return;
    if (props.group.parent !== h.armR.end) { h.armR.end.add(props.group); h.armL.end.add(props.drumstick); }
    const r = runtime.current, now = outdoorNow(r) || Date.now(), round = r.snapshot?.rounds[id];
    const stage = contestStage(round, now, r.contest[id]), strain = stage === 'play' ? strainAt(round, now) : 0;
    const phase = beatPhase(round?.start ?? 0, now), go = stage === 'play' ? heaveAt(phase) : 0;
    const announcing = stage === 'drag' || stage === 'party', lift = smooth(0, 0.4, phase);
    const turn = announcing ? (round?.previous?.winner ? POINT_TURN : -POINT_TURN) : 0, ease = 1 - Math.exp(-9 * dt);
    body.current.rotation.y += (turn - body.current.rotation.y) * ease;
    const { armL, armR } = h;
    const flag = announcing ? ARM.point + Math.sin(now / 110) * 0.14
      : stage === 'ready' ? ARM.up
        : THREE.MathUtils.lerp(ARM.up, ARM.down, go * (1 - strain)) + Math.sin(now / 45) * 0.06 * strain;
    armR.root.rotation.set(flag, 0, -0.16); armR.mid.rotation.set(-0.12, 0, 0);
    // The other hand drums: up with the call, down with "dô!"; it rests while the flag points.
    const strike = strain > 0.5 ? 0.5 + Math.sin(now / 32) * 0.5 : go;
    armL.root.rotation.set(announcing || stage === 'ready' ? -0.35 : THREE.MathUtils.lerp(ARM.strike + (ARM.stickUp - ARM.strike) * lift, ARM.strike, strike), 0, 0.12);
    armL.mid.rotation.set(-0.35, 0, 0);
    props.flutter(now, announcing ? 1 : go);
    if (skin.current) skin.current.scale.y = 1 + strike * 0.6;
  });
  return <group ref={root} position={[spot.x, 0, spot.z]}>
    <group ref={body}><CharacterModel config={LOOK[id]} moving={false} action="none" /></group>
    <Drum skin={skin} />
  </group>;
}
