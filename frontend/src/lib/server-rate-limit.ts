import { createHmac } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createServiceRoleClient } from './supabase';

type Limit = { scope: string; max: number; seconds: number; userId?: string };

export function requestIp(request: NextRequest): string {
  // On Vercel these headers are set by the trusted ingress. Self-hosted installs
  // must explicitly opt in only behind a proxy which overwrites forwarded IPs.
  if (process.env.VERCEL === '1' || process.env.TRUST_PROXY === 'true') {
    return (request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for'))?.split(',')[0]?.trim() || 'unknown';
  }
  return 'untrusted-ingress';
}

export async function enforceRateLimit(request: NextRequest, limit: Limit): Promise<NextResponse | null> {
  try {
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) throw new Error('Rate limiter unavailable');
    const identity = limit.userId ? `user:${limit.userId}` : `ip:${requestIp(request)}`;
    const key = `${limit.scope}:${createHmac('sha256', secret).update(identity).digest('hex')}`;
    const { data, error } = await createServiceRoleClient().rpc('consume_api_limit', {
      limit_key: key, max_hits: limit.max, window_seconds: limit.seconds,
    });
    if (error || typeof data?.allowed !== 'boolean') throw new Error('Rate limiter unavailable');
    if (data.allowed) return null;
    const retry = Number.isFinite(Number(data.retry_after)) ? Math.max(1, Math.ceil(Number(data.retry_after))) : limit.seconds;
    return NextResponse.json({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' }, {
      status: 429, headers: { 'Retry-After': String(retry), 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({ error: 'Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại sau.', available: false }, {
      status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' },
    });
  }
}
