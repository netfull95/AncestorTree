/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/multiplayer/use-multiplayer.ts
 * @description Multiplayer sync via Supabase Realtime: one channel per temple, presence for who is
 *              online (id, name, character), broadcast for movement (~8 Hz, only when changed +
 *              keep-alive) and live chat; chat history persisted for signed-in users.
 *              Remote character configs are sanitised with normalizeCharacterConfig (v2 wardrobe).
 *              Rituals: the move payload carries `prayer` (index into PRAYER_LINES, validated —
 *              never free text) and `rseq` (ritual sequence number); a new rseq with a ritual
 *              action shows the prayer bubble above that remote player.
 * @version 1.3.1
 * @updated 2027-01-02
 */
'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { createGameChatMessage, getRecentGameChat } from '@/lib/supabase-data-game-chat';
import { useAuth } from '@/components/auth/auth-provider';
import { GAME_CHAT_BODY_MAX } from '@/types';
import {
  PLAYER_NAME_MAX,
  normalizeCharacterConfig,
  type CharacterConfig,
  type PlayerAction,
} from '../../character-config';
import type { LocalPlayerState } from '../player-state';
import { isPrayerLineId } from '../ritual/prayer-lines';
import { createPrayerBubbleState, prayerDelay, showPrayer, type PrayerBubbleState } from '../ritual/prayer-bubble';

// ─── Tunables ────────────────────────────────────────────────────────────────

export const GAME_CHANNEL = 'game:nha-tho-ho-phan';
/** Movement send interval (ms) → 8 Hz */
const SEND_INTERVAL_MS = 125;
/** Re-send the current pose at least this often even when idle (keeps remotes alive) */
const KEEPALIVE_MS = 3000;
/** Remote player without any update for this long is dropped from the scene */
export const STALE_MS = 12000;
const CHAT_RATE_MS = 1000;
const CHAT_KEEP = 100;
const HISTORY_LIMIT = 50;
const BUBBLE_MS = 6000;
const WORLD_LIMIT = 500;
const GUEST_ID_KEY = 'ancestortree.game.player-id';
/** Min interval (ms) between two prayer bubbles of the same remote player (anti-spam) */
const PRAYER_MIN_INTERVAL_MS = 2000;
const RSEQ_MAX = 1_000_000_000;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  config: CharacterConfig;
  /** true when the player is signed in (no account data is shared) */
  member: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  moving: boolean;
  speed: number;
  action: PlayerAction;
  updatedAt: number;
  /** Chat bubble shown above the head until `until` (ms epoch) */
  bubble: { text: string; until: number } | null;
  /** Prayer bubble (vái / quỳ lạy), mutable — read by <PrayerBubble> */
  prayer: PrayerBubbleState;
  /** last ritual sequence number seen (-1 = none yet) */
  ritualSeq: number;
}

/** id → latest snapshot (mutable; read in useFrame). */
export type RemotePlayersStore = Map<string, RemotePlayerSnapshot>;

export type MultiplayerStatus = 'idle' | 'connecting' | 'online' | 'offline';
export type ChatHistoryState = 'idle' | 'loading' | 'loaded' | 'unavailable' | 'guest';

export interface ChatMessage {
  id: string;
  /** player id of the sender (null for history rows) */
  senderId: string | null;
  name: string;
  body: string;
  ts: number;
  self: boolean;
  /** false when the message was not persisted (guest, or save failed) */
  saved: boolean;
}

export interface OnlinePlayer {
  id: string;
  name: string;
}

export type SendChatResult =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'rate' | 'offline' | 'login' };

export interface MultiplayerApi {
  store: RefObject<RemotePlayersStore>;
  /** Number of other players currently connected */
  onlineCount: number;
  status: MultiplayerStatus;
  selfId: string | null;
  selfName: string;
  /** Signed in → chat is saved + history available */
  isMember: boolean;
  /** Other players currently connected (presence) */
  players: OnlinePlayer[];
  messages: ChatMessage[];
  history: ChatHistoryState;
  sendChat: (text: string) => SendChatResult;
}

interface PresencePayload {
  id: string;
  name: string;
  member: boolean;
  config: CharacterConfig;
  x: number;
  z: number;
  rotY: number;
}

interface MovePayload {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  moving: boolean;
  speed: number;
  action: PlayerAction;
  /** PRAYER_LINES index of the current ritual, null otherwise */
  prayer: number | null;
  /** ritual sequence number (increments per vái / quỳ lạy) */
  rseq: number;
}

interface ChatPayload {
  id: string;
  senderId: string;
  name: string;
  body: string;
}

// ─── Sanitising (never trust the wire) ──────────────────────────────────────

const ACTIONS: readonly PlayerAction[] = ['none', 'jump', 'wave', 'greet', 'sit', 'vai', 'quy-lay', 'incense', 'swim', 'pull', 'push', 'swing', 'fish', 'catch-duck', 'release'];
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null;
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
const num = (v: unknown, fallback = 0, limit = WORLD_LIMIT): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(-limit, Math.min(limit, v)) : fallback;

/** Trim, drop control / bidi chars, collapse whitespace, cut to `max` characters. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  const s = v.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, max).join('').trim();
}

/**
 * Allowlist-validates a remote character config (gender / age / wardrobe ids, hex colours,
 * accessory set). Older clients sending only {gender, age, outfit, topColor, bottomColor} get
 * derived defaults. The name is handled separately (parsePresence).
 */
function cleanConfig(v: unknown): CharacterConfig {
  return normalizeCharacterConfig(v);
}

function parsePresence(v: unknown): PresencePayload | null {
  if (!isRec(v) || typeof v.id !== 'string' || !ID_RE.test(v.id)) return null;
  const config = cleanConfig(v.config);
  const name = cleanText(v.name, PLAYER_NAME_MAX) || 'Người chơi';
  return { id: v.id, name, member: v.member === true, config: { ...config, name }, x: num(v.x), z: num(v.z), rotY: num(v.rotY, 0, 100) };
}

function parseMove(v: unknown): MovePayload | null {
  if (!isRec(v) || typeof v.id !== 'string' || !ID_RE.test(v.id)) return null;
  return {
    id: v.id,
    x: num(v.x),
    y: num(v.y, 0, 20),
    z: num(v.z),
    rotY: num(v.rotY, 0, 100),
    moving: v.moving === true,
    speed: Math.max(0, Math.min(3, num(v.speed, 1))),
    action: pick(v.action, ACTIONS, 'none'),
    prayer: isPrayerLineId(v.prayer) ? v.prayer : null,
    rseq: typeof v.rseq === 'number' && Number.isInteger(v.rseq) && v.rseq >= 0 && v.rseq <= RSEQ_MAX ? v.rseq : 0,
  };
}

/** Shows the remote prayer bubble when a new ritual starts (validated id, rate-limited). */
function applyRemotePrayer(snap: RemotePlayerSnapshot, m: MovePayload): void {
  const ritual = m.action === 'vai' || m.action === 'quy-lay' || m.action === 'incense';
  if (!ritual || m.prayer === null || m.rseq === snap.ritualSeq) return;
  snap.ritualSeq = m.rseq;
  const now = performance.now();
  if (snap.prayer.lineId !== null && now - snap.prayer.shownAt < PRAYER_MIN_INTERVAL_MS) return;
  showPrayer(snap.prayer, m.prayer, undefined, prayerDelay(m.action));
}

function parseChat(v: unknown): ChatPayload | null {
  if (!isRec(v) || typeof v.id !== 'string' || !ID_RE.test(v.id)) return null;
  if (typeof v.senderId !== 'string' || !ID_RE.test(v.senderId)) return null;
  const body = cleanText(v.body, GAME_CHAT_BODY_MAX);
  if (!body) return null;
  return { id: v.id, senderId: v.senderId, name: cleanText(v.name, PLAYER_NAME_MAX) || 'Người chơi', body };
}

// ─── Identity ───────────────────────────────────────────────────────────────

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Per-tab player id, persisted in sessionStorage. Used for presence/broadcast for guests AND
 * signed-in users: the auth user id is never put on the wire (it is only used by RLS when saving
 * chat), and two tabs of the same account do not collide.
 */
function getTabPlayerId(): string {
  try {
    const saved = sessionStorage.getItem(GUEST_ID_KEY);
    if (saved && ID_RE.test(saved)) return saved;
    const id = randomId();
    sessionStorage.setItem(GUEST_ID_KEY, id);
    return id;
  } catch {
    return randomId();
  }
}

function resolveName(config: CharacterConfig, fullName: string | undefined, id: string | null): string {
  return (
    cleanText(config.name, PLAYER_NAME_MAX) ||
    cleanText(fullName, PLAYER_NAME_MAX) ||
    `Khách ${(id ?? '0000').replace(/-/g, '').slice(-4).toUpperCase()}`
  );
}

function canUseRealtime(): boolean {
  const client = supabase as unknown as { channel?: unknown; removeChannel?: unknown };
  return typeof client.channel === 'function' && typeof client.removeChannel === 'function';
}

// ─── Hook ───────────────────────────────────────────────────────────────────

export function useMultiplayer(opts: {
  enabled: boolean;
  config: CharacterConfig;
  local: RefObject<LocalPlayerState>;
}): MultiplayerApi {
  const { enabled, config, local } = opts;
  const { user, profile, isLoading: authLoading } = useAuth();
  const store = useRef<RemotePlayersStore>(new Map());
  const channelRef = useRef<RealtimeChannel | null>(null);
  const subscribedRef = useRef(false);
  const presenceRef = useRef<Map<string, PresencePayload>>(new Map());
  const lastChatAt = useRef(0);
  const lastIncomingChat = useRef<Map<string, number>>(new Map());

  const [selfId, setSelfId] = useState<string | null>(null);
  const [status, setStatus] = useState<MultiplayerStatus>('idle');
  const [players, setPlayers] = useState<OnlinePlayer[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<ChatHistoryState>('idle');

  const userId = user?.id ?? null;
  const isMember = !!userId;
  const selfName = resolveName(config, profile?.full_name, selfId);

  // Latest presence payload (read by the channel callbacks without re-subscribing).
  const presenceOut = useRef<PresencePayload | null>(null);
  const identity = useRef({ userId, selfName });
  useEffect(() => {
    identity.current = { userId, selfName };
  }, [userId, selfName]);

  const addMessages = useCallback((incoming: ChatMessage[]) => {
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      if (!fresh.length) return prev;
      return [...prev, ...fresh].sort((a, b) => a.ts - b.ts).slice(-CHAT_KEEP);
    });
  }, []);

  // ── Channel lifecycle ────────────────────────────────────────────────────
  useEffect(() => {
    if (!enabled) return;
    const id = getTabPlayerId();
    const remotes = store.current;
    const presence = presenceRef.current;
    let disposed = false;
    let channel: RealtimeChannel | null = null;
    // Deferred so no state is set synchronously inside the effect body.
    const boot = setTimeout(() => {
      if (disposed) return;
      setSelfId(id);
      if (!canUseRealtime()) {
        setStatus('offline');
        return;
      }
      setStatus('connecting');
      try {
        channel = supabase.channel(GAME_CHANNEL, {
          config: { broadcast: { self: false, ack: false }, presence: { key: id } },
        });
      } catch (err) {
        console.warn('[game] realtime unavailable', err);
        setStatus('offline');
        return;
      }
      channelRef.current = channel;
      const ch = channel;

      ch.on('presence', { event: 'sync' }, () => {
        const state = ch.presenceState();
        presence.clear();
        for (const [key, metas] of Object.entries(state)) {
          if (key === id) continue;
          const p = parsePresence(metas[0]);
          if (!p || p.id !== key) continue;
          presence.set(key, p);
          const existing = remotes.get(key);
          if (existing) {
            existing.name = p.name;
            existing.config = p.config;
            existing.member = p.member;
          } else {
            remotes.set(key, {
              id: key,
              name: p.name,
              config: p.config,
              member: p.member,
              x: p.x,
              y: 0,
              z: p.z,
              rotY: p.rotY,
              moving: false,
              speed: 1,
              action: 'none',
              updatedAt: Date.now(),
              bubble: null,
              prayer: createPrayerBubbleState(),
              ritualSeq: -1,
            });
          }
        }
        for (const key of [...remotes.keys()]) if (!presence.has(key)) remotes.delete(key);
        setPlayers([...presence.values()].map((p) => ({ id: p.id, name: p.name })));
      });

      ch.on('broadcast', { event: 'move' }, ({ payload }) => {
        const m = parseMove(payload);
        if (!m || m.id === id) return;
        const p = presence.get(m.id);
        if (!p) return; // unknown sender (no presence yet) — wait for sync
        const snap = remotes.get(m.id);
        const now = Date.now();
        if (snap) {
          Object.assign(snap, { x: m.x, y: m.y, z: m.z, rotY: m.rotY, moving: m.moving, speed: m.speed, action: m.action, updatedAt: now });
          applyRemotePrayer(snap, m);
        } else {
          const fresh: RemotePlayerSnapshot = {
            id: m.id,
            x: m.x,
            y: m.y,
            z: m.z,
            rotY: m.rotY,
            moving: m.moving,
            speed: m.speed,
            action: m.action,
            name: p.name,
            config: p.config,
            member: p.member,
            updatedAt: now,
            bubble: null,
            prayer: createPrayerBubbleState(),
            ritualSeq: -1,
          };
          remotes.set(m.id, fresh);
          applyRemotePrayer(fresh, m);
        }
      });

      ch.on('broadcast', { event: 'chat' }, ({ payload }) => {
        const c = parseChat(payload);
        if (!c || c.senderId === id) return;
        const now = Date.now();
        // Light anti-flood on receive: max ~2 msgs/s per sender.
        const last = lastIncomingChat.current.get(c.senderId) ?? 0;
        if (now - last < 500) return;
        lastIncomingChat.current.set(c.senderId, now);
        const name = presence.get(c.senderId)?.name ?? c.name;
        const snap = remotes.get(c.senderId);
        if (snap) snap.bubble = { text: c.body, until: now + BUBBLE_MS };
        addMessages([{ id: c.id, senderId: c.senderId, name, body: c.body, ts: now, self: false, saved: false }]);
      });

      ch.subscribe((s) => {
        if (disposed) return;
        if (s === 'SUBSCRIBED') {
          subscribedRef.current = true;
          setStatus('online');
          if (presenceOut.current && document.visibilityState === 'visible') {
            void ch.track({ ...presenceOut.current }).catch(() => undefined);
          }
        } else {
          subscribedRef.current = false;
          setStatus(s === 'CLOSED' ? 'offline' : 'connecting');
          if (s !== 'CLOSED') setTimeout(() => !disposed && !subscribedRef.current && setStatus('offline'), 8000);
        }
      });
    }, 0);

    // Movement sender + stale sweep
    let lastSent: MovePayload | null = null;
    let lastSentAt = 0;
    let lastSweep = 0;
    const tick = setInterval(() => {
      const now = Date.now();
      if (now - lastSweep > 1000) {
        lastSweep = now;
        for (const [key, snap] of remotes) {
          if (now - snap.updatedAt > STALE_MS) remotes.delete(key);
          else if (snap.bubble && snap.bubble.until < now) snap.bubble = null;
        }
      }
      const ch = channelRef.current;
      const l = local.current;
      if (!ch || !subscribedRef.current || !l || document.visibilityState !== 'visible') return;
      const next: MovePayload = {
        id,
        x: Math.round(l.x * 100) / 100,
        y: Math.round((l.y ?? 0) * 100) / 100,
        z: Math.round(l.z * 100) / 100,
        rotY: Math.round(l.rotY * 1000) / 1000,
        moving: !!l.moving,
        speed: Math.round((l.speed ?? 1) * 100) / 100,
        action: pick(l.action, ACTIONS, 'none'),
        prayer: isPrayerLineId(l.prayer) ? l.prayer : null,
        rseq: Number.isInteger(l.ritualSeq) ? l.ritualSeq % RSEQ_MAX : 0,
      };
      const changed =
        !lastSent ||
        lastSent.x !== next.x ||
        lastSent.y !== next.y ||
        lastSent.z !== next.z ||
        lastSent.rotY !== next.rotY ||
        lastSent.moving !== next.moving ||
        lastSent.action !== next.action ||
        lastSent.rseq !== next.rseq;
      if (!changed && now - lastSentAt < KEEPALIVE_MS) return;
      lastSent = next;
      lastSentAt = now;
      if (presenceOut.current) Object.assign(presenceOut.current, { x: next.x, z: next.z, rotY: next.rotY });
      void ch.send({ type: 'broadcast', event: 'move', payload: next }).catch(() => undefined);
    }, SEND_INTERVAL_MS);

    // Tab hidden → leave presence (others drop us); visible → re-join.
    const onVisibility = () => {
      const ch = channelRef.current;
      if (!ch || !subscribedRef.current) return;
      if (document.visibilityState === 'hidden') {
        void ch.untrack().catch(() => undefined);
      } else if (presenceOut.current) {
        lastSent = null;
        void ch.track({ ...presenceOut.current }).catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      clearTimeout(boot);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      subscribedRef.current = false;
      channelRef.current = null;
      if (channel) {
        const ch = channel;
        void ch.untrack().catch(() => undefined).finally(() => void supabase.removeChannel(ch));
      }
      remotes.clear();
      presence.clear();
    };
  }, [enabled, local, addMessages]);

  // ── Presence payload: (re)track when the name / character changes ──────────
  useEffect(() => {
    if (!selfId) return;
    const l = local.current;
    const { name: _ignored, ...look } = config;
    void _ignored;
    presenceOut.current = {
      id: selfId,
      name: selfName,
      member: isMember,
      config: cleanConfig(look),
      x: l ? Math.round(l.x * 100) / 100 : 0,
      z: l ? Math.round(l.z * 100) / 100 : 0,
      rotY: l ? Math.round(l.rotY * 1000) / 1000 : 0,
    };
    const ch = channelRef.current;
    if (ch && subscribedRef.current && document.visibilityState === 'visible') {
      void ch.track({ ...presenceOut.current }).catch(() => undefined);
    }
  }, [selfId, selfName, isMember, config, local]);

  // ── Chat history (signed-in users only; anon has no SELECT policy) ─────────
  useEffect(() => {
    if (!enabled || authLoading) return;
    let cancelled = false;
    const run = setTimeout(() => {
      if (!userId) {
        setHistory('guest');
        return;
      }
      setHistory('loading');
      getRecentGameChat(HISTORY_LIMIT)
        .then((rows) => {
          if (cancelled) return;
          addMessages(
            rows.map((r) => ({
              id: r.id,
              senderId: null,
              name: cleanText(r.display_name, PLAYER_NAME_MAX) || 'Người chơi',
              body: cleanText(r.body, GAME_CHAT_BODY_MAX),
              ts: Date.parse(r.created_at) || 0,
              self: false,
              saved: true,
            })),
          );
          setHistory('loaded');
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          // Table not migrated yet / offline → live chat still works.
          console.warn('[game] chat history unavailable', err);
          setHistory('unavailable');
        });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(run);
    };
  }, [enabled, authLoading, userId, addMessages]);

  const sendChat = useCallback(
    (text: string): SendChatResult => {
      // Guests can read the chat; sending needs an account.
      if (!identity.current.userId) return { ok: false, reason: 'login' };
      const body = cleanText(text, GAME_CHAT_BODY_MAX);
      if (!body) return { ok: false, reason: 'empty' };
      const now = Date.now();
      if (now - lastChatAt.current < CHAT_RATE_MS) return { ok: false, reason: 'rate' };
      const ch = channelRef.current;
      const sender = selfId;
      if (!sender) return { ok: false, reason: 'offline' };
      lastChatAt.current = now;
      const { userId: uid, selfName: name } = identity.current;
      const msgId = randomId();
      addMessages([{ id: msgId, senderId: sender, name, body, ts: now, self: true, saved: !!uid }]);
      if (ch && subscribedRef.current) {
        void ch
          .send({ type: 'broadcast', event: 'chat', payload: { id: msgId, senderId: sender, name, body } })
          .catch(() => undefined);
      }
      if (uid) {
        createGameChatMessage({ id: msgId, user_id: uid, display_name: name, body }).catch((err: unknown) => {
          console.warn('[game] chat not saved', err);
          setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, saved: false } : m)));
        });
      }
      return { ok: true };
    },
    [selfId, addMessages],
  );

  return {
    store,
    onlineCount: players.length,
    status,
    selfId,
    selfName,
    isMember,
    players,
    messages,
    history,
    sendChat,
  };
}
