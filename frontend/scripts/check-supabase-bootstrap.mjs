/** Integration checks against a disposable PostgreSQL container, never cloud. */
import { execFileSync, execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';

const container = 'ancestortree-bootstrap-test';
const details = JSON.parse(execFileSync('docker', ['inspect', container], { encoding: 'utf8' }))[0];
assert.equal(details.Config.Labels['ancestortree.test'], 'bootstrap');
assert.equal(Object.keys(details.HostConfig.PortBindings ?? {}).length, 0, 'Test DB must not publish ports');
assert.ok(details.Mounts.every(mount => mount.Type !== 'bind'), 'Test DB must not mount host data');
const args = database => ['exec', '-i', container, 'psql', '-X', '-q', '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1', '-At'];
const sql = (input, database = 'postgres') => execFileSync('docker', args(database), { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const bundle = readFileSync(new URL('../supabase/bootstrap/ancestortree-fresh.sql', import.meta.url), 'utf8');
const support = readFileSync(new URL('../supabase/migrations/20261210000026_cloud_bootstrap_support.sql', import.meta.url), 'utf8');
const clanSettings = readFileSync(new URL('../supabase/migrations/20261210000027_phan_diep_son_settings.sql', import.meta.url), 'utf8');
const count = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter(name => /^\d{14}_.+\.sql$/.test(name)).length;
const fixture = `
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims',true),''),'{}')::jsonb;
$$;
CREATE TABLE auth.mfa_factors(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES auth.users(id),status text);
CREATE TABLE auth.sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES auth.users(id));
CREATE TABLE auth.refresh_tokens(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id text);
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean,
  file_size_limit bigint, allowed_mime_types text[]);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-4000-8000-000000000001', 'before@example.invalid');
`;

try {
  sql('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  sql(fixture);
  sql(bundle);
  assert.equal(Number(sql('SELECT count(*) FROM supabase_migrations.schema_migrations;')), count);
  assert.equal(sql('SELECT count(*) FROM public.people;'), '0', 'No family seed');
  assert.equal(sql('SELECT count(*) FROM auth.users;'), '1', 'No demo accounts');
  assert.equal(sql("SELECT role || ':' || is_verified FROM public.profiles;"), 'viewer:false', 'Existing Auth account gets an unverified profile');
  assert.equal(sql("SELECT public || ':' || file_size_limit FROM storage.buckets WHERE id='media';"), 'true:10485760');
  assert.equal(sql("SELECT count(*) FROM pg_tables WHERE schemaname='public' AND NOT rowsecurity;"), '0');
  assert.equal(sql("SET ROLE anon; SELECT count(*) FROM public.clan_settings;"), '1');
  assert.equal(sql('SELECT clan_full_name FROM public.clan_settings;'), 'Họ Phan làng Điệp Sơn, phường Duy Tiên, tỉnh Ninh Bình');
  assert.equal(sql('SELECT clan_origin IS NULL AND clan_patriarch IS NULL FROM public.clan_settings;'), 't');
  sql("UPDATE public.clan_settings SET clan_origin='Family-provided origin',clan_patriarch='Family-provided ancestor';");
  sql(clanSettings);
  assert.equal(sql("SELECT clan_origin || ':' || clan_patriarch FROM public.clan_settings;"), 'Family-provided origin:Family-provided ancestor', 'Identity update preserves user-maintained historical details');
  assert.equal(sql("SET ROLE authenticated; SET request.jwt.claim.sub='00000000-0000-4000-8000-000000000001'; SELECT count(*) FROM public.profiles;"), '1');

  sql("INSERT INTO auth.users (id,email) VALUES ('00000000-0000-4000-8000-000000000002','after@example.invalid');");
  assert.equal(sql("SELECT role || ':' || is_verified FROM public.profiles WHERE user_id='00000000-0000-4000-8000-000000000002';"), 'viewer:false', 'Signup trigger works');
  assert.equal(sql("SELECT has_table_privilege('anon','public.game_outdoor_rooms','SELECT');"), 'f');
  assert.equal(sql("SELECT has_function_privilege('authenticated','public.game_outdoor_commit(bigint,jsonb)','EXECUTE');"), 'f');
  assert.equal(sql("SELECT has_table_privilege('authenticated','public.game_chat_messages','INSERT');"), 'f');
  assert.equal(sql("SELECT has_column_privilege('authenticated','public.game_chat_messages','body','INSERT');"), 't');
  assert.equal(sql("SELECT has_column_privilege('authenticated','public.game_chat_messages','hidden','INSERT');"), 'f');
  assert.equal(sql("SELECT has_table_privilege('service_role','public.game_feedback','INSERT');"), 't');

  const before = JSON.parse(sql('SET ROLE service_role; SELECT public.game_outdoor_read();'));
  assert.ok(before.now > 0);
  const run = promisify(execFile);
  const competing = await Promise.all(Array.from({ length: 8 }, (_, i) => run('docker', [...args('postgres'), '-c',
    `SET ROLE service_role; SELECT public.game_outdoor_commit(${Number(before.version)}, '{"schema":1,"testWriter":${i}}');`], { encoding: 'utf8' })));
  assert.equal(competing.filter(result => result.stdout.trim() === 't').length, 1, 'One concurrent writer succeeds');

  // Synthetic authorization regression checks against the patched schema only.
  const editor = "SET ROLE authenticated; SET request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';";
  const viewer = "SET ROLE authenticated; SET request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';";
  sql(`INSERT INTO public.people(id,handle,display_name,gender) VALUES
    ('10000000-0000-4000-8000-000000000001','fixture-root','Fixture root',1),
    ('10000000-0000-4000-8000-000000000002','fixture-other','Fixture other',1);
    INSERT INTO public.families(id,handle,father_id) VALUES
    ('20000000-0000-4000-8000-000000000001','fixture-family','10000000-0000-4000-8000-000000000001');
    UPDATE public.profiles SET role='editor',is_verified=true,edit_root_person_id='10000000-0000-4000-8000-000000000001'
    WHERE user_id='00000000-0000-4000-8000-000000000001';`);
  assert.equal(sql(editor+"SELECT public.can_edit_person('10000000-0000-4000-8000-000000000001');"),'t');
  assert.equal(sql(editor+"SELECT public.can_edit_person('10000000-0000-4000-8000-000000000002');"),'f');
  assert.equal(sql(editor+"WITH changed AS (UPDATE public.people SET notes='authorized' WHERE handle='fixture-root' RETURNING id) SELECT count(*) FROM changed;"),'1');
  assert.equal(sql(editor+"WITH changed AS (UPDATE public.people SET notes='outside' WHERE handle='fixture-other' RETURNING id) SELECT count(*) FROM changed;"),'0');
  assert.equal(sql(editor+`SELECT (public.create_person_in_family('{"handle":"fixture-child","display_name":"Fixture child","gender":1}', '20000000-0000-4000-8000-000000000001')).handle;`),'fixture-child');
  assert.equal(sql("SELECT count(*) FROM public.children c JOIN public.people p ON c.person_id=p.id WHERE p.handle='fixture-child';"),'1');
  assert.equal(sql("SELECT has_table_privilege('anon','public.member_registrations','INSERT') OR has_table_privilege('authenticated','public.member_registrations','INSERT');"),'f');
  assert.equal(sql("SELECT public FROM storage.buckets WHERE id='documents';"),'f');
  sql(`INSERT INTO public.clan_documents(title,file_url,privacy_level) VALUES ('Visible fixture','storage://documents/fixture/public.pdf',0),('Private fixture','storage://documents/fixture/private.pdf',2);
    INSERT INTO storage.objects(bucket_id,name) VALUES ('documents','fixture/public.pdf'),('documents','fixture/private.pdf');`);
  assert.equal(sql(viewer+"SELECT count(*) FROM storage.objects WHERE bucket_id='documents';"),'0','Unverified viewer cannot read documents');
  sql("UPDATE public.profiles SET is_verified=true WHERE user_id='00000000-0000-4000-8000-000000000002';");
  assert.equal(sql(viewer+"SELECT count(*) FROM storage.objects WHERE bucket_id='documents';"),'1','Verified viewer reads permitted files');
  assert.equal(sql(editor+"SELECT count(*) FROM storage.objects WHERE bucket_id='documents';"),'2');
  sql("INSERT INTO auth.mfa_factors(user_id,status) VALUES ('00000000-0000-4000-8000-000000000001','verified');");
  assert.equal(sql(editor+"SELECT public.has_secure_session();"),'f');
  assert.equal(sql(editor+"SELECT count(*) FROM public.people;"),'0');
  assert.equal(sql(editor+`SET request.jwt.claims='{"aal":"aal2"}'; SELECT public.has_secure_session();`),'t');
  sql(`INSERT INTO auth.sessions(user_id) VALUES ('00000000-0000-4000-8000-000000000001');
    INSERT INTO auth.refresh_tokens(user_id) VALUES ('00000000-0000-4000-8000-000000000001');
    UPDATE public.profiles SET is_suspended=true WHERE user_id='00000000-0000-4000-8000-000000000001';`);
  assert.equal(sql(editor+`SET request.jwt.claims='{"aal":"aal2"}'; SELECT public.has_secure_session();`),'f');
  assert.equal(sql('SELECT (SELECT count(*) FROM auth.sessions)+(SELECT count(*) FROM auth.refresh_tokens);'),'0');
  sql("UPDATE public.profiles SET is_suspended=false WHERE user_id='00000000-0000-4000-8000-000000000001'; DELETE FROM auth.mfa_factors;");
  const limits = await Promise.all(Array.from({length:8},()=>run('docker',[...args('postgres'),'-c',
    "SET ROLE service_role; SELECT public.consume_api_limit('synthetic-limit',3,60)->>'allowed';"],{encoding:'utf8'})));
  assert.equal(limits.filter(result=>result.stdout.trim()==='true').length,3,'Shared limiter admits exactly three simultaneous requests');
  assert.equal(sql("SELECT has_function_privilege('authenticated','public.consume_api_limit(text,integer,integer)','EXECUTE');"),'f');
  console.log('PASS: scoped editor, atomic child, MFA, suspension/session revocation, document visibility, registration grants and concurrent shared limits.');

  // Support migration must preserve existing account privileges and bucket settings.
  sql("UPDATE public.profiles SET role='admin',is_verified=true WHERE user_id='00000000-0000-4000-8000-000000000001'; UPDATE storage.buckets SET file_size_limit=123456 WHERE id='media';");
  sql(support);
  sql(support);
  assert.equal(sql("SELECT role || ':' || is_verified FROM public.profiles WHERE user_id='00000000-0000-4000-8000-000000000001';"), 'admin:true');
  assert.equal(sql("SELECT file_size_limit FROM storage.buckets WHERE id='media';"), '123456');
  assert.equal(sql('SELECT count(*) FROM public.profiles;'), '2');
  assert.throws(() => sql(bundle), error => String(error.stderr).includes('Fresh installer refused'));
  assert.equal(sql('SELECT version FROM public.game_outdoor_rooms;'), '1', 'Refused rerun leaves data intact');

  // A late failure must roll back all app tables, history and bucket creation.
  sql('CREATE DATABASE bootstrap_rollback;');
  sql(fixture, 'bootstrap_rollback');
  const broken = bundle.replace('COMMIT;\n\nSELECT', "SELECT 1/0;\nCOMMIT;\n\nSELECT");
  assert.notEqual(broken, bundle);
  assert.throws(() => sql(broken, 'bootstrap_rollback'), error => String(error.stderr).includes('division by zero'));
  assert.equal(sql("SELECT count(*) FROM pg_tables WHERE schemaname='public';", 'bootstrap_rollback'), '0');
  assert.equal(sql('SELECT count(*) FROM storage.buckets;', 'bootstrap_rollback'), '0');
  assert.equal(sql("SELECT to_regclass('supabase_migrations.schema_migrations') IS NULL;", 'bootstrap_rollback'), 't');
  assert.equal(sql('SELECT count(*) FROM auth.users;', 'bootstrap_rollback'), '1');
  console.log(`PASS: ${count} migrations on blank PostgreSQL; RLS/grants, signup/backfill, media bucket, CAS concurrency, safe rerun refusal and complete rollback.`);
  console.log('Limit: Auth/Storage schemas are minimal fixtures, not the complete Supabase services.');
} catch (error) {
  console.error(error.stderr?.toString() || error.stack);
  process.exitCode = 1;
}
