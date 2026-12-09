/**
 * @project AncestorTree
 * @file supabase/migrations/20261203000022_game_guestbook.sql
 * @description Mini-game souvenir room: guestbook (sổ lưu bút) entries with moderation.
 * @version 1.0.0
 * @updated 2026-12-03
 *
 * ─── Access model ───────────────────────────────────────────────────────────
 * Visitors never talk to this table directly. All public traffic goes through
 * the Next.js API route /api/game/guestbook, which uses the service role:
 *   GET  → latest approved entries (display_name, message, created_at only)
 *   POST → validated, sanitised, rate-limited INSERT with status = 'pending'
 * RLS is therefore closed to anon/authenticated clients except active
 * admins/editors, who may SELECT and UPDATE rows to moderate them
 * (approve / reject). A BEFORE UPDATE trigger keeps moderators from editing
 * the visitor's text and stamps reviewed_by / reviewed_at.
 *
 * Idempotent: IF NOT EXISTS, DROP POLICY/TRIGGER IF EXISTS, CREATE OR REPLACE.
 */

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Table
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.game_guestbook_entries (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    display_name  VARCHAR(40) NOT NULL
                  CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 40),
    message       TEXT NOT NULL
                  CHECK (char_length(btrim(message)) BETWEEN 5 AND 500),
    status        VARCHAR(10) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by   UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at   TIMESTAMPTZ NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_guestbook_status_created
    ON public.game_guestbook_entries (status, created_at DESC);

COMMENT ON TABLE public.game_guestbook_entries IS
  'Mini-game: sổ lưu bút in the souvenir room. Public read/write only via /api/game/guestbook (service role); moderated by admin/editor.';
COMMENT ON COLUMN public.game_guestbook_entries.status IS 'pending|approved|rejected — only approved rows are shown in the game';

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. Privileges + RLS
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.game_guestbook_entries ENABLE ROW LEVEL SECURITY;

-- Defense in depth on top of RLS: anon gets nothing; authenticated may only read/moderate.
REVOKE ALL ON public.game_guestbook_entries FROM anon;
REVOKE INSERT, DELETE, TRUNCATE ON public.game_guestbook_entries FROM authenticated;
GRANT SELECT, UPDATE ON public.game_guestbook_entries TO authenticated;

DROP POLICY IF EXISTS "Moderators can read guestbook entries" ON public.game_guestbook_entries;
CREATE POLICY "Moderators can read guestbook entries"
  ON public.game_guestbook_entries FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.role IN ('admin', 'editor')
        AND p.is_suspended = false
    )
  );

DROP POLICY IF EXISTS "Moderators can moderate guestbook entries" ON public.game_guestbook_entries;
CREATE POLICY "Moderators can moderate guestbook entries"
  ON public.game_guestbook_entries FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.role IN ('admin', 'editor')
        AND p.is_suspended = false
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.role IN ('admin', 'editor')
        AND p.is_suspended = false
    )
  );

-- No INSERT / DELETE policies: inserts come from the API route (service role bypasses RLS).

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. Moderation guard: moderators may only change status; review stamp is automatic
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.game_guestbook_guard_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- No end-user JWT (service_role, SQL editor, migrations) → trusted.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id           IS DISTINCT FROM OLD.id
  OR NEW.user_id      IS DISTINCT FROM OLD.user_id
  OR NEW.display_name IS DISTINCT FROM OLD.display_name
  OR NEW.message      IS DISTINCT FROM OLD.message
  OR NEW.created_at   IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Only the moderation status of a guestbook entry can be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.reviewed_by := auth.uid();
    NEW.reviewed_at := NOW();
  ELSE
    NEW.reviewed_by := OLD.reviewed_by;
    NEW.reviewed_at := OLD.reviewed_at;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_game_guestbook_guard_update ON public.game_guestbook_entries;
CREATE TRIGGER trg_game_guestbook_guard_update
  BEFORE UPDATE ON public.game_guestbook_entries
  FOR EACH ROW EXECUTE FUNCTION public.game_guestbook_guard_update();
