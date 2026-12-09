/**
 * @project AncestorTree
 * @file supabase/migrations/20261209000025_game_outdoor.sql
 * @description Atomic outdoor game state for short-lived Vercel API workers.
 * @version 1.0.0
 * @updated 2026-12-09
 */
BEGIN;
CREATE TABLE IF NOT EXISTS public.game_outdoor_rooms (
  id text PRIMARY KEY CHECK (id = 'village'),
  version bigint NOT NULL DEFAULT 0,
  state jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.game_outdoor_rooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_outdoor_rooms FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.game_outdoor_rooms TO service_role;
INSERT INTO public.game_outdoor_rooms (id) VALUES ('village') ON CONFLICT DO NOTHING;

-- The reducer runs on the server; compare-and-swap prevents double joins/catches.
-- Database time is used instead of assuming Vercel workers have identical clocks.
CREATE OR REPLACE FUNCTION public.game_outdoor_read()
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('version', version, 'state', state,
    'now', floor(extract(epoch FROM clock_timestamp()) * 1000))
  FROM public.game_outdoor_rooms WHERE id = 'village';
$$;
CREATE OR REPLACE FUNCTION public.game_outdoor_commit(expected_version bigint, next_state jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE affected integer;
BEGIN
  IF next_state IS NULL OR jsonb_typeof(next_state) <> 'object'
     OR next_state->>'schema' IS DISTINCT FROM '1'
     OR pg_column_size(next_state) > 262144 THEN
    RAISE EXCEPTION 'Invalid outdoor state';
  END IF;
  UPDATE public.game_outdoor_rooms SET state = next_state, version = version + 1, updated_at = clock_timestamp()
    WHERE id = 'village' AND version = expected_version;
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.game_outdoor_read() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.game_outdoor_commit(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_outdoor_read() TO service_role;
GRANT EXECUTE ON FUNCTION public.game_outdoor_commit(bigint, jsonb) TO service_role;
COMMENT ON TABLE public.game_outdoor_rooms IS 'Ephemeral outdoor sessions; no scores or leaderboard. Server-only, CAS versioned.';
COMMIT;
