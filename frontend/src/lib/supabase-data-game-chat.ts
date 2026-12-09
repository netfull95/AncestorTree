/**
 * @project AncestorTree
 * @file src/lib/supabase-data-game-chat.ts
 * @description Supabase data functions for the temple mini-game shared chat history
 *              (table game_chat_messages, migration 20261203000023_game_chat.sql).
 * @version 1.0.0
 * @updated 2026-12-03
 */

import { supabase } from './supabase';
import type { CreateGameChatMessageInput, GameChatMessage } from '@/types';

/** Newest `limit` visible messages, returned oldest → newest. Throws on error (e.g. table missing). */
export async function getRecentGameChat(limit = 50): Promise<GameChatMessage[]> {
  const { data, error } = await supabase
    .from('game_chat_messages')
    .select('id, display_name, body, created_at')
    .eq('hidden', false)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(1, limit), 100));
  if (error) throw error;
  return ((data ?? []) as GameChatMessage[]).reverse();
}

/** Persist one message for the signed-in user. RLS enforces user_id = auth.uid(). */
export async function createGameChatMessage(input: CreateGameChatMessageInput): Promise<void> {
  // Explicit allowlist — never spread caller objects into insert (mass assignment).
  const row = {
    id: input.id,
    user_id: input.user_id,
    display_name: input.display_name,
    body: input.body,
  };
  const { error } = await supabase.from('game_chat_messages').insert(row);
  if (error) throw error;
}
