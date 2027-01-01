export const OAUTH_NEXT_COOKIE = 'ancestor-oauth-next';
export const OAUTH_CALLBACK_PATH = '/auth/callback';

/** Return only same-origin application paths, including after OAuth/MFA. */
export function safeNextPath(input: string | null | undefined): string {
  if (!input || !input.startsWith('/') || input.startsWith('//')) return '/';
  try {
    const decoded = decodeURIComponent(input);
    if (decoded.startsWith('//') || /[\\\u0000-\u0020]/.test(decoded)) return '/';
    const url = new URL(input, 'https://app.invalid');
    if (url.origin !== 'https://app.invalid' || url.pathname.startsWith('/auth/') || url.pathname === '/login') return '/';
    return url.pathname + url.search + url.hash;
  } catch { return '/'; }
}
