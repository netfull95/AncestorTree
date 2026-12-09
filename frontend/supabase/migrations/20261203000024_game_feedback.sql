/**
 * @project AncestorTree
 * @file supabase/migrations/20261203000024_game_feedback.sql
 * @description Mini-game: feedback sent to the caretaker (cụ từ) NPC — "Góp ý với cụ từ".
 * @version 1.0.0
 * @updated 2026-12-03
 *
 * - Inserts happen ONLY through POST /api/game/feedback (service role, bypasses RLS):
 *   the API validates, trims, length-limits and rate-limits. No INSERT policy is created,
 *   so anon / authenticated clients cannot write directly via PostgREST.
 * - No public SELECT: `contact` may hold PII (phone / email). Only active admins/editors
 *   can read and mark rows as read.
 * - Idempotent: IF NOT EXISTS, DROP POLICY IF EXISTS.
 */

CREATE TABLE IF NOT EXISTS public.game_feedback (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    display_name  VARCHAR(60) NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 60),
    message       TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 1000),
    contact       VARCHAR(120) NULL CHECK (contact IS NULL OR char_length(contact) <= 120),
    status        VARCHAR(10) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.game_feedback IS 'Mini-game: góp ý gửi cụ từ (insert via /api/game/feedback only)';
COMMENT ON COLUMN public.game_feedback.contact IS 'Optional contact (PII) — admin/editor only, never returned by the API';

CREATE INDEX IF NOT EXISTS idx_game_feedback_status_created
    ON public.game_feedback (status, created_at DESC);

ALTER TABLE public.game_feedback ENABLE ROW LEVEL SECURITY;

-- Admin / editor (not suspended) can read feedback
DROP POLICY IF EXISTS "Admins and editors can read game feedback" ON public.game_feedback;
CREATE POLICY "Admins and editors can read game feedback"
ON public.game_feedback FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.role IN ('admin', 'editor')
        AND COALESCE(profiles.is_suspended, false) = false
    )
);

-- Admin / editor can mark feedback as read (status only is enforced by the trigger below)
DROP POLICY IF EXISTS "Admins and editors can update game feedback" ON public.game_feedback;
CREATE POLICY "Admins and editors can update game feedback"
ON public.game_feedback FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.role IN ('admin', 'editor')
        AND COALESCE(profiles.is_suspended, false) = false
    )
)
WITH CHECK (status IN ('new', 'read'));

-- Only `status` may change through UPDATE (feedback content is immutable).
CREATE OR REPLACE FUNCTION public.protect_game_feedback_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.display_name IS DISTINCT FROM OLD.display_name
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.contact IS DISTINCT FROM OLD.contact
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'game_feedback: only status can be updated';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_game_feedback_columns ON public.game_feedback;
CREATE TRIGGER trg_protect_game_feedback_columns
    BEFORE UPDATE ON public.game_feedback
    FOR EACH ROW EXECUTE FUNCTION public.protect_game_feedback_columns();

-- No INSERT / DELETE policies: clients cannot insert or delete; the service role bypasses RLS.
REVOKE INSERT, DELETE ON public.game_feedback FROM anon, authenticated;
