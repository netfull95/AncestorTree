/**
 * @project AncestorTree
 * @file supabase/migrations/20261202000021_verified_member_rls.sql
 * @description G-01: Enforce "verified member" at the RLS layer, not only in middleware.
 * @version 1.0.0
 * @updated 2026-12-02
 *
 * ─── Problem ────────────────────────────────────────────────────────────────
 * Self-registered accounts get profiles.is_verified = false until an admin
 * approves them. proxy.ts redirects unverified users to /pending-verification,
 * but that is UI-only: many SELECT policies only checked `auth.uid() IS NOT NULL`,
 * "a profile exists", or even `USING (true)`. Any signed-up (soon: any Google
 * login) account could call the Supabase REST API directly with its JWT and read
 * member data, including PII contact fields (phone/email/zalo/facebook/address)
 * on `people`.
 *
 * Worse, "Users can update own profile" (database_setup) has no WITH CHECK and
 * no column restriction, so an unverified user could PATCH their own profile to
 * is_verified = true / role = 'admin' and bypass everything. A guard trigger
 * below closes that hole — without it, any is_verified-based policy is moot.
 *
 * ─── Fix ────────────────────────────────────────────────────────────────────
 * 1. Helper public.is_verified_member(): STABLE SECURITY DEFINER, search_path
 *    pinned. True when the caller's profile is NOT suspended AND
 *    (is_verified = true OR role IN ('admin','editor')). Mirrors proxy.ts
 *    (admin/editor bypass verification; suspended users are blocked).
 *    SECURITY DEFINER (owner bypasses RLS) → no recursion when used inside
 *    policies on `profiles` itself. Policies call it as
 *    `(SELECT public.is_verified_member())` so it is evaluated once per query
 *    (initPlan) instead of once per row.
 *
 * 2. Policies changed (old → new):
 *    profiles
 *      SELECT "Authenticated users can read profiles" (auth.uid() IS NOT NULL)
 *        → "Own profile or verified members can read profiles"
 *          (user_id = auth.uid() OR is_verified_member())
 *      INSERT "Service role can insert profiles" (WITH CHECK true, any role incl. anon)
 *        → "Users can insert own unprivileged profile" (own user_id, viewer,
 *          unverified, not suspended, no links). handle_new_user() is
 *          SECURITY DEFINER and unaffected.
 *      UPDATE (all policies) — new BEFORE UPDATE trigger
 *          trg_protect_profile_privileged_columns: only an active admin may change
 *          role / can_verify_members / is_suspended / suspension_reason /
 *          linked_person / edit_root_person_id / email / user_id / id;
 *          is_verified may be changed by an active admin, or by an active
 *          admin/editor with can_verify_members on someone else's row
 *          (subtree scope still enforced by "Sub-admins verify members in subtree").
 *    people
 *      SELECT "Authenticated users can read non-private people"
 *        → "Verified members can read non-private people"
 *      UPDATE "Linked person can update own info" — adds is_verified_member()
 *      (kept: "Public read for public non-contact people", "Admins can read all people")
 *    families  SELECT "Authenticated can read families" → "Verified members can read families"
 *    children  SELECT "Authenticated can read children" → "Verified members can read children"
 *    events    SELECT "Authenticated can read events"   → "Verified members can read events"
 *    media     SELECT "Authenticated can read media"    → "Verified members can read media"
 *    achievements          SELECT "Anyone can view achievements" (USING true, incl. anon)
 *                            → "Verified members can view achievements"
 *    fund_transactions     SELECT "Anyone can view fund transactions" (incl. anon)
 *                            → "Verified members can view fund transactions"
 *    scholarships          SELECT "Anyone can view scholarships" (incl. anon)
 *                            → "Verified members can view scholarships"
 *    clan_articles         SELECT "Anyone can view clan articles" (incl. anon)
 *                            → "Verified members can view clan articles"
 *    cau_duong_pools       SELECT "Anyone can view cau duong pools" (incl. anon)
 *                            → "Verified members can view cau duong pools"
 *    cau_duong_assignments SELECT "Anyone can view cau duong assignments" (incl. anon)
 *                            → "Verified members can view cau duong assignments"
 *    clan_documents        SELECT "Auth view public documents" (auth + privacy_level = 0)
 *                            → "Verified members view public documents"
 *    posts          SELECT "Authenticated users can view published posts"
 *                     → "Verified members can view published posts"
 *                   INSERT "Verified users can create posts" (is_verified only, ignores suspension)
 *                     → recreated with is_verified_member()
 *    post_likes     SELECT "Authenticated users can view likes" (USING true)
 *                     → "Verified members can view likes"
 *                   INSERT "Verified users can like posts" → recreated with is_verified_member()
 *    post_comments  SELECT "Authenticated users can view comments" (USING true)
 *                     → "Verified members can view comments"
 *                   INSERT "Verified users can comment" → recreated with is_verified_member()
 *    contributions  INSERT "Members can create contributions" (any profile, any author_id)
 *                     → "Verified members can create own contributions"
 *                       (verified, author_id = own profile, status = 'pending')
 *    storage.objects SELECT "Anyone can view media" (bucket_id = 'media', incl. anon → bucket listing)
 *                     → "Verified members can read media objects"
 *                       NOTE: bucket `media` is public, so /object/public/... URLs
 *                       (getPublicUrl, <img src>) keep working regardless of RLS;
 *                       this only stops anon/unverified from listing/enumerating paths.
 *
 * 3. Hardening: is_person_in_subtree() (SECURITY DEFINER) gets SET search_path = public.
 *
 * Unchanged on purpose: clan_settings (anon read needed by /login, /welcome,
 * /council, /ancestral-hall, /register-member), member_registrations (anon
 * INSERT, admin/editor read), notifications (own rows), and all admin/editor
 * write policies.
 *
 * Idempotent: CREATE OR REPLACE FUNCTION, DROP POLICY/TRIGGER IF EXISTS.
 */

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Helper: is_verified_member()
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.is_verified_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.is_suspended = false
      AND (p.is_verified = true OR p.role IN ('admin', 'editor'))
  );
$$;

COMMENT ON FUNCTION public.is_verified_member() IS
  'G-01: true if caller is an active (not suspended) verified member, or admin/editor. SECURITY DEFINER to avoid RLS recursion on profiles.';

REVOKE ALL ON FUNCTION public.is_verified_member() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_verified_member() TO anon, authenticated, service_role;

-- Hardening: pin search_path on the existing SECURITY DEFINER helper.
ALTER FUNCTION public.is_person_in_subtree(UUID, UUID) SET search_path = public;

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. profiles
-- ═══════════════════════════════════════════════════════════════════════════

-- SELECT: own row always (middleware / auth-provider / pending-verification need it),
-- everything else only for verified members.
DROP POLICY IF EXISTS "Authenticated users can read profiles" ON profiles;
DROP POLICY IF EXISTS "Own profile or verified members can read profiles" ON profiles;
CREATE POLICY "Own profile or verified members can read profiles"
  ON profiles FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (SELECT public.is_verified_member())
  );

-- INSERT: previously WITH CHECK (true) for every role (incl. anon).
-- Real inserts come from handle_new_user() (SECURITY DEFINER, bypasses RLS)
-- or service_role (bypasses RLS). Clients may only create their own,
-- unprivileged row.
DROP POLICY IF EXISTS "Service role can insert profiles" ON profiles;
DROP POLICY IF EXISTS "Users can insert own unprivileged profile" ON profiles;
CREATE POLICY "Users can insert own unprivileged profile"
  ON profiles FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'viewer'
    AND is_verified = false
    AND can_verify_members = false
    AND is_suspended = false
    AND linked_person IS NULL
    AND edit_root_person_id IS NULL
  );

-- UPDATE: column-level guard. RLS cannot restrict columns, and
-- "Users can update own profile" has no WITH CHECK → self-escalation.
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller public.profiles%ROWTYPE;
  v_found  BOOLEAN;
BEGIN
  -- No end-user JWT (service_role, SQL editor, migrations, internal jobs) → trusted.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_caller FROM public.profiles WHERE user_id = auth.uid();
  v_found := FOUND;

  -- Active admins may change anything (RLS still decides which rows).
  IF v_found AND v_caller.role = 'admin' AND v_caller.is_suspended = false THEN
    RETURN NEW;
  END IF;

  IF NEW.id                  IS DISTINCT FROM OLD.id
  OR NEW.user_id             IS DISTINCT FROM OLD.user_id
  OR NEW.email               IS DISTINCT FROM OLD.email
  OR NEW.role                IS DISTINCT FROM OLD.role
  OR NEW.can_verify_members  IS DISTINCT FROM OLD.can_verify_members
  OR NEW.is_suspended        IS DISTINCT FROM OLD.is_suspended
  OR NEW.suspension_reason   IS DISTINCT FROM OLD.suspension_reason
  OR NEW.linked_person       IS DISTINCT FROM OLD.linked_person
  OR NEW.edit_root_person_id IS DISTINCT FROM OLD.edit_root_person_id
  THEN
    RAISE EXCEPTION 'Not allowed to change privileged profile fields'
      USING ERRCODE = '42501';
  END IF;

  -- is_verified: only sub-admins (admin/editor + can_verify_members, active),
  -- never on their own row. Subtree scope is enforced by the RLS policy
  -- "Sub-admins verify members in subtree".
  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
    IF NOT (
      v_found
      AND v_caller.role IN ('admin', 'editor')
      AND v_caller.can_verify_members = true
      AND v_caller.is_suspended = false
      AND v_caller.id <> OLD.id
    ) THEN
      RAISE EXCEPTION 'Not allowed to change verification status'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profile_privileged_columns() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_columns ON profiles;
CREATE TRIGGER trg_protect_profile_privileged_columns
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. people (PII: phone/email/zalo/facebook/address)
-- ═══════════════════════════════════════════════════════════════════════════
-- Kept: "Public read for public non-contact people" (privacy_level = 0, no contact data)
-- Kept: "Admins can read all people"

DROP POLICY IF EXISTS "Authenticated users can read non-private people" ON people;
DROP POLICY IF EXISTS "Verified members can read non-private people" ON people;
CREATE POLICY "Verified members can read non-private people"
  ON people FOR SELECT TO authenticated
  USING (
    privacy_level < 2
    AND (SELECT public.is_verified_member())
  );

DROP POLICY IF EXISTS "Linked person can update own info" ON people;
CREATE POLICY "Linked person can update own info" ON people
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.is_verified_member())
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.linked_person = people.id
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. families / children / events / media (tree structure + memorials)
-- ═══════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Authenticated can read families" ON families;
DROP POLICY IF EXISTS "Verified members can read families" ON families;
CREATE POLICY "Verified members can read families"
  ON families FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Authenticated can read children" ON children;
DROP POLICY IF EXISTS "Verified members can read children" ON children;
CREATE POLICY "Verified members can read children"
  ON children FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Authenticated can read events" ON events;
DROP POLICY IF EXISTS "Verified members can read events" ON events;
CREATE POLICY "Verified members can read events"
  ON events FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Authenticated can read media" ON media;
DROP POLICY IF EXISTS "Verified members can read media" ON media;
CREATE POLICY "Verified members can read media"
  ON media FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

-- ═══════════════════════════════════════════════════════════════════════════
-- 5. Sprint 6 culture tables (were USING (true) — readable even by anon)
-- ═══════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Anyone can view achievements" ON achievements;
DROP POLICY IF EXISTS "Verified members can view achievements" ON achievements;
CREATE POLICY "Verified members can view achievements"
  ON achievements FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Anyone can view fund transactions" ON fund_transactions;
DROP POLICY IF EXISTS "Verified members can view fund transactions" ON fund_transactions;
CREATE POLICY "Verified members can view fund transactions"
  ON fund_transactions FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Anyone can view scholarships" ON scholarships;
DROP POLICY IF EXISTS "Verified members can view scholarships" ON scholarships;
CREATE POLICY "Verified members can view scholarships"
  ON scholarships FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Anyone can view clan articles" ON clan_articles;
DROP POLICY IF EXISTS "Verified members can view clan articles" ON clan_articles;
CREATE POLICY "Verified members can view clan articles"
  ON clan_articles FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

-- ═══════════════════════════════════════════════════════════════════════════
-- 6. Cầu đương (were USING (true) — readable even by anon)
-- ═══════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Anyone can view cau duong pools" ON cau_duong_pools;
DROP POLICY IF EXISTS "Verified members can view cau duong pools" ON cau_duong_pools;
CREATE POLICY "Verified members can view cau duong pools"
  ON cau_duong_pools FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Anyone can view cau duong assignments" ON cau_duong_assignments;
DROP POLICY IF EXISTS "Verified members can view cau duong assignments" ON cau_duong_assignments;
CREATE POLICY "Verified members can view cau duong assignments"
  ON cau_duong_assignments FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

-- ═══════════════════════════════════════════════════════════════════════════
-- 7. clan_documents
-- ═══════════════════════════════════════════════════════════════════════════
-- privacy_level 0 was never anon-visible (ISS-06), i.e. "public" = all members.
-- Kept: "Members can view members-only documents" (privacy 1, admin/editor)
-- Kept: "Admins and editors view all documents"

DROP POLICY IF EXISTS "Auth view public documents" ON clan_documents;
DROP POLICY IF EXISTS "Verified members view public documents" ON clan_documents;
CREATE POLICY "Verified members view public documents"
  ON clan_documents FOR SELECT TO authenticated
  USING (
    privacy_level = 0
    AND (SELECT public.is_verified_member())
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 8. Feed: posts / post_likes / post_comments
-- ═══════════════════════════════════════════════════════════════════════════
-- Kept: "Admin/editor can view all posts" and all UPDATE/DELETE policies.

DROP POLICY IF EXISTS "Authenticated users can view published posts" ON posts;
DROP POLICY IF EXISTS "Verified members can view published posts" ON posts;
CREATE POLICY "Verified members can view published posts"
  ON posts FOR SELECT TO authenticated
  USING (
    status = 'published'
    AND (SELECT public.is_verified_member())
  );

DROP POLICY IF EXISTS "Verified users can create posts" ON posts;
CREATE POLICY "Verified users can create posts"
  ON posts FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (SELECT public.is_verified_member())
  );

DROP POLICY IF EXISTS "Authenticated users can view likes" ON post_likes;
DROP POLICY IF EXISTS "Verified members can view likes" ON post_likes;
CREATE POLICY "Verified members can view likes"
  ON post_likes FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Verified users can like posts" ON post_likes;
CREATE POLICY "Verified users can like posts"
  ON post_likes FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (SELECT public.is_verified_member())
  );

DROP POLICY IF EXISTS "Authenticated users can view comments" ON post_comments;
DROP POLICY IF EXISTS "Verified members can view comments" ON post_comments;
CREATE POLICY "Verified members can view comments"
  ON post_comments FOR SELECT TO authenticated
  USING ((SELECT public.is_verified_member()));

DROP POLICY IF EXISTS "Verified users can comment" ON post_comments;
CREATE POLICY "Verified users can comment"
  ON post_comments FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (SELECT public.is_verified_member())
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 9. contributions (INSERT)
-- ═══════════════════════════════════════════════════════════════════════════
-- Kept: "Users can read own contributions", "Admins can update contributions"

DROP POLICY IF EXISTS "Members can create contributions" ON contributions;
DROP POLICY IF EXISTS "Verified members can create own contributions" ON contributions;
CREATE POLICY "Verified members can create own contributions"
  ON contributions FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_verified_member())
    AND author_id IN (SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid())
    AND status = 'pending'
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 10. Storage: bucket `media` object metadata (list / download via API)
-- ═══════════════════════════════════════════════════════════════════════════
-- Public URLs (/storage/v1/object/public/media/...) do not go through RLS
-- while the bucket is public, so avatars/images/feed photos keep rendering.
-- Editors' `upload(..., { upsert: true })` and `remove()` need SELECT —
-- editors/admins satisfy is_verified_member().

DROP POLICY IF EXISTS "Anyone can view media" ON storage.objects;
DROP POLICY IF EXISTS "Verified members can read media objects" ON storage.objects;
CREATE POLICY "Verified members can read media objects"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'media'
    AND (SELECT public.is_verified_member())
  );
