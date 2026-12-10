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
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean,
  file_size_limit bigint, allowed_mime_types text[]);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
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
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
}
