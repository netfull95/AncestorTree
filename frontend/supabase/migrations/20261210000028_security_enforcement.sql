-- Server/database enforcement for active sessions, MFA, editor scope, private
-- documents and distributed request limits. Apply before the matching frontend.

CREATE OR REPLACE FUNCTION public.has_secure_session()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND NOT is_suspended)
    AND (COALESCE(auth.jwt()->>'aal','aal1') = 'aal2' OR NOT EXISTS (
      SELECT 1 FROM auth.mfa_factors WHERE user_id=auth.uid() AND status='verified'
    ));
$$;
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session() AND EXISTS (
    SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND role='admin'
  );
$$;
CREATE OR REPLACE FUNCTION public.is_active_admin_or_editor()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session() AND EXISTS (
    SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND role IN ('admin','editor')
  );
$$;
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session();
$$;
CREATE OR REPLACE FUNCTION public.is_verified_member()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session() AND EXISTS (
    SELECT 1 FROM public.profiles WHERE user_id=auth.uid()
      AND (is_verified OR role IN ('admin','editor'))
  );
$$;
CREATE OR REPLACE FUNCTION public.is_global_editor()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session() AND EXISTS (
    SELECT 1 FROM public.profiles WHERE user_id=auth.uid()
      AND (role='admin' OR (role='editor' AND edit_root_person_id IS NULL))
  );
$$;
CREATE OR REPLACE FUNCTION public.can_edit_person(target_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session() AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid()
      AND (p.role='admin' OR (p.role='editor' AND (
        p.edit_root_person_id IS NULL OR public.is_person_in_subtree(p.edit_root_person_id,target_id)
      )))
  );
$$;
CREATE OR REPLACE FUNCTION public.can_verify_profile(target_user uuid, target_person uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_secure_session() AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND p.user_id<>target_user
      AND p.role IN ('admin','editor') AND p.can_verify_members
      AND (p.edit_root_person_id IS NULL OR public.is_person_in_subtree(p.edit_root_person_id,target_person))
  );
$$;

REVOKE ALL ON FUNCTION public.has_secure_session(), public.is_active_admin(),
  public.is_active_admin_or_editor(), public.is_active_user(), public.is_verified_member(),
  public.is_global_editor(), public.can_edit_person(uuid), public.can_verify_profile(uuid,uuid)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_secure_session(), public.is_active_admin(),
  public.is_active_admin_or_editor(), public.is_active_user(), public.is_verified_member(),
  public.is_global_editor(), public.can_edit_person(uuid), public.can_verify_profile(uuid,uuid)
TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_person_in_subtree(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_person_in_subtree(uuid,uuid) TO authenticated, service_role;

-- A restrictive policy ANDs with every legacy permissive policy; stale role-only
-- policies cannot let suspended/AAL1-with-MFA callers access protected records.
DO $secure_policies$
DECLARE tab text;
BEGIN
  FOREACH tab IN ARRAY ARRAY[
    'people','families','children','contributions','events','media','achievements',
    'fund_transactions','scholarships','clan_articles','cau_duong_pools','cau_duong_assignments',
    'clan_documents','posts','post_likes','post_comments','notifications','member_registrations',
    'game_guestbook_entries','game_chat_messages','game_feedback'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS secure_session_required ON public.%I',tab);
    EXECUTE format('CREATE POLICY secure_session_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.has_secure_session())) WITH CHECK ((SELECT public.has_secure_session()))',tab);
  END LOOP;
END;
$secure_policies$;

-- Public clan identity and the caller's own profile remain readable during MFA
-- and suspension screens. All profile/settings writes require a secure session.
DROP POLICY IF EXISTS secure_profile_read ON public.profiles;
CREATE POLICY secure_profile_read ON public.profiles AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id=auth.uid() OR (SELECT public.has_secure_session()));
DROP POLICY IF EXISTS secure_profile_insert ON public.profiles;
CREATE POLICY secure_profile_insert ON public.profiles AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_secure_session()));
DROP POLICY IF EXISTS secure_profile_update ON public.profiles;
CREATE POLICY secure_profile_update ON public.profiles AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.has_secure_session())) WITH CHECK ((SELECT public.has_secure_session()));
DROP POLICY IF EXISTS secure_settings_update ON public.clan_settings;
CREATE POLICY secure_settings_update ON public.clan_settings AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.has_secure_session())) WITH CHECK ((SELECT public.has_secure_session()));

-- Replace recursive role lookups on profiles with SECURITY DEFINER helpers.
DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
DROP POLICY IF EXISTS "Admin can suspend or unsuspend accounts" ON public.profiles;
DROP POLICY IF EXISTS "Sub-admins verify members in subtree" ON public.profiles;
DROP POLICY IF EXISTS "Secure administrators update profiles" ON public.profiles;
CREATE POLICY "Secure administrators update profiles" ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT public.is_active_admin()) OR public.can_verify_profile(user_id,linked_person))
  WITH CHECK ((SELECT public.is_active_admin()) OR public.can_verify_profile(user_id,linked_person));

DROP POLICY IF EXISTS "Admins and editors can update people" ON public.people;
DROP POLICY IF EXISTS "Branch editors can update their subtree" ON public.people;
DROP POLICY IF EXISTS "Scoped editors update people" ON public.people;
CREATE POLICY "Scoped editors update people" ON public.people FOR UPDATE TO authenticated
  USING (public.can_edit_person(id)) WITH CHECK (public.can_edit_person(id));
DROP POLICY IF EXISTS "Admins and editors can insert people" ON public.people;
CREATE POLICY "Admins and editors can insert people" ON public.people FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_global_editor()));

-- Relationship rewrites can move entire branches: only global editors/admins
-- may change existing relationships. Scoped editors add children via the atomic
-- create_person_in_family RPC below, never by inserting an unscoped orphan.
DROP POLICY IF EXISTS "Admins and editors can manage families" ON public.families;
CREATE POLICY "Admins and editors can manage families" ON public.families FOR ALL TO authenticated
  USING ((SELECT public.is_global_editor())) WITH CHECK ((SELECT public.is_global_editor()));
DROP POLICY IF EXISTS "Admins and editors can manage children" ON public.children;
CREATE POLICY "Admins and editors can manage children" ON public.children FOR ALL TO authenticated
  USING ((SELECT public.is_global_editor())) WITH CHECK ((SELECT public.is_global_editor()));

CREATE OR REPLACE FUNCTION public.create_person_in_family(person_input jsonb, parent_family uuid)
RETURNS public.people LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE family public.families; person public.people;
BEGIN
  IF NOT public.is_active_admin_or_editor() THEN RAISE EXCEPTION 'Active editor required' USING ERRCODE='42501'; END IF;
  -- Serialize structural operations using this family while permission is checked.
  SELECT * INTO family FROM public.families WHERE id=parent_family FOR UPDATE;
  IF NOT FOUND OR NOT (public.is_global_editor() OR public.can_edit_person(family.father_id) OR public.can_edit_person(family.mother_id)) THEN
    RAISE EXCEPTION 'Family outside assigned branch' USING ERRCODE='42501';
  END IF;
  IF jsonb_typeof(person_input) <> 'object' OR pg_column_size(person_input)>32768 THEN RAISE EXCEPTION 'Invalid person'; END IF;
  -- Typed allowlist; no caller-supplied primary key, timestamps or extra fields.
  INSERT INTO public.people (handle,display_name,gender,generation,birth_year,is_living,is_patrilineal,privacy_level)
  VALUES (person_input->>'handle',person_input->>'display_name',(person_input->>'gender')::smallint,
    COALESCE((person_input->>'generation')::integer,1),(person_input->>'birth_year')::integer,
    true,COALESCE((person_input->>'is_patrilineal')::boolean,true),1)
  RETURNING * INTO person;
  INSERT INTO public.children (family_id,person_id,sort_order) VALUES (parent_family,person.id,99);
  RETURN person;
END;
$$;
REVOKE ALL ON FUNCTION public.create_person_in_family(jsonb,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_person_in_family(jsonb,uuid) TO authenticated;

-- Suspend means revoke refresh sessions as well as deny existing JWTs via RLS.
CREATE OR REPLACE FUNCTION public.revoke_suspended_sessions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.is_suspended AND NOT OLD.is_suspended THEN
    DELETE FROM auth.refresh_tokens WHERE user_id::text=NEW.user_id::text;
    DELETE FROM auth.sessions WHERE user_id=NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.revoke_suspended_sessions() FROM PUBLIC;
DROP TRIGGER IF EXISTS revoke_suspended_sessions ON public.profiles;
CREATE TRIGGER revoke_suspended_sessions AFTER UPDATE OF is_suspended ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.revoke_suspended_sessions();

-- Separate document files from public images. Existing public files must also
-- be copied/verified/removed with scripts/migrate-private-documents.mjs.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('documents','documents',false,52428800,ARRAY[
  'image/jpeg','image/png','image/webp','image/gif','application/pdf','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document','video/mp4','video/webm'
]) ON CONFLICT(id) DO UPDATE SET public=false;
DO $document_locator$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.clan_documents'::regclass AND conname='private_document_locator') THEN
    -- Existing rows remain available to the administrative migration inventory;
    -- new/updated rows cannot introduce another public document reference.
    ALTER TABLE public.clan_documents ADD CONSTRAINT private_document_locator
      CHECK (file_url LIKE 'storage://documents/%') NOT VALID;
  END IF;
END;
$document_locator$;
DROP POLICY IF EXISTS secure_media_session ON storage.objects;
CREATE POLICY secure_media_session ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
  USING (bucket_id NOT IN ('media','documents') OR (SELECT public.has_secure_session()))
  WITH CHECK (bucket_id NOT IN ('media','documents') OR (SELECT public.has_secure_session()));
DROP POLICY IF EXISTS "Editors upload private documents" ON storage.objects;
CREATE POLICY "Editors upload private documents" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='documents' AND split_part(name,'/',1)=auth.uid()::text AND (SELECT public.is_active_admin_or_editor()));
DROP POLICY IF EXISTS "Editors delete private documents" ON storage.objects;
CREATE POLICY "Editors delete private documents" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id='documents' AND (SELECT public.is_active_admin_or_editor()));
DROP POLICY IF EXISTS "Read permitted document files" ON storage.objects;
CREATE POLICY "Read permitted document files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id='documents' AND (
    (SELECT public.is_active_admin_or_editor()) OR EXISTS (
      SELECT 1 FROM public.clan_documents d WHERE d.file_url='storage://documents/' || storage.objects.name
    )
  ));

-- Public registrations are accepted only by the validated/rate-limited server.
DROP POLICY IF EXISTS "Anyone can submit registration" ON public.member_registrations;
REVOKE INSERT ON public.member_registrations FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  key text PRIMARY KEY CHECK (length(key)<=160),
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS api_rate_limits_expiry ON public.api_rate_limits(expires_at);
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_rate_limits FROM anon, authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.api_rate_limits TO service_role;
CREATE OR REPLACE FUNCTION public.consume_api_limit(limit_key text, max_hits integer, window_seconds integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE limit_now timestamptz := clock_timestamp(); result public.api_rate_limits;
BEGIN
  IF max_hits<1 OR max_hits>10000 OR window_seconds<1 OR window_seconds>86400 OR length(limit_key)>160 THEN
    RAISE EXCEPTION 'Invalid limit';
  END IF;
  DELETE FROM public.api_rate_limits WHERE key IN (
    SELECT key FROM public.api_rate_limits WHERE expires_at<limit_now ORDER BY expires_at LIMIT 100
  );
  INSERT INTO public.api_rate_limits(key,hits,expires_at)
  VALUES(limit_key,1,limit_now+make_interval(secs=>window_seconds))
  ON CONFLICT(key) DO UPDATE SET
    hits=CASE WHEN api_rate_limits.expires_at<=limit_now THEN 1 ELSE LEAST(api_rate_limits.hits+1,max_hits+1) END,
    expires_at=CASE WHEN api_rate_limits.expires_at<=limit_now THEN EXCLUDED.expires_at ELSE api_rate_limits.expires_at END
  RETURNING * INTO result;
  RETURN jsonb_build_object('allowed',result.hits<=max_hits,'retry_after',GREATEST(1,ceil(extract(epoch FROM result.expires_at-limit_now))));
END;
$$;
REVOKE ALL ON FUNCTION public.consume_api_limit(text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_api_limit(text,integer,integer) TO service_role;
NOTIFY pgrst, 'reload schema';
