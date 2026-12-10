/**
 * @project AncestorTree
 * @description Complete fresh-cloud setup without relying on dashboard-created buckets
 * or Supabase's historical default table grants. Safe to reapply.
 */

-- Earlier storage migrations only documented bucket creation and updated an
-- existing bucket. Preserve an existing bucket's settings and files.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'media', 'media', true, 10485760,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4', 'video/webm'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Accounts may have been registered before the profile trigger was installed.
-- Keep existing profiles unchanged; never bootstrap an administrator implicitly.
INSERT INTO public.profiles (user_id, email, full_name, role, is_verified)
SELECT u.id, u.email, COALESCE(u.raw_user_meta_data->>'full_name', u.email), 'viewer', false
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = u.id)
ON CONFLICT (user_id) DO NOTHING;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Table privileges allow API access; the existing RLS policies still determine
-- which rows each caller can read/write. Explicit names avoid unrelated tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.people, public.families, public.children, public.profiles,
  public.contributions, public.events, public.media, public.achievements,
  public.fund_transactions, public.scholarships, public.clan_articles,
  public.cau_duong_pools, public.cau_duong_assignments, public.clan_documents,
  public.clan_settings, public.posts, public.post_likes, public.post_comments,
  public.notifications, public.member_registrations
TO authenticated;

GRANT SELECT ON public.people, public.clan_settings TO anon;
GRANT INSERT ON public.member_registrations TO anon;
GRANT SELECT, UPDATE ON public.game_guestbook_entries, public.game_feedback TO authenticated;

-- Do not grant table-wide writes on game_chat_messages to authenticated:
-- migration 23 intentionally limits INSERT/UPDATE to specific columns.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.people, public.families, public.children, public.profiles,
  public.contributions, public.events, public.media, public.achievements,
  public.fund_transactions, public.scholarships, public.clan_articles,
  public.cau_duong_pools, public.cau_duong_assignments, public.clan_documents,
  public.clan_settings, public.posts, public.post_likes, public.post_comments,
  public.notifications, public.member_registrations,
  public.game_guestbook_entries, public.game_chat_messages, public.game_feedback
TO service_role;

-- Outdoor table/RPC privileges remain server-only as defined in migration 25.
NOTIFY pgrst, 'reload schema';
