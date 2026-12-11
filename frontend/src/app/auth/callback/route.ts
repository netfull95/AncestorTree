import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/auth-redirect';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const next = safeNextPath(request.nextUrl.searchParams.get('next'));
  const response = NextResponse.redirect(new URL(next, request.url));
  const failure = () => NextResponse.redirect(new URL('/login?error=oauth', request.url));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!code || !url || !anon || request.nextUrl.searchParams.has('error')) return failure();
  try {
    const client = createServerClient(url, anon, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: cookies => cookies.forEach(({name,value,options}) => response.cookies.set(name,value,options)),
      },
    });
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) return failure();
    const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) return failure();
    if (assurance?.nextLevel === 'aal2' && assurance.currentLevel !== 'aal2') {
      response.headers.set('Location', new URL(`/login?mfa=1&next=${encodeURIComponent(next)}`, request.url).toString());
    }
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch { return failure(); }
}
