/**
 * @project AncestorTree
 * @file src/lib/__tests__/game-folk.test.ts
 * @description Rhythm, staging and framing of kéo co, đẩy gậy and đánh đu: shared by every screen, never
 *              hinting at the result before it is announced, always matching it afterwards.
 * @version 1.1.0
 * @updated 2027-01-02
 */
import { describe, expect, it } from 'vitest';
import { advanceOutdoor, applyOutdoor, createOutdoorState, outdoorSnapshot, swingEnergyAfter, STATIONS, type OutdoorSnapshot } from '../game-outdoor';
import {
  BEAT_MS, DRAG_MS, PARTY_MS, READY_MS, STEP_MS, SWING_RADIAN_MS, beatPhase, contestEffort, contestStage, createContestView, folkCues, heaveAt,
  rhythmUntil, strainAt, swingCueIn, teamOf, watchContest, type ContestId,
} from '@/components/game/temple-scene/outdoor/folk-rhythm';
import { SWING_SPAN, contestOffset, stationPose, swingAngle } from '@/components/game/temple-scene/outdoor/geometry';
import { localEffort, localOutcome, type OutdoorRuntime } from '@/components/game/temple-scene/outdoor/use-outdoor';
import { gameViewOffset } from '@/components/game/temple-scene/camera-follow';
import { EFFORT, swingDip } from '@/components/game/character/folk-clock';

const CONTESTS: ContestId[] = ['tug', 'stick'];
const PERIOD = SWING_RADIAN_MS * Math.PI * 2;
const START = 1_000_000;

/** A room whose round just ended with this winner. */
function finished(winner: 0 | 1) {
  const state = createOutdoorState(START, () => 0);
  applyOutdoor(state, 'me', 'Mình', { type: 'join', station: 'tug' }, START + 19_000, () => 0);
  applyOutdoor(state, 'me', 'Mình', { type: 'hold', holding: true }, START + 19_500, () => 0);
  const before = structuredClone(outdoorSnapshot(state, 'me', START + 19_900));
  const end = START + 20_000;
  advanceOutdoor(state, end, () => winner * 0.9);
  return { state, before, after: structuredClone(outdoorSnapshot(state, 'me', end)), end };
}
const playing = (patch: Partial<OutdoorSnapshot['rounds']['tug']> = {}) => {
  const snapshot = structuredClone(outdoorSnapshot(createOutdoorState(START, () => 0.5), null, START));
  for (const id of CONTESTS) Object.assign(snapshot.rounds[id], patch);
  return snapshot;
};

describe('nhịp hò', () => {
  it('throws the weight in on "dô!" and rests on "hò"', () => {
    expect(heaveAt(0.2)).toBe(0);
    expect(heaveAt(0.55)).toBe(1);
    expect(beatPhase(START, START + BEAT_MS * 3.5)).toBeCloseTo(0.5);
  });
  it('rewards a press on the beat with a deeper pull and ignores the others', () => {
    const snapshot = playing();
    const go = START + BEAT_MS * 4.5;
    for (const id of CONTESTS) {
      expect(rhythmUntil(id, 0, go - 200, snapshot)).toBeGreaterThan(go);
      expect(rhythmUntil(id, 0, go + 200, snapshot)).toBeGreaterThan(go + 200);
      expect(rhythmUntil(id, 0, go - BEAT_MS / 2, snapshot)).toBe(0);
    }
    expect(EFFORT.deep).toBeGreaterThan(EFFORT.steady);
  });
  it('tightens at the very end while the rope settles in the middle', () => {
    const snapshot = playing(), { end } = snapshot.rounds.tug;
    expect(strainAt(snapshot.rounds.tug, end - 8000)).toBe(0);
    expect(strainAt(snapshot.rounds.tug, end - 1000)).toBe(1);
    for (const id of CONTESTS) for (let t = end - 1400; t < end; t += 50) expect(Math.abs(contestOffset(id, t, snapshot))).toBeLessThan(0.05);
  });
  it('lets go again when the next round is late to arrive', () => {
    const { tug } = playing().rounds;
    expect(strainAt(tug, tug.end + 3000)).toBe(1);
    expect(strainAt(tug, tug.end + 8000)).toBe(0);
  });
});

describe('trống và tiếng hò', () => {
  const beat = (stage: Parameters<typeof folkCues>[0], strain = 0) => Array.from({ length: 8 }, (_, step) => folkCues(stage, step, strain));
  it('calls "hò" on the beat and lands the drum with "dô!", when the weight goes in', () => {
    const play = beat('play');
    expect(play.findIndex(cues => cues.includes('ho')) * STEP_MS).toBe(0);
    const go = play.findIndex(cues => cues.includes('do'));
    expect(play[go]).toContain('drum');
    expect(heaveAt(go * STEP_MS / BEAT_MS)).toBeGreaterThan(0.7);
  });
  it('rolls while both sides lock up, without losing the call', () => {
    const tense = beat('play', 1);
    expect(tense.filter(cues => cues.includes('roll')).length).toBeGreaterThan(4);
    expect(tense.flat()).toEqual(expect.arrayContaining(['ho', 'do']));
  });
  it('keeps the shouting to the contest and goes quiet before the next round', () => {
    for (const stage of ['drag', 'party', 'ready'] as const) expect(beat(stage).flat()).not.toContain('do');
    expect(beat('ready').flat()).toEqual([]);
  });
});

describe('phân thắng thua', () => {
  it('looks the same before the announcement whoever wins', () => {
    const blue = finished(0), red = finished(1);
    for (const id of CONTESTS) for (let t = START; t < blue.end; t += 333)
      expect(contestOffset(id, t, blue.before)).toBe(contestOffset(id, t, red.before));
  });
  it('carries the rope to the winner and the pole towards the loser', () => {
    for (const winner of [0, 1] as const) {
      const { after, end } = finished(winner), side = winner ? 1 : -1;
      const tug = contestOffset('tug', end + DRAG_MS, after), stick = contestOffset('stick', end + DRAG_MS, after);
      // xanh stands on the left in both games
      expect(tug * side).toBeGreaterThan(1.5);
      expect(stick * side).toBeLessThan(-1.5);
      expect(Math.abs(contestOffset('tug', end + READY_MS, after))).toBeLessThan(0.05);
    }
  });
  it('stages a last heave, a party and a moment to get ready', () => {
    const { after, end } = finished(0), round = after.rounds.tug;
    expect([0, DRAG_MS + 10, PARTY_MS + 10, READY_MS + 10].map(t => contestStage(round, end + t))).toEqual(['drag', 'party', 'ready', 'play']);
    expect(contestEffort('party', true)).toBe(EFFORT.cheer);
    expect(contestEffort('party', false)).toBe(EFFORT.beaten);
    expect(rhythmUntil('tug', 0, end + BEAT_MS * 0.5, after)).toBe(0);
  });
  it('plays the finale in full when the result arrives late, keeping the seats of who was there', () => {
    const { before, after, end } = finished(1), view = createContestView();
    watchContest(view, 'tug', before, end - 100, true, 0.016);
    const heard = end + 1400;
    watchContest(view, 'tug', after, heard, true, 0.016);
    expect(contestStage(after.rounds.tug, heard + 10, view)).toBe('drag');
    expect(Math.abs(contestOffset('tug', heard, after, view))).toBeLessThan(0.05);
    expect(view.vacated).toEqual([before.self!.slot]);
  });
  it('does not replay an old result for someone who just walked up', () => {
    const { after, end } = finished(1), view = createContestView();
    watchContest(view, 'tug', after, end + 9000, false, 0.016);
    expect(contestStage(after.rounds.tug, end + 9000, view)).toBe('play');
  });
  it('lets a seated player celebrate between two rounds of a match, but not someone who sat down after it', () => {
    const { state, after, end } = finished(0); // "me" is in the blue team, one round is not a match yet
    const seen = (snapshot: OutdoorSnapshot): OutdoorRuntime => ({ snapshot, receivedAt: 0, holding: true, mode: 'shared',
      contest: { tug: { ...createContestView(), seenAt: end }, stick: createContestView() }, finale: null, rhythmUntil: 0 });
    expect(after.self?.station).toBe('tug');
    expect(localOutcome(seen(after), end + DRAG_MS + 10)).toMatchObject({ stage: 'party', won: true, result: { score: [1, 0] } });
    expect(localEffort(seen(after), end + DRAG_MS + 10, false)).toBe(EFFORT.cheer);
    expect(localOutcome(seen(after), end + READY_MS + 10)).toBeNull();
    applyOutdoor(state, 'late', 'Muộn', { type: 'join', station: 'tug' }, end + 500, () => 0);
    expect(localOutcome(seen(outdoorSnapshot(state, 'late', end + 600)), end + DRAG_MS + 10)).toBeNull();
  });
  it('splits the seats into the same teams as the rules', () => {
    expect([0, 2, 3, 5].map(slot => teamOf('tug', slot))).toEqual([0, 0, 1, 1]);
    expect([0, 1].map(slot => teamOf('stick', slot))).toEqual([0, 1]);
  });
});

describe('đánh đu đôi', () => {
  it('gives each partner their own turn to dip, half a swing apart, at the lowest point', () => {
    for (const slot of [0, 1]) {
      const at = START + swingCueIn(slot, START);
      expect(Math.abs(swingAngle(playing(), at))).toBeLessThan(0.01);
      expect(swingDip(at / SWING_RADIAN_MS, slot)).toBeCloseTo(1, 2);
      expect(swingDip(at / SWING_RADIAN_MS, 1 - slot)).toBe(0);
      expect(rhythmUntil('swing', slot, at, null)).toBeGreaterThan(at + PERIOD);
      expect(rhythmUntil('swing', slot, at + PERIOD / 2, null)).toBe(0);
    }
  });
  it('builds height while holding and dies down slowly after letting go', () => {
    expect(swingEnergyAfter({ energy: 0, drive: 1 }, 5000)).toBeGreaterThan(0.6);
    const fading = swingEnergyAfter({ energy: 1, drive: 0 }, 2000);
    expect(fading).toBeGreaterThan(0.5);
    expect(fading).toBeLessThan(0.9);
  });
  it('keeps both partners face to face on the board and above the ground', () => {
    const snapshot = playing();
    for (let t = START; t < START + PERIOD; t += 60) {
      const a = stationPose('swing', 0, t, snapshot), b = stationPose('swing', 1, t, snapshot);
      expect(Math.cos(a.rotY - b.rotY)).toBeCloseTo(-1);
      expect(Math.sin(a.rotY) * (b.x - a.x) + Math.cos(a.rotY) * (b.z - a.z)).toBeGreaterThan(0);
      expect(Math.min(a.y, b.y)).toBeGreaterThan(0.1);
    }
  });
});

describe('khung hình dọc', () => {
  /** Horizontal half angle of the 55° camera on a 412 × 891 phone. */
  const HALF = Math.atan(Math.tan((55 / 2) * Math.PI / 180) * 412 / 891);
  const cases = [['tug', 0, [3, 4]], ['tug', 3, [0, 1]], ['stick', 0, [1]], ['stick', 1, [0]], ['swing', 0, [1]], ['swing', 1, [0]]] as const;
  it.each(cases)('%s from slot %i shows the others beside the player', (id, slot, others) => {
    const me = stationPose(id, slot, START, playing()), yaw = me.rotY + gameViewOffset(id, slot);
    const camera = { x: me.x - Math.sin(yaw) * 5.1, z: me.z - Math.cos(yaw) * 5.1 };
    for (const other of others) {
      const p = stationPose(id, other, START, playing());
      const off = Math.atan2(p.x - camera.x, p.z - camera.z) - yaw, angle = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      expect(angle).toBeLessThan(HALF);
      expect(angle).toBeGreaterThan(0.06);
    }
    // from the road, and never through the legs of the swing
    if (id === 'swing') expect(Math.abs(camera.x - STATIONS.swing.x)).toBeLessThan(SWING_SPAN);
    else expect(camera.z).toBeGreaterThan(me.z);
  });
});
