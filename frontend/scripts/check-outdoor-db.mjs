/**
 * @project AncestorTree
 * @file scripts/check-outdoor-db.mjs
 * @description Test migration and competing CAS writes in the disposable outdoor-test container only.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { execFileSync, execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
const container = 'ancestortree-outdoor-test';
const args = ['exec', '-i', container, 'psql', '-X', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At'];
const sql = input => execFileSync('docker', args, { input, encoding: 'utf8' }).trim();
// This script never connects to the project's Supabase instance.
const roles = `DO $$ BEGIN
IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role BYPASSRLS; END IF;
END $$;`;
sql(roles);
const migration = readFileSync(new URL('../supabase/migrations/20261209000025_game_outdoor.sql', import.meta.url), 'utf8');
sql(migration);
sql(migration); // additive migration is safe to re-apply in this isolated fixture
assert.equal(sql("SELECT has_table_privilege('authenticated','public.game_outdoor_rooms','SELECT');"), 'f');
assert.equal(sql("SELECT has_function_privilege('anon','public.game_outdoor_read()','EXECUTE');"), 'f');
assert.equal(sql("SELECT has_function_privilege('authenticated','public.game_outdoor_commit(bigint,jsonb)','EXECUTE');"), 'f');
assert.equal(sql("SELECT has_function_privilege('service_role','public.game_outdoor_commit(bigint,jsonb)','EXECUTE');"), 't');
const before = JSON.parse(sql('SELECT public.game_outdoor_read();'));
assert.ok(before.now > 0);
const run = promisify(execFile);
const competing = await Promise.all(Array.from({ length: 8 }, (_, i) => run('docker', [...args, '-c',
  `SET ROLE service_role; SELECT public.game_outdoor_commit(${Number(before.version)}, '{"schema":1,"winner":${i}}'::jsonb);`], { encoding: 'utf8' })));
assert.equal(competing.filter(result => result.stdout.trim().endsWith('t')).length, 1, 'Exactly one concurrent writer wins');
const after = JSON.parse(sql('SELECT public.game_outdoor_read();'));
assert.equal(after.version, before.version + 1);
assert.equal(sql(`SELECT public.game_outdoor_commit(${Number(before.version)}, '{"schema":1}');`), 'f', 'Stale replay is rejected');
console.log('PASS: migration twice, roles/RLS, database clock, 8 competing writers (1 winner), stale replay.');
