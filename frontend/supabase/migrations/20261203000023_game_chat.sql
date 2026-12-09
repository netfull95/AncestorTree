/**
 * @project AncestorTree
 * @file supabase/migrations/20261203000023_game_chat.sql
 * @description Temple mini-game ("Nhà thờ họ Phan") shared chat history: game_chat_messages.
 * @version 1.0.0
 * @updated 2026-12-03
 *
 * ─── Context ────────────────────────────────────────────────────────────────
 * Chat in /game is delivered live over Supabase Realtime broadcast (channel
 * `game:nha-tho-ho-phan`). This table only stores the history so players that
 * join later see the last ~50 messages. Guests (anon) can chat live but are
 * never persisted.
 *
 * ─── Access decisions ───────────────────────────────────────────────────────
 * - Chat is a social feature of the game, open to ANY signed-in account that is
 *   not suspended — it deliberately does NOT require public.is_verified_member()
 *   (migration 21): newly registered relatives waiting for approval may play
 *   the game and chat. Chat bodies are free text typed by players; they carry no
 *   member/PII data from the genealogy tables. Suspended accounts are blocked
 *   from both reading and writing.
 * - INSERT: authenticated, user_id = auth.uid(), hidden = false, not suspended.
 *   Column-level privileges restrict inserts to (id, user_id, display_name,
 *   body) so created_at cannot be forged and hidden cannot be pre-set.
 * - SELECT: non-hidden rows for active (not suspended) authenticated users;
 *   admins/editors (active) also see hidden rows for moderation. anon: none.
 *   The client never selects user_id.
 * - UPDATE: admins/editors only, and column privileges limit UPDATE to
 *   `hidden` (moderation = hide/unhide; no editing of other people's words).
 * - DELETE: no policy → nobody via the API (service role / SQL only).
 *
 * Idempotent: IF NOT EXISTS, CREATE OR REPLACE FUNCTION, DROP POLICY IF EXISTS.
 * NOT applied automatically — run with `supabase db push` when ready.
 */

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Helpers
-- ═══════════════════════════════════════════════════════════════════════════

-- True when the caller is signed in and their profile (if any) is not suspended.
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid() AND p.is_suspended = true
    );
$$;

COMMENT ON FUNCTION public.is_active_user() IS
  'Game chat: true if caller is signed in and not suspended (verification NOT required). SECURITY DEFINER to avoid RLS recursion on profiles.';

REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO anon, authenticated, service_role;

-- True when the caller is an active admin or editor.
CREATE OR REPLACE FUNCTION public.is_active_admin_or_editor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.is_suspended = false
      AND p.role IN ('admin', 'editor')
  );
$$;

COMMENT ON FUNCTION public.is_active_admin_or_editor() IS
  'Game chat moderation: true if caller is an active admin/editor. SECURITY DEFINER to avoid RLS recursion on profiles.';

REVOKE ALL ON FUNCTION public.is_active_admin_or_editor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_admin_or_editor() TO anon, authenticated, service_role;

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. Table
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.game_chat_messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    display_name    TEXT NOT NULL
                    CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 24),
    body            TEXT NOT NULL
                    CHECK (char_length(btrim(body)) BETWEEN 1 AND 300),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    hidden          BOOLEAN NOT NULL DEFAULT false
);

COMMENT ON TABLE public.game_chat_messages IS
  'Temple mini-game shared chat history (live delivery via Realtime broadcast). user_id NULL after account deletion.';

-- History query: WHERE hidden = false ORDER BY created_at DESC LIMIT 50
CREATE INDEX IF NOT EXISTS idx_game_chat_visible_created
  ON public.game_chat_messages (created_at DESC) WHERE hidden = false;
CREATE INDEX IF NOT EXISTS idx_game_chat_user_created
  ON public.game_chat_messages (user_id, created_at DESC);

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. Privileges (column-level) + RLS
-- ═══════════════════════════════════════════════════════════════════════════

REVOKE ALL ON public.game_chat_messages FROM anon, authenticated;
GRANT SELECT ON public.game_chat_messages TO authenticated;
GRANT INSERT (id, user_id, display_name, body) ON public.game_chat_messages TO authenticated;
GRANT UPDATE (hidden) ON public.game_chat_messages TO authenticated;

ALTER TABLE public.game_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active users can read visible game chat" ON public.game_chat_messages;
CREATE POLICY "Active users can read visible game chat"
ON public.game_chat_messages FOR SELECT TO authenticated
USING (
    (hidden = false AND (SELECT public.is_active_user()))
    OR (SELECT public.is_active_admin_or_editor())
);

DROP POLICY IF EXISTS "Active users can post own game chat" ON public.game_chat_messages;
CREATE POLICY "Active users can post own game chat"
ON public.game_chat_messages FOR INSERT TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND hidden = false
    AND (SELECT public.is_active_user())
);

DROP POLICY IF EXISTS "Admins and editors can moderate game chat" ON public.game_chat_messages;
CREATE POLICY "Admins and editors can moderate game chat"
ON public.game_chat_messages FOR UPDATE TO authenticated
USING ((SELECT public.is_active_admin_or_editor()))
WITH CHECK ((SELECT public.is_active_admin_or_editor()));
