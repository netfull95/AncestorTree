import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import type { NextRequest } from 'next/server';

/** Request-scoped user client: RLS evaluates the caller's JWT, never service role. */
export function requestSupabase(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error('Authentication is not configured');
  const authorization = request.headers.get('authorization');
  if (authorization) {
    if (!/^Bearer \S+$/i.test(authorization)) throw new Error('Invalid authorization');
    return createClient(url, anon, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return createServerClient(url, anon, {
    cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
  });
}

/** Fail closed when the MFA/suspension database guard is unavailable. */
export async function secureRequestUser(request: NextRequest) {
  try {
    const client = requestSupabase(request);
    const { data: { user }, error } = await client.auth.getUser(request.headers.get('authorization')?.slice(7));
    if (error || !user) return null;
    const guard = await client.rpc('has_secure_session');
    if (guard.error || guard.data !== true) return null;
    return { user, client };
  } catch { return null; }
}

/** Handler-level guard for privileged web operations, independent of the proxy. */
export async function secureRequestAdmin(request: NextRequest) {
  const session = await secureRequestUser(request);
  if (!session) return null;
  const role = await session.client.rpc('is_active_admin');
  return !role.error && role.data === true ? session : null;
}
