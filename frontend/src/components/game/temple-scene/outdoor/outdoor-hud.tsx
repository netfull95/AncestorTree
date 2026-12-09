/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/outdoor/outdoor-hud.tsx
 * @description Contextual activity toolbar replacing social actions, with local fishing basket.
 * @version 1.1.0
 * @updated 2026-12-09
 */
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { STATIONS, duckPosition, DUCK_COUNT } from '@/lib/game-outdoor';
import { FISH_SPECIES } from '@/lib/game-local-fishing';
import { outdoorNow, type OutdoorController } from './use-outdoor';

export function OutdoorHud({ game, paused, inTemple }: { game: OutdoorController; paused: boolean; inTemple: boolean }) {
  const [expanded, setExpanded] = useState(false);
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
  const holdingLabel = station === 'fish' ? 'Giữ để kéo cá' : station === 'swing' ? 'Giữ để nhún đu' : station === 'tug' ? 'Giữ để kéo co' : 'Giữ để đẩy gậy';
  const fishBiting = !!self?.biteAt && (snapshot?.now ?? 0) >= self.biteAt;
  const contextual = !inTemple && (station || swimming || release || near);
  const caught = FISH_SPECIES.find(f => f.id === fishing.current.lastCatch);
  const basket = fishing.current.basket;
  const landed = FISH_SPECIES.find(f => f.id === fishing.current.landed);
  return <>
    {contextual && <aside className="absolute left-3 top-16 z-20 w-48 max-w-[calc(100vw-12rem)] rounded-xl bg-amber-50/95 text-amber-950 shadow-lg backdrop-blur-sm"
      onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()} aria-label="Ao làng và sân chơi">
      <button className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold" onClick={() => setExpanded(v => !v)} aria-expanded={expanded}>
        <span>{station === 'fish' || near === 'fish' || release ? `Giỏ cá · ${basket.length}/20` : 'Tùy chọn trò chơi'}</span><span aria-hidden>{expanded ? '−' : '+'}</span>
      </button>
      {expanded && <div className="max-h-[45vh] space-y-2 overflow-y-auto px-3 pb-3 text-xs touch-auto">
        {station !== 'fish' && near !== 'fish' && !release && <><p>{mode === 'practice' ? 'Chơi thử với NPC' : status === 'connecting' ? 'Đang kết nối…' : status === 'unavailable' ? 'Chưa kết nối được khu vui chơi chung.' : 'Chơi chung · người thật và NPC'}</p>
        <div className="flex flex-col gap-1">
          <Button size="sm" variant={mode === 'shared' ? 'default' : 'outline'} disabled={busy} onClick={() => void game.changeMode('shared')}>Chơi chung</Button>
          <Button size="sm" variant={mode === 'practice' ? 'default' : 'outline'} disabled={busy} onClick={() => void game.changeMode('practice')}>Thử với NPC</Button>
        </div>
        {mode === 'shared' && ready && !game.authenticated && <p><Link className="underline" href="/login?next=/game">Đăng nhập</Link> để chơi ván chung.</p>}
        </>}
        {(station === 'fish' || near === 'fish' || release) && <><p>Câu cá tự do, không cần đăng nhập. Giỏ tạm giữ trong lượt mở game này.</p>
        <ul aria-label="Các loại cá trong giỏ">{FISH_SPECIES.map(f => <li key={f.id}>{f.label}: {basket.filter(id => id === f.id).length}</li>)}</ul>
        <p>Cá mập, cá đuối là cá đặc biệt trong game.</p></>}
      </div>}
    </aside>}
    {contextual && <div role="toolbar" aria-label="Hành động hoạt động" className="absolute right-3 top-1/2 z-20 max-h-[65vh] w-40 -translate-y-1/2 space-y-2 overflow-y-auto rounded-xl bg-amber-50/95 p-3 text-xs text-amber-950 shadow-lg touch-auto"
      onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      {station ? <>
        <p className="font-semibold text-sm">{STATIONS[station].label}</p>
        {station === 'tug' && <p>Đội {self.slot < 3 ? 'xanh' : 'đỏ'} · 3 người/đội</p>}
        {(station === 'tug' || station === 'stick') && <p>Kết quả ngẫu nhiên, không tính điểm.</p>}
        {station === 'swing' && <p>Thả để chậm dần. Hết lượt, nhường chỗ rồi chọn chơi lại.</p>}
        {station === 'fish' && <>
          <p>Giỏ cá: {basket.length}/20</p>
          {caught && <p role="status">Đã câu được {caught.label.toLowerCase()}!</p>}
          {landed ? <><p>Đã kéo lên: {landed.label}</p><Button className="w-full" size="sm" disabled={paused || !!fishing.current.storingUntil} onClick={() => void game.send({ type: 'store-fish' })}>{fishing.current.storingUntil ? 'Đang cất cá…' : 'Cho cá vào giỏ'}</Button></> : !self.biteAt ? <Button className="w-full" size="sm" disabled={paused || basket.length >= 20} onClick={() => void game.send({ type: 'cast' })}>Thả câu</Button>
            : <><p>{fishBiting ? 'Cá cắn rồi! Kéo dần vào bờ.' : 'Đang chờ cá cắn…'}</p><progress aria-label="Tiến độ kéo cá" className="h-2 w-full" value={self.progress} max={1} /></>}
        </>}
        {(station !== 'fish' || fishBiting) && <button className="min-h-14 w-full touch-none select-none rounded-lg bg-emerald-800 px-2 py-2 font-semibold text-white active:bg-emerald-950 disabled:opacity-50" disabled={paused || (station !== 'fish' && !ready)}
          onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); game.hold(true); }}
          onPointerUp={() => game.hold(false)} onPointerCancel={() => game.hold(false)} onLostPointerCapture={() => game.hold(false)}
          onKeyDown={e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) game.hold(true); } }}
          onKeyUp={e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); game.hold(false); } }} onBlur={() => game.hold(false)}>{holdingLabel}</button>}
        <Button className="w-full" size="sm" variant="outline" disabled={station !== 'fish' && busy} onClick={() => { game.hold(false); void game.send({ type: 'leave' }); }}>Dừng cuộc chơi</Button>
      </> : <>
        {swimming ? <><p className="font-semibold">Bơi lội</p><p>Dùng cần điều khiển hoặc WASD để bơi. Đến gần vịt rồi bắt.</p>
          <Button className="w-full" size="sm" disabled={!canPlay || busy || paused} onClick={catchDuck}>Bắt vịt</Button></>
          : near && <><p className="font-semibold">{STATIONS[near].label}</p>
            <Button className="w-full" size="sm" disabled={paused || (near !== 'fish' && (!canPlay || busy || (snapshot?.seats[near].length ?? 0) >= STATIONS[near].capacity))} onClick={() => void game.send({ type: 'join', station: near })}>{near === 'fish' ? 'Bắt đầu câu cá' : 'Tham gia / Chơi lại'}</Button>
            {near !== 'fish' && <p>Vào thay NPC. Đủ người thì đứng xem và thử lại.</p>}</>}
        {release && !swimming && <><p className="font-semibold">Phóng sinh</p>
          <Button className="w-full" size="sm" disabled={paused || !basket.length} onClick={() => void game.send({ type: 'release', source: 'basket', x: game.player.current.x, z: game.player.current.z })}>Thả cá trong giỏ</Button>
          <Button className="w-full" size="sm" variant="outline" disabled={paused} onClick={() => void game.send({ type: 'release', source: 'provided', x: game.player.current.x, z: game.player.current.z })}>Thả cá có sẵn</Button>
        </>}
        {(swimming || (near && near !== 'fish')) && !canPlay && <Button className="w-full" size="sm" disabled={busy || paused} onClick={() => void game.changeMode('practice')}>Thử với NPC</Button>}
      </>}
    </div>}
  </>;
}
