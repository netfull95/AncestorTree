/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/outdoor-hud.tsx
 * @description Outdoor activities on the round "Xem" button (câu cá, bắt vịt, kéo co, phóng sinh…), plus a
 *              small chip for the local fishing basket, play mode and rules.
 * @version 1.3.0
 * @updated 2027-01-01
 */
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpFromLine, Bird, Bot, Fish, FishingHook, HandGrab, Hourglass, ShoppingBasket, SlidersHorizontal, Users, Waves, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { STATIONS, duckPosition, DUCK_COUNT, type StationId } from '@/lib/game-outdoor';
import { BASKET_SIZE, DANGER_TENSION, FISH_SPECIES } from '@/lib/game-local-fishing';
import { ContextButton, ContextControls, ContextSideButton, HudHint, type ContextButtonProps } from '../hud/context-button';
import { useCoarsePointer } from '../touch-controls';
import { BeatRing, ContestHud } from './contest-hud';
import { CatchCard, FightPanel, FishLogList, caughtSpecies, fishingHint } from './fishing-hud';
import { outdoorNow, type OutdoorController } from './use-outdoor';

const HOLD_LABEL: Record<Exclude<StationId, 'fish'>, string> = { swing: 'Giữ để nhún', tug: 'Giữ để kéo', stick: 'Giữ để đẩy' };
const RULES: Record<StationId, string> = {
  tug: 'Mỗi đội 3 người, vào thay NPC. Giữ nút theo tiếng “Hò… dô!” cho vui; kết quả ngẫu nhiên, không tính điểm.',
  stick: 'Hai người, vào thay NPC. Giữ nút theo tiếng “Hò… dô!” cho vui; kết quả ngẫu nhiên, không tính điểm.',
  swing: 'Giữ nút để lấy đà, thả để chậm dần. Hai người thay nhau nhún khi đu qua điểm thấp nhất. Hết lượt, nhường chỗ rồi bấm lại để chơi tiếp.',
  fish: 'Phao chìm hẳn thì giật cần. Giữ nút để kéo, cá vùng thì thả tay kẻo đứt dây. Sổ cá lưu trên máy này, giỏ cá mất khi tải lại game.',
};

/** What the round button does right now; `id` remounts it whenever the action changes. */
type PrimaryAction = Omit<ContextButtonProps, 'disabled'> & { id: string; disabled: boolean };

export function OutdoorHud({ game, paused, inTemple }: { game: OutdoorController; paused: boolean; inTemple: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const coarse = useCoarsePointer();
  const { snapshot, mode, status, busy, hold, context, fishing } = game;
  const { near, swimming, release } = context;
  const self = snapshot?.self;
  const station = self?.station;
  useEffect(() => { if (paused) hold(false); }, [paused, hold]);
  const catchDuck = () => {
    const p = game.player.current, now = outdoorNow(game.runtime.current);
    let nearest = 0, distance = Infinity;
    for (let id = 0; id < DUCK_COUNT; id++) {
      if ((snapshot?.ducks[id] ?? 0) > now) continue;
      const d = duckPosition(id, now), delta = Math.hypot(d.x - p.x, d.z - p.z);
      if (delta < distance) { distance = delta; nearest = id; }
    }
    void game.send({ type: 'catch', duck: nearest, x: p.x, z: p.z });
  };
  const ready = status === 'ready';
  const canPlay = ready && (mode === 'practice' || game.authenticated);
  const contextual = !inTemple && (station || swimming || release || near);
  const full = !!near && (snapshot?.seats[near].length ?? 0) >= STATIONS[near].capacity;
  const { phase, run, tension, basket } = fishing.current;
  const fishy = station === 'fish' || near === 'fish' || release;
  const summary = fishy ? `${basket.length}/${BASKET_SIZE}` : station === 'tug' ? `Đội ${self!.slot < 3 ? 'xanh' : 'đỏ'}` : null;
  const activity = station ?? (swimming ? null : near);

  const practice: PrimaryAction = { id: 'practice', label: 'Thử với NPC', Icon: Bot, disabled: busy || paused, onPress: () => void game.changeMode('practice') };
  const releaseFrom = (source: 'basket' | 'provided') => () => void game.send({ type: 'release', source, x: game.player.current.x, z: game.player.current.z });
  const primary = ((): PrimaryAction | null => {
    if (station === 'fish') {
      if (phase === 'landed' || phase === 'storing') return { id: 'store', label: phase === 'storing' ? 'Đang cất cá…' : 'Cho vào giỏ', Icon: ShoppingBasket,
        disabled: paused || phase === 'storing', onPress: () => void game.send({ type: 'store-fish' }) };
      if (phase === 'idle') return { id: 'cast', label: 'Thả câu', Icon: FishingHook, disabled: paused || basket.length >= BASKET_SIZE, onPress: () => void game.send({ type: 'cast' }) };
      // One button from the wait to the landing: the press that strikes keeps holding the line.
      const line = { id: 'line', disabled: paused, onHold: hold };
      if (phase === 'wait') return { ...line, label: 'Đợi phao chìm', Icon: Hourglass, tone: 'quiet' };
      if (phase === 'bite') return { ...line, label: 'Giật cần!', Icon: ArrowUpFromLine, pulse: true };
      return run !== 'rest' || tension > DANGER_TENSION ? { ...line, label: 'Thả tay!', Icon: Waves, tone: 'danger' } : { ...line, label: 'Giữ để kéo', Icon: HandGrab };
    }
    if (station) return { id: `hold-${station}`, label: HOLD_LABEL[station], Icon: HandGrab, disabled: paused || !ready, onHold: hold };
    // Guests and lost connections get the NPC game on the same button instead of a dead one.
    const offline = !canPlay && status !== 'connecting';
    if (swimming) return offline ? practice : { id: 'catch', label: 'Bắt vịt', Icon: Bird, disabled: !canPlay || busy || paused, onPress: catchDuck };
    if (near) return near !== 'fish' && offline ? practice : { id: `join-${near}`, label: STATIONS[near].label, ariaLabel: `Tham gia ${STATIONS[near].label.toLowerCase()}`,
      Icon: near === 'fish' ? FishingHook : Users, disabled: paused || (near !== 'fish' && (!canPlay || busy || full)), onPress: () => void game.send({ type: 'join', station: near }) };
    if (release) return basket.length
      ? { id: 'release-basket', label: 'Thả cá trong giỏ', Icon: Waves, disabled: paused, onPress: releaseFrom('basket') }
      : { id: 'release-provided', label: 'Thả cá có sẵn', Icon: Waves, disabled: paused, onPress: releaseFrom('provided') };
    return null;
  })();
  const hint = station === 'fish' ? fishingHint(fishing.current)
    : station || swimming || !near || near === 'fish' ? null
      : status === 'unavailable' ? 'Chưa kết nối được khu chơi chung'
        : ready && !canPlay ? 'Cần đăng nhập để chơi chung'
          : canPlay && full ? 'Đã đủ người, đứng xem và thử lại'
            : near === 'swing' && game.swingOver ? 'Hết lượt, nhường chỗ nhé. Bấm để đu tiếp' : null;

  if (!contextual) return null;
  return <>
    <aside className={`absolute left-3 top-16 z-20 max-w-[calc(100vw-12rem)] rounded-xl bg-amber-50/95 text-amber-950 shadow-lg backdrop-blur-sm ${expanded ? 'w-48' : ''}`}
      onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()} aria-label="Ao làng và sân chơi">
      <button className={`flex w-full items-center gap-1.5 px-3 text-left text-xs font-semibold ${coarse ? 'min-h-11' : 'py-2'}`} onClick={() => setExpanded(v => !v)} aria-expanded={expanded}
        aria-label={fishy ? `Giỏ cá ${basket.length}/${BASKET_SIZE} và sổ cá` : summary ? `Tùy chọn trò chơi · ${summary}` : 'Tùy chọn trò chơi'}>
        {fishy ? <ShoppingBasket className="h-4 w-4" aria-hidden="true" /> : <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
        {(!coarse || expanded) && <span>{fishy ? 'Giỏ cá' : 'Tùy chọn'}</span>}
        {summary && <span>{summary}</span>}
      </button>
      {expanded && <div className="max-h-[min(45vh,calc(100vh-17rem))] space-y-2 overflow-y-auto px-3 pb-3 text-xs touch-auto">
        {!fishy && <><p>{mode === 'practice' ? 'Chơi thử với NPC' : status === 'connecting' ? 'Đang kết nối…' : status === 'unavailable' ? 'Chưa kết nối được khu vui chơi chung.' : 'Chơi chung · người thật và NPC'}</p>
        <div className="flex flex-col gap-1">
          <Button size="sm" variant={mode === 'shared' ? 'default' : 'outline'} disabled={busy} onClick={() => void game.changeMode('shared')}>Chơi chung</Button>
          <Button size="sm" variant={mode === 'practice' ? 'default' : 'outline'} disabled={busy} onClick={() => void game.changeMode('practice')}>Thử với NPC</Button>
        </div>
        {mode === 'shared' && ready && !game.authenticated && <p><Link className="underline" href="/login?next=/game">Đăng nhập</Link> để chơi ván chung.</p>}
        </>}
        {swimming && <p>Dùng cần điều khiển hoặc WASD để bơi. Đến gần vịt rồi bắt.</p>}
        {fishy && <><p className="font-semibold">Sổ cá {caughtSpecies(fishing.current)}/{FISH_SPECIES.length}</p>
        <FishLogList fishing={fishing.current} />
        <p>Cá mập, cá đuối, cá chép vàng là cá đặc biệt trong game.</p></>}
        {activity && <p>{RULES[activity]}</p>}
      </div>}
    </aside>
    {hint && !paused && <HudHint>{hint}</HudHint>}
    {station === 'fish' && !paused && phase === 'fight' && <FightPanel fishing={fishing.current} />}
    {station === 'fish' && !paused && phase === 'landed' && <CatchCard fishing={fishing.current} />}
    {activity && activity !== 'fish' && !paused && (station || activity !== 'swing') && <ContestHud key={activity} station={activity} runtime={game.runtime} />}
    {primary && <ContextControls label="Hành động hoạt động">
      {station && <ContextSideButton label="Dừng" ariaLabel="Dừng cuộc chơi" Icon={X} disabled={station !== 'fish' && busy} onPress={() => { hold(false); void game.send({ type: 'leave' }); }} />}
      {primary.id === 'release-basket' && <ContextSideButton label="Cá có sẵn" ariaLabel="Thả cá có sẵn" Icon={Fish} disabled={paused} onPress={releaseFrom('provided')} />}
      {station && station !== 'fish' ? <BeatRing key={primary.id} station={station} runtime={game.runtime}><ContextButton {...primary} /></BeatRing>
        : <ContextButton {...primary} key={primary.id} />}
    </ContextControls>}
  </>;
}
