/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/player.tsx
 * @description Player controller: camera-relative movement, AABB collisions, third-person
 *              follow camera (orbit yaw/pitch from ControlState) and proximity detection
 *              for interaction points. Actions: jump (gravity, steerable in the air), timed
 *              wave / greet emotes, sit (snaps onto the nearest stone bench); photo capture.
 *              Rituals: vái / quỳ lạy are timed sequences that lock movement (moving after the
 *              first bow cancels gracefully) and show a prayer bubble. Inside the worship hall
 *              (isInsideTemple) jump / wave / sit are refused; zone changes and emote starts are
 *              emitted on the game event bus ('player-zone', 'player-emote').
 *              v1.3.0: a vái / quỳ lạy started inside the hall within SNAP_REACH of a worship spot
 *              eases the player onto that spot, facing the altar.
 * @version 1.3.0
 * @updated 2026-12-09
 */
'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { toast } from 'sonner';
import { writeLocalPlayerState, type LocalPlayerState } from './player-state';
import { CharacterModel } from '../character-model';
import { AGE_PROPORTIONS, normalizeCharacterConfig, type CharacterConfig, type PlayerAction } from '../character-config';
import {
  BENCH_SEAT_HEIGHT,
  EMOTE_DURATION,
  JUMP_WINDUP,
  isRitualAction,
  ritualCancelableAt,
  ritualDuration,
} from '../character/character-actions';
import { emitGameEvent } from './game-events';
import { inPond, STATIONS, type StationId } from '@/lib/game-outdoor';
import { OUTDOOR_COLLIDERS, OUTDOOR_BENCHES, stationPose, isSwimmingAt, outdoorGroundY } from './outdoor/geometry';
import { outdoorNow, type OutdoorRuntime } from './outdoor/use-outdoor';
import { ActivityProp } from './outdoor/outdoor-scene';
import { constrainTempleCamera } from './camera-bounds';
import { isActionAllowed, refusedActionHint } from './ritual/ritual-rules';
import { randomPrayerLineId } from './ritual/prayer-lines';
import { PrayerBubble, createPrayerBubbleState, showPrayer } from './ritual/prayer-bubble';
import { faceFinishedGame, readMoveInput, takePendingAction, takePendingPhoto, type ControlState } from './control-state';
import {
  BENCH_XS,
  BENCH_Z,
  CAMERA_BLOCKERS,
  COLLIDERS,
  INTERACTION_POINTS,
  SPAWN,
  WORLD_BOUNDS,
  WORSHIP_SPOTS,
  isInsideTemple,
  roofUndersideY,
  type InteractionPointId,
  type WorshipSpot,
} from './layout-data';

const WALK_SPEED = 3.2; // m/s at full input
const PLAYER_RADIUS = 0.3;
const EYE_HEIGHT = 1.4;
const TURN_RATE = 12;
const GRAVITY = 20; // m/s²
const JUMP_SPEED = 5; // m/s → apex ≈ 0.62 m, ~0.5 s airborne
const SIT_REACH = 1.2; // max distance (m) from the bench to sit down
const RITUAL_COOLDOWN = 0.4; // s between two rituals (lets remotes see the 'none' in between)
const KNEEL_RISE_LOCK = 0.8; // s of movement lock after cancelling quỳ lạy (standing up)
const KNEEL_EYE_DROP = 0.45; // camera target drop (m) while kneeling
const SNAP_REACH = 1.2; // max distance (m) to a worship spot for the ritual snap
const SNAP_RATE = 9; // 1/s — eases onto the spot in ~0.3 s

// Stone bench seat (see props.tsx): slab spans x+0.0..x+1.3, centre z = BENCH_Z + 0.22;
// collider spans z BENCH_Z..BENCH_Z+0.45, sitters face south (+Z).
const SEAT_MIN_DX = 0.3;
const SEAT_MAX_DX = 1.0;
const SEAT_Z = BENCH_Z + 0.22;
const BENCH_FRONT_Z = BENCH_Z + 0.45;
const BENCH_LEN = 1.3;

/** Nearest bench seat within SIT_REACH of (x, z), or null. */
interface SeatPosition { x: number; z: number; rotY?: number; exitX?: number; exitZ?: number }
function findSeat(x: number, z: number): SeatPosition | null {
  let best: SeatPosition | null = null;
  let bestD = SIT_REACH;
  for (const bx of BENCH_XS) {
    // distance to the bench slab footprint
    const cx = Math.min(Math.max(x, bx), bx + BENCH_LEN);
    const cz = Math.min(Math.max(z, BENCH_Z), BENCH_FRONT_Z);
    const dist = Math.hypot(x - cx, z - cz);
    if (dist <= bestD) {
      bestD = dist;
      best = { x: Math.min(Math.max(x, bx + SEAT_MIN_DX), bx + SEAT_MAX_DX), z: SEAT_Z };
    }
  }
  for (const bench of OUTDOOR_BENCHES) {
    const seatZ = Math.max(bench.z - 0.7, Math.min(bench.z + 0.7, z));
    const distance = Math.hypot(x - bench.x, z - seatZ);
    if (distance < bestD) {
      bestD = distance;
      best = { x: bench.x, z: seatZ, rotY: -Math.PI / 2, exitX: bench.x - 0.85, exitZ: seatZ };
    }
  }
  return best;
}

/** Nearest worship spot within SNAP_REACH of (x, z), or null. */
function nearestWorshipSpot(x: number, z: number): WorshipSpot | null {
  let best: WorshipSpot | null = null;
  let bestD = SNAP_REACH;
  for (const s of WORSHIP_SPOTS) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function blocked(x: number, z: number): boolean {
  const b = WORLD_BOUNDS;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
  const r = PLAYER_RADIUS;
  for (const c of [...COLLIDERS, ...OUTDOOR_COLLIDERS]) {
    if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
  }
  return false;
}

/**
 * Fraction (0..1) of the target→camera segment that is free of camera blockers
 * (walls / building bodies) and does not cross the temple roof from below.
 */
function cameraClearance(from: THREE.Vector3, to: THREE.Vector3): number {
  const steps = 16;
  let underRoof = (() => {
    const ry = roofUndersideY(from.x, from.z);
    return ry !== null && from.y < ry;
  })();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    const z = from.z + (to.z - from.z) * t;
    const free = Math.max(0.15, (i - 1) / steps);
    for (const b of CAMERA_BLOCKERS) {
      if (y < b.h && x > b.minX - 0.2 && x < b.maxX + 0.2 && z > b.minZ - 0.2 && z < b.maxZ + 0.2) return free;
    }
    const ry = roofUndersideY(x, z);
    if (ry !== null) {
      if (underRoof && y > ry - 0.25) return free; // would poke through the roof (e.g. player on the porch)
      underRoof = y < ry;
    } else {
      underRoof = false;
    }
  }
  return 1;
}

function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

interface PlayerProps {
  config: CharacterConfig;
  controls: RefObject<ControlState>;
  paused: boolean;
  onNearChange: (id: InteractionPointId | null) => void;
  /** Mutable snapshot for multiplayer sync, updated every frame */
  localState?: RefObject<LocalPlayerState>;
  outdoor: RefObject<OutdoorRuntime>;
}

interface ActionState {
  action: PlayerAction;
  /** seconds since the action started */
  time: number;
  /** vertical velocity (m/s) while jumping */
  vy: number;
  launched: boolean;
  /** remaining movement lock (s) after a cancelled ritual */
  lock: number;
  /** remaining time (s) before another ritual may start */
  cooldown: number;
}

export function Player({ config, controls, paused, onNearChange, localState, outdoor }: PlayerProps) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const act = useRef<ActionState>({ action: 'none', time: 0, vy: 0, launched: false, lock: 0, cooldown: 0 });
  const [action, setAction] = useState<PlayerAction>('none');
  const pos = useRef(new THREE.Vector3(SPAWN[0], 0, SPAWN[1]));
  const lastStation = useRef<StationId | null>(null);
  const currentSeat = useRef<SeatPosition | null>(null);
  const heading = useRef(Math.PI); // model faces +Z → π faces north (−Z)
  const camTarget = useRef(new THREE.Vector3(SPAWN[0], EYE_HEIGHT, SPAWN[1]));
  const camDesired = useRef(new THREE.Vector3());
  const scratch = useRef(new THREE.Vector3());
  const camDist = useRef(5);
  const nearRef = useRef<InteractionPointId | null>(null);
  const movingRef = useRef(false);
  const speedRef = useRef(1);
  const onNearRef = useRef(onNearChange);
  const [moving, setMoving] = useState(false);
  const [speed, setSpeed] = useState(1);
  const inTempleRef = useRef(false);
  const prayer = useRef(createPrayerBubbleState());
  const lastPrayer = useRef<number | null>(null);
  const ritualSeq = useRef(0);
  /** worship spot the current ritual eases onto (null = perform where standing) */
  const snapSpot = useRef<WorshipSpot | null>(null);
  const getPrayer = useCallback(() => prayer.current, []);
  const headY = AGE_PROPORTIONS[normalizeCharacterConfig(config).age].height;

  useEffect(() => {
    onNearRef.current = onNearChange;
  }, [onNearChange]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = controls.current;
    const p = pos.current;

    const runtime = outdoor.current;
    const now = outdoorNow(runtime);
    const participant = runtime.snapshot?.self;
    const station = participant?.station;
    if (lastStation.current && !station) {
      const exit = STATIONS[lastStation.current];
      const fishingExit = lastStation.current === 'fish';
      p.set(exit.x, 0, exit.z + (fishingExit ? 0 : 4.5));
      heading.current = fishingExit ? -Math.PI / 2 : Math.PI;
      if (!fishingExit) faceFinishedGame(c);
    }
    lastStation.current = station ?? null;
    // ── actions ──
    const st = act.current;
    if (['swim', 'pull', 'push', 'swing', 'fish', 'basket-fish', 'catch-duck', 'release'].includes(st.action)) st.action = 'none';
    const request = takePendingAction(c);
    const input = paused || station ? { x: 0, y: 0 } : readMoveInput(c);
    const mag = Math.hypot(input.x, input.y);
    const wantsMove = mag > 0.05;
    const start = (next: PlayerAction) => {
      st.action = next;
      st.time = 0;
      st.vy = 0;
      st.launched = false;
    };
    // Same clamp as the character animation (stepChibi) so timed actions stay in sync with the pose.
    st.time += Math.min(rawDt, 0.1);
    st.lock = Math.max(0, st.lock - dt);
    st.cooldown = Math.max(0, st.cooldown - dt);

    // ── zone (worship hall) ──
    const inTemple = isInsideTemple(p.x, p.z);
    if (inTemple !== inTempleRef.current) {
      inTempleRef.current = inTemple;
      emitGameEvent('player-zone', { inTemple });
    }

    let req = paused || station || isSwimmingAt(p.x, p.z) ? null : request;
    if (req && st.action !== 'sit' && !isActionAllowed(req, inTemple)) {
      const hint = refusedActionHint(req, inTemple);
      if (hint) toast.info(hint, { id: 'game-ritual-hint' });
      req = null;
    }

    // ── ritual in progress: locked until finished; moving after the first bow cancels ──
    if (isRitualAction(st.action)) {
      const done = st.time >= ritualDuration(st.action);
      const cancel = !done && wantsMove && st.time >= ritualCancelableAt(st.action);
      if (done || cancel) {
        if (cancel) {
          st.lock = st.action === 'quy-lay' ? KNEEL_RISE_LOCK : 0.15;
          // fade the bubble out now
          const b = prayer.current;
          b.durationMs = Math.min(b.durationMs, performance.now() - b.shownAt + 700);
        }
        start('none');
        st.cooldown = RITUAL_COOLDOWN;
      }
      req = null;
    }
    const emote = (next: 'wave' | 'greet' | 'vai' | 'quy-lay' | 'incense', at: WorshipSpot | null = null) => {
      start(next);
      emitGameEvent('player-emote', { action: next, x: at?.x ?? p.x, z: at?.z ?? p.z, rotY: at?.rotY ?? heading.current });
    };

    if (st.action === 'sit' && (wantsMove || req)) {
      // Stand up in front of the bench (behind it if the front is blocked).
      start('none');
      p.y = 0;
      const front = BENCH_FRONT_Z + PLAYER_RADIUS + 0.05;
      if (currentSeat.current?.exitX !== undefined) {
        p.x = currentSeat.current.exitX; p.z = currentSeat.current.exitZ ?? p.z;
      } else p.z = blocked(p.x, front) ? BENCH_Z - PLAYER_RADIUS - 0.05 : front;
      currentSeat.current = null;
    } else if (req === 'sit') {
      const seat = st.action === 'jump' ? null : findSeat(p.x, p.z);
      if (seat) {
        start('sit');
        p.set(seat.x, BENCH_SEAT_HEIGHT, seat.z);
        currentSeat.current = seat;
        heading.current = seat.rotY ?? 0; // temple benches face the gate; pond benches face water
      } else if (st.action !== 'jump') {
        toast.info('Hãy lại gần ghế đá để ngồi', { id: 'game-sit-hint' });
      }
    } else if (req === 'jump') {
      if (st.action !== 'jump') start('jump');
    } else if (req === 'wave' || req === 'greet') {
      if (st.action !== 'jump') emote(req);
    } else if (isRitualAction(req ?? 'none')) {
      if (st.action !== 'jump' && st.cooldown <= 0) {
        snapSpot.current = inTemple ? nearestWorshipSpot(p.x, p.z) : null;
        emote(req as 'vai' | 'quy-lay' | 'incense', snapSpot.current);
        ritualSeq.current += 1;
        const line = randomPrayerLineId(lastPrayer.current);
        lastPrayer.current = line;
        showPrayer(prayer.current, line);
      }
    }

    if ((st.action === 'wave' || st.action === 'greet') && (wantsMove || st.time >= EMOTE_DURATION)) start('none');
    if (st.action === 'jump') {
      if (!st.launched && st.time >= JUMP_WINDUP) {
        st.launched = true;
        st.vy = JUMP_SPEED;
      }
      if (st.launched) {
        st.vy -= GRAVITY * dt;
        p.y += st.vy * dt;
        if (p.y <= 0) {
          p.y = 0;
          start('none');
        }
      }
    }
    const seated = st.action === 'sit';
    const ritualNow = isRitualAction(st.action);
    const locked = ritualNow || st.lock > 0;

    // ── ritual snap: ease onto the worship spot, facing the altar ──
    const spot = ritualNow ? snapSpot.current : null;
    if (spot) {
      const k = 1 - Math.exp(-SNAP_RATE * dt);
      const nx = p.x + (spot.x - p.x) * k;
      if (!blocked(nx, p.z)) p.x = nx;
      const nz = p.z + (spot.z - p.z) * k;
      if (!blocked(p.x, nz)) p.z = nz;
      heading.current += shortestAngle(heading.current, spot.rotY) * k;
    } else {
      snapSpot.current = null;
    }

    // ── movement ──
    const isMoving = wantsMove && !seated && !locked;
    if (isMoving) {
      const sy = Math.sin(c.yaw);
      const cy = Math.cos(c.yaw);
      // camera-relative: forward = (−sin yaw, −cos yaw), right = (cos yaw, −sin yaw)
      const dx = cy * input.x - sy * input.y;
      const dz = -sy * input.x - cy * input.y;
      const step = (isSwimmingAt(p.x, p.z) ? 1.8 : WALK_SPEED) * dt;
      const nx = p.x + dx * step;
      if (!blocked(nx, p.z)) p.x = nx;
      const nz = p.z + dz * step;
      if (!blocked(p.x, nz)) p.z = nz;
      const target = Math.atan2(dx, dz);
      heading.current += shortestAngle(heading.current, target) * Math.min(1, TURN_RATE * dt);
    }
    if (station && participant) {
      const target = stationPose(station, participant.slot, now, runtime.snapshot);
      p.set(target.x, target.y, target.z); heading.current = target.rotY;
      st.action = ({ tug: 'pull', stick: 'push', swing: 'swing', fish: 'fish' } as const)[station];
      if (station === 'fish' && runtime.fishing?.storingUntil) st.action = 'basket-fish';
    } else if (isSwimmingAt(p.x, p.z)) {
      st.action = 'swim'; p.y = -0.65;
    } else if (st.action !== 'jump' && st.action !== 'sit') {
      p.y = outdoorGroundY(p.x, p.z);
    }
    if (!station && participant && participant.duckUntil > now) st.action = 'catch-duck';
    if (!station && participant && participant.releaseUntil > now) st.action = 'release';
    if (st.action !== action) setAction(st.action);
    if (isMoving !== movingRef.current) {
      movingRef.current = isMoving;
      setMoving(isMoving);
    }
    const q = station ? (runtime.holding && !paused ? 1 : 0) : isMoving ? Math.max(0.5, Math.round(mag * 4) / 4) : 1;
    if (q !== speedRef.current) {
      speedRef.current = q;
      setSpeed(q);
    }
    if (group.current) {
      group.current.position.copy(p);
      group.current.rotation.y = heading.current;
    }
    if (localState?.current) {
      writeLocalPlayerState(localState.current, {
        x: p.x,
        y: p.y,
        z: p.z,
        rotY: heading.current,
        moving: isMoving,
        speed: q,
        action: station === 'fish' ? 'none' : st.action,
        prayer: ritualNow ? lastPrayer.current : null,
        ritualSeq: ritualSeq.current,
      });
    }

    // ── follow camera ──
    const target = camTarget.current;
    // Follow jumps only partially (less bouncy); look a bit lower while seated.
    const kneeling = st.action === 'quy-lay' || (st.lock > 0 && st.action === 'none');
    const eyeY = seated ? EYE_HEIGHT - 0.25 : kneeling ? EYE_HEIGHT - KNEEL_EYE_DROP : EYE_HEIGHT + p.y * (station === 'swing' ? 1 : 0.4);
    target.lerp(scratch.current.set(p.x, eyeY, p.z), 1 - Math.exp(-12 * dt));
    const cp = Math.cos(c.pitch);
    const desired = camDesired.current.set(
      target.x + Math.sin(c.yaw) * cp * c.distance,
      target.y + Math.sin(c.pitch) * c.distance,
      target.z + Math.cos(c.yaw) * cp * c.distance,
    );
    if (isInsideTemple(p.x, p.z)) constrainTempleCamera(desired);
    const desiredDistance = Math.max(0.05, target.distanceTo(desired));
    const wanted = desiredDistance * cameraClearance(target, desired);
    // pull in fast, ease back out
    camDist.current += (wanted - camDist.current) * (wanted < camDist.current ? 1 : Math.min(1, 4 * dt));
    const k = camDist.current / desiredDistance;
    camera.position.set(
      target.x + (desired.x - target.x) * k,
      target.y + (desired.y - target.y) * k,
      target.z + (desired.z - target.z) * k,
    );
    // Even an open doorway must not let an indoor zoom/orbit pull the camera outside.
    if (isInsideTemple(p.x, p.z)) constrainTempleCamera(camera.position);
    camera.lookAt(target);

    // ── photo: render this frame now and read the canvas in the same task, so no
    //    preserveDrawingBuffer is needed (the HUD is DOM, so it is never included) ──
    const photo = takePendingPhoto(c);
    if (photo) {
      try {
        gl.render(scene, camera);
        gl.domElement.toBlob(photo, 'image/png');
      } catch {
        photo(null);
      }
    }

    // ── proximity ──
    let nearest: InteractionPointId | null = null;
    let best = Infinity;
    for (const pt of INTERACTION_POINTS) {
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (!station && !inPond(p.x, p.z) && d <= pt.radius && d < best) {
        best = d;
        nearest = pt.id;
      }
    }
    if (nearest !== nearRef.current) {
      nearRef.current = nearest;
      onNearRef.current(nearest);
    }
  });

  return (
    <group ref={group} position={[SPAWN[0], 0, SPAWN[1]]} rotation={[0, Math.PI, 0]}>
      <CharacterModel config={config} moving={moving} speed={speed} action={action} />
      <ActivityProp action={action} runtime={outdoor} />
      <PrayerBubble get={getPrayer} height={action === 'quy-lay' ? headY * 0.62 + 0.3 : headY + 0.3} />
    </group>
  );
}
