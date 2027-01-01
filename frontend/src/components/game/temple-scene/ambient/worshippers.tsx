/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ambient/worshippers.tsx
 * @description Demo worshippers (người đi lễ) that keep the worship hall alive: an elder man in
 *              áo dài + khăn đóng, a middle-aged woman in áo dài + khăn vấn, and a mother in áo bà ba
 *              with her little son. Calm loop: wait in the east yard → walk in through the altar's
 *              doorway → take a free worship spot (primary first, never shared, never the player's altar)
 *              → face the altar → thắp hương (hands raised with lit incense) → vái 3 lần (+ sometimes
 *              quỳ lạy) with a prayer bubble → plant the incense (smoke puff at the bát hương) →
 *              stand a moment → walk out → wander the yard → come back later. The child trails his
 *              mother along her exact path and prays beside her. Everyone answers the player's
 *              emotes (npc-replies). Logic is imperative in useFrame (React state only changes on
 *              pose / walk transitions); far from the camera the NPCs are hidden and the loop runs
 *              at a few Hz. They dissolve while they hide the player and give way at the altar.
 * @version 1.1.0
 * @updated 2027-01-01
 */
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { AGE_PROPORTIONS, type CharacterAge, type CharacterConfig, type PlayerAction } from '../../character-config';
import { CharacterModel } from '../../character-model';
import { QUY_LAY_DURATION, VAI_DURATION } from '../../character/character-actions';
import { viewShare } from '../camera-bounds';
import { ALTARS, WORSHIP_SPOTS, type AltarId, type WorshipSpot } from '../layout-data';
import { PrayerBubble, createPrayerBubbleState, showPrayer, type PrayerBubbleState } from '../ritual/prayer-bubble';
import { randomPrayerLineId } from '../ritual/prayer-lines';
import { makeSeeThrough, type Share } from '../see-through';
import { altarAnchors } from '../worship-hall/altar-config';
import { ambientWorld, damp, randRange, shortestAngle } from './ambient-shared';
import {
  cancelReply,
  createNpcReply,
  planReply,
  replyHolding,
  replyLine,
  replyPose,
  stepReply,
  usePlayerEmotes,
  type NpcReply,
  type PlayerEmote,
  type ReplyVoice,
} from './npc-replies';
import { SpeechBubble, createSpeechState, say, type SpeechState } from './speech-bubble';
import {
  isPlayerAtAltar,
  isPlayerOnSpot,
  releaseSpots,
  reserveAlternative,
  reserveSpots,
  routeOut,
  routeSpotToSpot,
  routeToSpot,
  routeWander,
  startPoint,
  type RoutePoint,
} from './worship-routes';
import {
  IncensePuffs,
  applyClaspPose,
  createIncenseBundle,
  findChibiHands,
  flickerIncense,
  spawnIncensePuff,
  type ChibiHands,
} from './worshippers-fx';

// ─── Roster ─────────────────────────────────────────────────────────────────
interface NpcDef {
  id: string;
  config: CharacterConfig;
  voice: ReplyVoice;
  animSpeed: number;
}

interface PartyDef {
  id: string;
  leader: NpcDef;
  /** Walks behind the leader and prays beside them (child with a parent). */
  follower?: NpcDef;
  walkSpeed: number;
  /** Seconds before the first visit (staggers the parties). */
  firstDelay: number;
  /** Seconds waited in the yard between two visits. */
  yardWait: [number, number];
  /** Chance of quỳ lạy after the vái. */
  quyChance: number;
}

const PARTIES: PartyDef[] = [
  {
    id: 'cu-ong',
    leader: {
      id: 'cu-ong',
      voice: 'elder',
      animSpeed: 0.65,
      config: {
        gender: 'male',
        age: 'elder',
        outfit: 'aodai',
        top: 'ao-dai',
        topColor: '#5a2a26',
        bottom: 'quan-au',
        bottomColor: '#eeeef0',
        hair: 'hoi-dinh',
        hairColor: 'trang',
        headwear: 'khan-dong',
        accessories: ['kinh'],
      },
    },
    walkSpeed: 0.5,
    firstDelay: 2,
    yardWait: [14, 26],
    quyChance: 0.8,
  },
  {
    id: 'co-hoa',
    leader: {
      id: 'co-hoa',
      voice: 'adult',
      animSpeed: 0.85,
      config: {
        gender: 'female',
        age: 'adult',
        outfit: 'aodai',
        top: 'ao-dai',
        topColor: '#7a2d5a',
        bottom: 'quan-lua',
        bottomColor: '#eeeef0',
        hair: 'buoi',
        hairColor: 'nau-den',
        headwear: 'khan-van',
        accessories: ['tui'],
      },
    },
    walkSpeed: 0.65,
    firstDelay: 17,
    yardWait: [12, 24],
    quyChance: 0.35,
  },
  {
    id: 'me-con',
    leader: {
      id: 'me',
      voice: 'adult',
      animSpeed: 0.9,
      config: {
        gender: 'female',
        age: 'youth',
        outfit: 'casual',
        top: 'ao-ba-ba',
        topColor: '#bcd4ee',
        bottom: 'quan-lua',
        bottomColor: '#2a2a34',
        hair: 'duoi-ngua',
        hairColor: 'den',
        headwear: 'none',
        accessories: ['tui'],
      },
    },
    follower: {
      id: 'con',
      voice: 'child',
      animSpeed: 1.05,
      config: {
        gender: 'male',
        age: 'child',
        outfit: 'casual',
        top: 'ao-so-mi',
        topColor: '#f4f1e8',
        bottom: 'quan-au',
        bottomColor: '#2e3e66',
        hair: 'ngan',
        hairColor: 'den',
        headwear: 'none',
        accessories: [],
      },
    },
    walkSpeed: 0.62,
    firstDelay: 34,
    yardWait: [16, 28],
    quyChance: 0.3,
  },
];

// ─── Tunables ───────────────────────────────────────────────────────────────
const TURN_RATE = 5;
const FACE_TIME = 0.7;
const INCENSE_TIME = 2.4;
const PLANT_TIME = 1.0;
/** Path distance the follower keeps behind the leader (m). */
const FOLLOW_GAP = 0.85;
/** Stop when the player stands this close ahead on the path (m), at most YIELD_MAX s. */
const YIELD_DIST = 0.65;
const YIELD_MAX = 2.5;
/** Beyond this camera distance the NPCs are hidden and the loop is throttled. */
const FAR_RANGE = 38;
const FAR_STEP = 0.25;

/** Top of the incense in each altar's bát hương (smoke puff origin). */
const BURNER_TOP: Record<AltarId, [number, number, number]> = {
  center: altarAnchors(ALTARS.center).smoke[0],
  left: altarAnchors(ALTARS.left).smoke[0],
  right: altarAnchors(ALTARS.right).smoke[0],
};

type Phase = 'wait' | 'walk' | 'face' | 'incense' | 'vai' | 'plant' | 'quy-lay' | 'stand';
type WalkGoal = 'spot' | 'out' | 'wander';
const BUSY: ReadonlySet<Phase> = new Set<Phase>(['face', 'incense', 'vai', 'plant', 'quy-lay']);

interface NpcRuntime {
  x: number;
  z: number;
  heading: number;
  wantHeading: number;
  moving: boolean;
  action: PlayerAction;
  reply: NpcReply;
  prayer: PrayerBubbleState;
  speech: SpeechState;
  /** clasp-pose weight of the thắp hương pose (smoothed) */
  incenseW: number;
  holdIncense: boolean;
}

interface Party {
  leader: NpcRuntime;
  phase: Phase;
  t: number;
  route: RoutePoint[];
  ri: number;
  goal: WalkGoal;
  /** reserved WORSHIP_SPOTS indices: [leader, follower?] */
  spots: number[] | null;
  quy: boolean;
  /** wander hops left before the next visit */
  hops: number;
  yieldT: number;
  lastLine: number | null;
  farAcc: number;
  follower: FollowerRuntime | null;
}

interface FollowerRuntime extends NpcRuntime {
  /** leader positions to walk through, oldest first */
  trail: RoutePoint[];
  mode: 'trail' | 'to-spot' | 'at-spot';
  /** running ritual of the follower + time left */
  ritual: 'none' | 'vai' | 'quy-lay';
  ritualT: number;
}

function createNpc(x: number, z: number): NpcRuntime {
  return {
    x,
    z,
    heading: Math.PI,
    wantHeading: Math.PI,
    moving: false,
    action: 'none',
    reply: createNpcReply(),
    prayer: createPrayerBubbleState(),
    speech: createSpeechState(),
    incenseW: 0,
    holdIncense: false,
  };
}

function createParty(def: PartyDef, i: number): Party {
  const s = startPoint(i);
  return {
    leader: createNpc(s.x, s.z),
    phase: 'wait',
    t: def.firstDelay,
    route: [],
    ri: 0,
    goal: 'wander',
    spots: null,
    quy: false,
    hops: 0,
    yieldT: 0,
    lastLine: null,
    farAcc: 0,
    follower: def.follower
      ? { ...createNpc(s.x + 0.6, s.z + 0.4), trail: [], mode: 'trail', ritual: 'none', ritualT: 0 }
      : null,
  };
}

/** Move `n` toward (tx, tz) by `step`; returns true when it got there. */
function moveToward(n: NpcRuntime, tx: number, tz: number, step: number): boolean {
  const dx = tx - n.x;
  const dz = tz - n.z;
  const d = Math.hypot(dx, dz);
  if (d <= step) {
    n.x = tx;
    n.z = tz;
    return true;
  }
  n.x += (dx / d) * step;
  n.z += (dz / d) * step;
  n.wantHeading = Math.atan2(dx, dz);
  n.moving = true;
  return false;
}

/** true while the player blocks the way just ahead of `n` toward (tx, tz). */
function playerAhead(n: NpcRuntime, tx: number, tz: number): boolean {
  const p = ambientWorld.player;
  const px = p.x - n.x;
  const pz = p.z - n.z;
  const d = Math.hypot(px, pz);
  if (d > YIELD_DIST) return false;
  const hx = tx - n.x;
  const hz = tz - n.z;
  return px * hx + pz * hz > 0;
}

/** Reply bookkeeping shared by leader / follower. Returns true while the reply holds the NPC. */
function stepNpcReply(n: NpcRuntime, voice: ReplyVoice, dt: number): boolean {
  const r = n.reply;
  stepReply(r, dt);
  if (r.startedNow) {
    const line = replyLine(voice, r.action);
    if (line) say(n.speech, line);
  }
  if (!replyHolding(r)) return false;
  n.wantHeading = Math.atan2(r.faceX - n.x, r.faceZ - n.z);
  n.action = replyPose(r);
  n.moving = false;
  return true;
}

function pushTrail(f: FollowerRuntime | null, x: number, z: number): void {
  if (!f || f.mode !== 'trail') return;
  const last = f.trail[f.trail.length - 1];
  if (!last || Math.hypot(last.x - x, last.z - z) > 0.1) f.trail.push({ x, z });
  if (f.trail.length > 400) f.trail.splice(0, f.trail.length - 400);
}

// ─── Leader loop ────────────────────────────────────────────────────────────
function newPrayer(p: Party, n: NpcRuntime): void {
  const line = randomPrayerLineId(p.lastLine);
  p.lastLine = line;
  showPrayer(n.prayer, line, 4600);
}

/** Give the spots back and walk out, the follower trailing behind. */
function leave(def: PartyDef, p: Party, spot: WorshipSpot): void {
  releaseSpots(def.id);
  p.spots = null;
  p.route = routeOut(spot);
  p.ri = 0;
  p.goal = 'out';
  p.phase = 'walk';
  p.leader.holdIncense = false;
  if (p.follower) {
    p.follower.mode = 'trail';
    p.follower.ritual = 'none';
    p.follower.trail.length = 0;
  }
}

function stepLeader(def: PartyDef, p: Party, dt: number): void {
  const n = p.leader;
  n.moving = false;
  n.action = 'none';
  // The player steps onto our place: make room instead of praying inside each other.
  if (p.spots && p.phase !== 'walk' && p.spots.some(i => isPlayerOnSpot(WORSHIP_SPOTS[i]))) leave(def, p, WORSHIP_SPOTS[p.spots[0]]);
  if (stepNpcReply(n, def.leader.voice, dt)) return;

  const spot = p.spots ? WORSHIP_SPOTS[p.spots[0]] : null;
  switch (p.phase) {
    case 'wait': {
      p.t -= dt;
      if (p.t > 0) break;
      if (p.hops > 0) {
        p.hops -= 1;
        p.route = routeWander(n);
        p.ri = 0;
        p.goal = 'wander';
        p.phase = 'walk';
        break;
      }
      const got = reserveSpots(def.id, def.follower ? 2 : 1);
      if (!got) {
        p.t = randRange(4, 7);
        break;
      }
      p.spots = got;
      p.quy = Math.random() < def.quyChance;
      p.route = routeToSpot(n, WORSHIP_SPOTS[got[0]]);
      p.ri = 0;
      p.goal = 'spot';
      p.phase = 'walk';
      break;
    }
    case 'walk': {
      const target = p.route[p.ri];
      // From the aisle we can see whether the player has come to this altar meanwhile.
      if (!target || (p.goal === 'spot' && spot && p.ri === p.route.length - 1 && isPlayerAtAltar(spot.altar))) {
        arrive(def, p);
        break;
      }
      if (playerAhead(n, target.x, target.z) && p.yieldT < YIELD_MAX) {
        p.yieldT += dt;
        n.wantHeading = Math.atan2(target.x - n.x, target.z - n.z);
        break;
      }
      if (p.yieldT > 0 && !playerAhead(n, target.x, target.z)) p.yieldT = 0;
      if (moveToward(n, target.x, target.z, def.walkSpeed * dt)) p.ri += 1;
      pushTrail(p.follower, n.x, n.z);
      if (p.ri >= p.route.length) arrive(def, p);
      break;
    }
    case 'face':
      if (spot) n.wantHeading = spot.rotY;
      p.t -= dt;
      if (p.t <= 0) {
        p.phase = 'incense';
        p.t = INCENSE_TIME;
        n.holdIncense = true;
      }
      break;
    case 'incense':
      if (spot) n.wantHeading = spot.rotY;
      p.t -= dt;
      if (p.t <= 0) {
        p.phase = 'vai';
        p.t = VAI_DURATION;
        newPrayer(p, n);
      }
      break;
    case 'vai':
      n.action = 'vai';
      p.t -= dt;
      if (p.t <= 0) {
        p.phase = 'plant';
        p.t = PLANT_TIME;
        n.holdIncense = false;
        if (spot) spawnIncensePuff(...BURNER_TOP[spot.altar]);
      }
      break;
    case 'plant':
      p.t -= dt;
      if (p.t <= 0) {
        if (p.quy) {
          p.phase = 'quy-lay';
          p.t = QUY_LAY_DURATION;
          newPrayer(p, n);
        } else {
          p.phase = 'stand';
          p.t = randRange(1.5, 3);
        }
      }
      break;
    case 'quy-lay':
      n.action = 'quy-lay';
      p.t -= dt;
      if (p.t <= 0) {
        p.phase = 'stand';
        p.t = randRange(1.5, 3);
      }
      break;
    case 'stand': {
      p.t -= dt;
      const f = p.follower;
      const followerBusy = f !== null && f.ritual !== 'none';
      if (p.t <= 0 && !followerBusy && spot) leave(def, p, spot);
      break;
    }
  }
}

function arrive(def: PartyDef, p: Party): void {
  const n = p.leader;
  p.yieldT = 0;
  if (p.goal === 'spot' && p.spots) {
    const spot = WORSHIP_SPOTS[p.spots[0]];
    if (isPlayerAtAltar(spot.altar)) {
      // the player came first: move to another free spot, or give up this visit
      const alt = def.follower ? null : reserveAlternative(def.id, p.spots[0]);
      if (alt === null) return leave(def, p, spot);
      p.route = routeSpotToSpot(spot, WORSHIP_SPOTS[alt]);
      p.spots = [alt];
      p.ri = 0;
      return;
    }
    p.phase = 'face';
    p.t = FACE_TIME;
    if (p.follower) {
      p.follower.mode = 'to-spot';
      p.follower.trail.length = 0;
    }
    return;
  }
  if (p.goal === 'out') {
    p.hops = Math.random() < 0.5 ? 1 : 0;
    p.route = routeWander(n);
    p.ri = 0;
    p.goal = 'wander';
    return;
  }
  // wander point reached: look around and wait
  p.phase = 'wait';
  p.t = p.hops > 0 ? randRange(3, 6) : randRange(def.yardWait[0], def.yardWait[1]);
  n.wantHeading = n.heading + randRange(-1.2, 1.2);
}

// ─── Follower (child) loop ──────────────────────────────────────────────────
function stepFollower(def: PartyDef, p: Party, f: FollowerRuntime, dt: number): void {
  f.moving = false;
  f.action = 'none';
  const voice = def.follower?.voice ?? 'child';
  if (f.ritual === 'none' && stepNpcReply(f, voice, dt)) return;
  const lead = p.leader;

  if (f.mode === 'to-spot' || f.mode === 'at-spot') {
    const spot = p.spots && p.spots[1] !== undefined ? WORSHIP_SPOTS[p.spots[1]] : null;
    if (!spot) {
      f.mode = 'trail';
      return;
    }
    if (f.mode === 'to-spot') {
      if (moveToward(f, spot.x, spot.z, def.walkSpeed * 1.1 * dt)) f.mode = 'at-spot';
      return;
    }
    f.wantHeading = spot.rotY;
    if (f.ritual === 'none' && (p.phase === 'vai' || p.phase === 'quy-lay')) {
      cancelReply(f.reply);
      f.ritual = p.phase;
      f.ritualT = p.phase === 'vai' ? VAI_DURATION : QUY_LAY_DURATION;
    }
    if (f.ritual !== 'none') {
      f.action = f.ritual;
      f.ritualT -= dt;
      if (f.ritualT <= 0) f.ritual = 'none';
    }
    return;
  }

  // trail: walk through the leader's recorded positions, keeping FOLLOW_GAP behind
  const q = f.trail;
  if (q.length === 0) {
    const d = Math.hypot(lead.x - f.x, lead.z - f.z);
    if (d > 0.3) f.wantHeading = Math.atan2(lead.x - f.x, lead.z - f.z);
    return;
  }
  let remaining = Math.hypot(q[0].x - f.x, q[0].z - f.z);
  for (let i = 1; i < q.length; i++) remaining += Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z);
  remaining += Math.hypot(lead.x - q[q.length - 1].x, lead.z - q[q.length - 1].z);
  if (remaining <= FOLLOW_GAP) {
    f.wantHeading = Math.atan2(lead.x - f.x, lead.z - f.z);
    return;
  }
  const speed = def.walkSpeed * (remaining > FOLLOW_GAP + 0.6 ? 1.45 : 1.0);
  let step = Math.min(speed * dt, remaining - FOLLOW_GAP);
  while (step > 0 && q.length > 0) {
    const d = Math.hypot(q[0].x - f.x, q[0].z - f.z);
    if (d <= step) {
      step -= d;
      if (d > 0.001) f.wantHeading = Math.atan2(q[0].x - f.x, q[0].z - f.z);
      f.x = q[0].x;
      f.z = q[0].z;
      q.shift();
    } else {
      moveToward(f, q[0].x, q[0].z, step);
      step = 0;
    }
  }
  f.moving = true;
}

// ─── Components ─────────────────────────────────────────────────────────────
interface NpcViewProps {
  def: NpcDef;
  group: RefObject<THREE.Group | null>;
  moving: boolean;
  action: PlayerAction;
  speed: number;
  getPrayer: () => PrayerBubbleState | undefined;
  getSpeech: () => SpeechState | undefined;
}

function NpcView({ def, group, moving, action, speed, getPrayer, getSpeech }: NpcViewProps) {
  const headY = AGE_PROPORTIONS[def.config.age].height;
  return (
    <group ref={group}>
      <CharacterModel config={def.config} moving={moving} speed={speed} action={action} />
      <PrayerBubble get={getPrayer} height={action === 'quy-lay' ? headY * 0.62 + 0.3 : headY + 0.3} />
      <SpeechBubble get={getSpeech} height={headY + 0.22} />
    </group>
  );
}

interface Shown {
  moving: boolean;
  action: PlayerAction;
}

/** Hidden in front of the player, and when walking right through them (a yielding NPC moves on after a while). */
function npcShare(n: NpcRuntime, age: CharacterAge, camera: THREE.Vector3): number {
  const p = ambientWorld.player;
  const apart = (Math.hypot(p.x - n.x, p.z - n.z) - 0.25) / 0.2;
  return Math.max(0, Math.min(apart, viewShare(camera, p, n.x, n.z, AGE_PROPORTIONS[age].height)));
}

function applyNpc(
  n: NpcRuntime,
  g: THREE.Group | null,
  shown: Shown,
  setMoving: (v: boolean) => void,
  setAction: (v: PlayerAction) => void,
  dt: number,
  visible: boolean,
  share: Share,
): void {
  n.heading += shortestAngle(n.heading, n.wantHeading) * damp(TURN_RATE, dt);
  if (g) {
    g.position.set(n.x, 0, n.z);
    g.rotation.y = n.heading;
    g.visible = visible && share.value > 0; // takes the speech bubble along
  }
  if (shown.moving !== n.moving) {
    shown.moving = n.moving;
    setMoving(n.moving);
  }
  if (shown.action !== n.action) {
    shown.action = n.action;
    setAction(n.action);
  }
}

/** Thắp hương pose + incense bundle for one NPC (runs after the character animation). */
function stepIncense(
  n: NpcRuntime,
  g: THREE.Group | null,
  hands: { current: ChibiHands | null },
  bundle: THREE.Group,
  phase: Phase,
  t: number,
  dt: number,
  time: number,
): void {
  if (!g) return;
  let h = hands.current;
  if (!h || h.root.parent !== g) {
    h = findChibiHands(g);
    hands.current = h;
  }
  if (!h) return;
  if (bundle.parent !== h.armL.end) h.armL.end.add(bundle);
  // hold the clasp through the incense phase and the first half second of the vái (which
  // takes over with its own clasp), then let the procedural animation run alone
  const holdPose = phase === 'incense' || (phase === 'vai' && VAI_DURATION - t < 0.5);
  n.incenseW += ((holdPose ? 1 : 0) - n.incenseW) * damp(holdPose ? 6 : 10, dt);
  applyClaspPose(h, n.incenseW);
  bundle.visible = n.holdIncense;
  if (n.holdIncense) flickerIncense(bundle, time);
}

function WorshipperParty({ def, index }: { def: PartyDef; index: number }) {
  const state = useRef<Party | null>(null);
  const leadGroup = useRef<THREE.Group>(null);
  const followGroup = useRef<THREE.Group>(null);
  const leadHands = useRef<ChibiHands | null>(null);
  const leadShare = useRef<Share>({ value: 1 });
  const followShare = useRef<Share>({ value: 1 });
  const bundle = useMemo(() => createIncenseBundle(), []);
  const leadShown = useRef<Shown>({ moving: false, action: 'none' });
  const followShown = useRef<Shown>({ moving: false, action: 'none' });
  const [leadMoving, setLeadMoving] = useState(false);
  const [leadAction, setLeadAction] = useState<PlayerAction>('none');
  const [followMoving, setFollowMoving] = useState(false);
  const [followAction, setFollowAction] = useState<PlayerAction>('none');

  const getLeadPrayer = useCallback(() => state.current?.leader.prayer, []);
  const getLeadSpeech = useCallback(() => state.current?.leader.speech, []);
  const getFollowPrayer = useCallback(() => state.current?.follower?.prayer, []);
  const getFollowSpeech = useCallback(() => state.current?.follower?.speech, []);

  useEffect(() => () => releaseSpots(def.id), [def.id]);
  useEffect(() => {
    if (leadGroup.current) makeSeeThrough(leadGroup.current, leadShare.current);
    if (followGroup.current) makeSeeThrough(followGroup.current, followShare.current);
  }, []);
  useEffect(() => () => void bundle.removeFromParent(), [bundle]);

  usePlayerEmotes((ev: PlayerEmote) => {
    const p = state.current;
    if (!p) return;
    // standing at a worship spot, a ritual emote is not answered (no turning the back on the altar)
    const ritualEmote = ev.action === 'vai' || ev.action === 'quy-lay';
    planReply(p.leader.reply, ev, p.leader.x, p.leader.z, BUSY.has(p.phase) || (ritualEmote && p.phase === 'stand'));
    const f = p.follower;
    if (f) planReply(f.reply, ev, f.x, f.z, f.ritual !== 'none' || (f.mode === 'at-spot' && (BUSY.has(p.phase) || ritualEmote)));
  });

  useFrame(({ camera, clock }, rawDt) => {
    if (!state.current) state.current = createParty(def, index);
    const p = state.current;
    const dt0 = Math.min(rawDt, 0.05);
    const far = Math.hypot(camera.position.x - p.leader.x, camera.position.z - p.leader.z) > FAR_RANGE;
    let dt = dt0;
    if (far) {
      // throttled: a few logic steps per second while nobody can see us
      p.farAcc += dt0;
      if (p.farAcc < FAR_STEP) return;
      dt = Math.min(p.farAcc, 0.5);
      p.farAcc = 0;
    }
    stepLeader(def, p, dt);
    if (p.follower) stepFollower(def, p, p.follower, dt);

    leadShare.current.value = npcShare(p.leader, def.leader.config.age, camera.position);
    applyNpc(p.leader, leadGroup.current, leadShown.current, setLeadMoving, setLeadAction, dt, !far, leadShare.current);
    if (p.follower && def.follower) {
      followShare.current.value = npcShare(p.follower, def.follower.config.age, camera.position);
      applyNpc(p.follower, followGroup.current, followShown.current, setFollowMoving, setFollowAction, dt, !far, followShare.current);
    }
    if (!far) stepIncense(p.leader, leadGroup.current, leadHands, bundle, p.phase, p.t, dt, clock.elapsedTime);
  });

  return (
    <>
      <NpcView
        def={def.leader}
        group={leadGroup}
        moving={leadMoving}
        action={leadAction}
        speed={def.leader.animSpeed}
        getPrayer={getLeadPrayer}
        getSpeech={getLeadSpeech}
      />
      {def.follower && (
        <NpcView
          def={def.follower}
          group={followGroup}
          moving={followMoving}
          action={followAction}
          speed={def.follower.animSpeed}
          getPrayer={getFollowPrayer}
          getSpeech={getFollowSpeech}
        />
      )}
    </>
  );
}

export function Worshippers() {
  return (
    <>
      {PARTIES.map((def, i) => (
        <WorshipperParty key={def.id} def={def} index={i} />
      ))}
      <IncensePuffs />
    </>
  );
}
