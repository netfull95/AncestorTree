/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/multiplayer/multiplayer-hud.tsx
 * @description Multiplayer HUD: connection status, online count and a collapsible shared chat
 *              box with history. Desktop: bottom-left above the hint line (Enter to chat).
 *              Touch: toggle button top-right opening a panel at the top (keeps joystick /
 *              buttons at the bottom free).
 * @version 1.1.1
 * @updated 2027-01-02
 */
'use client';

import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import { ChevronDown, ChevronUp, MessageCircle, Send, Users, X } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { GAME_CHAT_BODY_MAX } from '@/types';
import type { CharacterConfig } from '../../character-config';
import { useCoarsePointer } from '../touch-controls';
import { GAME_LOGIN_HREF } from '../panels/login-gate';
import type { ChatMessage, MultiplayerApi, MultiplayerStatus } from './use-multiplayer';

export interface MultiplayerHudProps {
  multiplayer: MultiplayerApi;
  config: CharacterConfig;
  /** true while a dialog / ritual / customiser is open */
  paused: boolean;
}

const STATUS_LABEL: Record<MultiplayerStatus, string> = {
  idle: 'Đang kết nối…',
  connecting: 'Đang kết nối…',
  online: 'Trực tuyến',
  offline: 'Ngoại tuyến',
};

const STATUS_DOT: Record<MultiplayerStatus, string> = {
  idle: 'bg-amber-400',
  connecting: 'bg-amber-400',
  online: 'bg-emerald-500',
  offline: 'bg-zinc-400',
};

const timeFmt = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });
const stop = (e: SyntheticEvent) => e.stopPropagation();

export function MultiplayerHud({ multiplayer, paused }: MultiplayerHudProps) {
  const coarse = useCoarsePointer();
  const [open, setOpen] = useState<boolean | null>(null); // null → default per device
  const isOpen = open ?? !coarse;
  const [seenCount, setSeenCount] = useState(0);
  const { messages, onlineCount, status } = multiplayer;
  const total = status === 'online' ? onlineCount + 1 : 1;
  const unread = isOpen ? 0 : Math.max(0, messages.length - seenCount);

  // Mark everything read while the box is open.
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => setSeenCount(messages.length), 0);
    return () => clearTimeout(t);
  }, [isOpen, messages.length]);

  if (paused) return null;

  if (coarse) {
    return (
      <div className="absolute right-3 top-14 z-20 flex flex-col items-end gap-2" onPointerDown={stop} onWheel={stop}>
        <button
          type="button"
          onClick={() => setOpen(!isOpen)}
          className="relative flex min-h-11 items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-sm font-medium text-zinc-800 shadow"
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Đóng trò chuyện' : 'Mở trò chuyện'}
        >
          <span className={cn('h-2 w-2 rounded-full', STATUS_DOT[status])} aria-hidden="true" />
          <Users className="h-4 w-4" aria-hidden="true" />
          {total}
          {isOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <MessageCircle className="h-4 w-4" aria-hidden="true" />}
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-[11px] leading-5 text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
        {isOpen && (
          <ChatPanel
            multiplayer={multiplayer}
            className="w-[min(20rem,calc(100vw-1.5rem))]"
            listClassName="max-h-[24vh]"
          />
        )}
      </div>
    );
  }

  return (
    <div className="absolute bottom-20 left-3 z-20 w-80 max-w-[calc(100vw-1.5rem)]" onPointerDown={stop} onWheel={stop}>
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        className={cn(
          'flex w-full items-center gap-2 bg-black/55 px-3 py-1.5 text-left text-xs text-white',
          isOpen ? 'rounded-t-lg' : 'rounded-lg',
        )}
        aria-expanded={isOpen}
      >
        <span className={cn('h-2 w-2 rounded-full', STATUS_DOT[status])} aria-hidden="true" />
        <span className="font-medium">{STATUS_LABEL[status]}</span>
        <span className="text-white/80">· {total} người trong nhà thờ</span>
        {unread > 0 && <span className="rounded-full bg-red-600 px-1.5 text-[11px]">{unread}</span>}
        <span className="ml-auto">
          {isOpen ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronUp className="h-4 w-4" aria-hidden="true" />}
        </span>
      </button>
      {isOpen && <ChatPanel multiplayer={multiplayer} className="rounded-t-none" listClassName="max-h-48" enterToFocus />}
    </div>
  );
}

function ChatPanel({
  multiplayer,
  className,
  listClassName,
  enterToFocus = false,
}: {
  multiplayer: MultiplayerApi;
  className?: string;
  listClassName?: string;
  enterToFocus?: boolean;
}) {
  const { messages, players, history, isMember, status, selfName, sendChat } = multiplayer;
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep scrolled to the newest message.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 2500);
    return () => clearTimeout(t);
  }, [error]);

  // Desktop: Enter focuses the chat input (when not already typing somewhere).
  useEffect(() => {
    if (!enterToFocus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(t.tagName))) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enterToFocus]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = sendChat(text);
    if (res.ok) {
      setText('');
      setError(null);
    } else if (res.reason === 'rate') {
      setError('Gửi chậm lại một chút nhé.');
    } else if (res.reason === 'login') {
      setError('Đăng nhập để trò chuyện cùng mọi người.');
    } else if (res.reason === 'offline') {
      setError('Chưa kết nối được, thử lại sau.');
    }
  };

  const note =
    history === 'guest'
      ? null
      : history === 'unavailable'
        ? 'Chưa tải được lịch sử trò chuyện. Tin nhắn mới vẫn gửi được.'
        : null;

  return (
    <div className={cn('rounded-lg bg-black/55 text-white shadow-lg backdrop-blur-sm select-text touch-auto', className)}>
      {players.length > 0 && (
        <p className="truncate border-b border-white/10 px-3 py-1 text-[11px] text-white/75" title={players.map((p) => p.name).join(', ')}>
          Đang ở đây: {players.map((p) => p.name).join(', ')}
        </p>
      )}
      <div ref={listRef} className={cn('space-y-1 overflow-y-auto overscroll-contain px-3 py-2 text-sm', listClassName)} aria-live="polite">
        {history === 'loading' && <p className="text-xs text-white/60">Đang tải lịch sử…</p>}
        {messages.length === 0 && history !== 'loading' && (
          <p className="text-xs text-white/60">Chưa có tin nhắn. Gửi lời chào mọi người nhé!</p>
        )}
        {messages.map((m) => (
          <ChatLine key={m.id} message={m} flagUnsaved={isMember} />
        ))}
      </div>
      {note && <p className="px-3 pb-1 text-[11px] leading-snug text-amber-200/90">{note}</p>}
      {status === 'offline' && (
        <p className="px-3 pb-1 text-[11px] leading-snug text-amber-200/90">
          Không kết nối được máy chủ trò chuyện — người khác sẽ không thấy bạn.
        </p>
      )}
      {isMember ? (
        <form onSubmit={submit} className="flex items-center gap-1.5 border-t border-white/10 p-2">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, GAME_CHAT_BODY_MAX))}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.blur();
            }}
            maxLength={GAME_CHAT_BODY_MAX}
            placeholder={enterToFocus ? `Nhắn với tư cách ${selfName} (Enter)` : `Nhắn với tư cách ${selfName}`}
            aria-label="Nội dung tin nhắn"
            autoComplete="off"
            enterKeyHint="send"
            className="min-w-0 flex-1 rounded-md bg-white/90 px-2 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="rounded-md bg-amber-500 p-1.5 text-white disabled:opacity-50"
            aria-label="Gửi"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <p className="border-t border-white/10 px-3 py-2 text-xs text-white/80">
          Bạn đang xem với tư cách khách.{' '}
          <Link href={GAME_LOGIN_HREF} className="font-semibold text-amber-300 underline">
            Đăng nhập
          </Link>{' '}
          để trò chuyện và xem lịch sử.
        </p>
      )}
      {error && <p className="px-3 pb-2 text-[11px] text-red-200">{error}</p>}
    </div>
  );
}

function ChatLine({ message: m, flagUnsaved }: { message: ChatMessage; flagUnsaved: boolean }) {
  return (
    <p className="break-words leading-snug">
      <span className="mr-1 text-[10px] text-white/50">{timeFmt.format(m.ts)}</span>
      <span className={cn('font-semibold', m.self ? 'text-amber-300' : 'text-sky-200')}>{m.name}:</span>{' '}
      <span>{m.body}</span>
      {flagUnsaved && m.self && !m.saved && <span className="ml-1 text-[10px] text-white/45">(không lưu)</span>}
    </p>
  );
}
