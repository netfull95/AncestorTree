import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { OAUTH_NEXT_COOKIE, safeNextPath } from '../auth-redirect';
import { privateDocumentPath } from '../document-storage';
import { registrationSchema } from '../registration-schema';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), rpc: vi.fn(), server: vi.fn(), bearer: vi.fn(), service: vi.fn(),
  exchange: vi.fn(), assurance: vi.fn(),
}));
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: vi.fn() }) }));
vi.mock('@supabase/ssr', () => ({ createServerClient: mocks.server }));
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.bearer }));
vi.mock('../supabase', () => ({ createServiceRoleClient: mocks.service }));
import { secureRequestUser, secureRequestAdmin } from '../server-session';
import { enforceRateLimit } from '../server-rate-limit';
import { deleteUserAccount } from '@/app/(main)/admin/users/actions';
import { GET as callback } from '@/app/auth/callback/route';

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://synthetic.invalid');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'synthetic-public-key');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'synthetic-test-only-secret');
  const client = { auth: { getUser: mocks.getUser, exchangeCodeForSession: mocks.exchange,
    mfa: { getAuthenticatorAssuranceLevel: mocks.assurance } }, rpc: mocks.rpc };
  mocks.server.mockReturnValue(client); mocks.bearer.mockReturnValue(client); mocks.service.mockReturnValue(client);
  mocks.getUser.mockResolvedValue({data:{user:{id:'synthetic-user'}},error:null});
  mocks.rpc.mockResolvedValue({data:true,error:null});
});
afterEach(() => vi.unstubAllEnvs());

describe('safe redirects and document locators', () => {
  it.each(['https://outside.invalid','//outside.invalid','/%2foutside.invalid','/\\outside.invalid','/login','/auth/callback','/%00','/%ZZ'])('uses home for unsafe next %s', value => {
    expect(safeNextPath(value)).toBe('/');
  });
  it('preserves an internal destination', () => expect(safeNextPath('/game?visit=1')).toBe('/game?visit=1'));
  it('requires a private locator with a valid path', () => {
    expect(privateDocumentPath('storage://documents/u/file.pdf')).toBe('u/file.pdf');
    for(const value of ['https://public.invalid/file','storage://documents/','storage://documents/../file']) expect(privateDocumentPath(value)).toBeNull();
  });
});

describe('session enforcement', () => {
  it('validates the same bearer token used for RLS instead of the cookie identity', async () => {
    expect(await secureRequestUser(new NextRequest('https://app.invalid/api', {headers:{Authorization:'Bearer synthetic-token',Cookie:'session=another-user'}}))).not.toBeNull();
    expect(mocks.server).not.toHaveBeenCalled();
    expect(mocks.getUser).toHaveBeenCalledWith('synthetic-token');
    expect(mocks.bearer.mock.calls[0][2].global.headers.Authorization).toBe('Bearer synthetic-token');
    expect(mocks.rpc).toHaveBeenCalledWith('has_secure_session');
  });
  it.each([{data:false,error:null},{data:null,error:{message:'unavailable'}}])('fails closed when database guard rejects', async result => {
    mocks.rpc.mockResolvedValue(result);
    expect(await secureRequestUser(new NextRequest('https://app.invalid/api'))).toBeNull();
  });
  it('requires admin after session validation', async () => {
    mocks.rpc.mockResolvedValueOnce({data:true}).mockResolvedValueOnce({data:false});
    expect(await secureRequestAdmin(new NextRequest('https://app.invalid/api'))).toBeNull();
    expect(mocks.rpc).toHaveBeenLastCalledWith('is_active_admin');
  });
});

describe('shared limiter and registration input', () => {
  it('returns 429 and retry time; stores a hash rather than raw identity', async () => {
    mocks.rpc.mockResolvedValue({data:{allowed:false,retry_after:42}});
    const response = await enforceRateLimit(new NextRequest('https://app.invalid/api'),{scope:'test',max:3,seconds:60,userId:'synthetic-person'});
    expect(response?.status).toBe(429); expect(response?.headers.get('retry-after')).toBe('42');
    expect(mocks.rpc.mock.calls[0][1].limit_key).not.toContain('synthetic-person');
  });
  it('fails closed on database outage', async () => {
    mocks.rpc.mockRejectedValue(new Error('offline'));
    expect((await enforceRateLimit(new NextRequest('https://app.invalid/api'),{scope:'test',max:3,seconds:60}))?.status).toBe(503);
  });
  it('accepts ordinary data, rejects unexpected privilege fields and overlong names', () => {
    const input = {full_name:'Người thử nghiệm',gender:1};
    expect(registrationSchema.safeParse(input).success).toBe(true);
    expect(registrationSchema.safeParse({...input,role:'admin'}).success).toBe(false);
    expect(registrationSchema.safeParse({...input,full_name:'x'.repeat(151)}).success).toBe(false);
  });
});

describe('OAuth callback', () => {
  it.each([
    ['/game?visit=1', '/game?visit=1'],
    ['https://outside.invalid/', '/'],
    ['//outside.invalid/', '/'],
  ])('uses a safe destination cookie and clears it: %s', async (destination, expected) => {
    mocks.exchange.mockResolvedValue({ error: null });
    mocks.assurance.mockResolvedValue({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null });
    const response = await callback(new NextRequest('https://app.invalid/auth/callback?code=synthetic', {
      headers: { cookie: `${OAUTH_NEXT_COOKIE}=${encodeURIComponent(destination)}` },
    }));
    expect(response.headers.get('location')).toBe(`https://app.invalid${expected}`);
    expect(response.cookies.get(OAUTH_NEXT_COOKIE)?.maxAge).toBe(0);
    expect(response.cookies.get(OAUTH_NEXT_COOKIE)?.path).toBe('/auth/callback');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('keeps exchanged cookies while directing enrolled users to MFA', async () => {
    mocks.exchange.mockImplementation(async () => {
      mocks.server.mock.calls[0][2].cookies.setAll([{name:'synthetic-session',value:'test',options:{httpOnly:true}}]);
      return {error:null};
    });
    mocks.assurance.mockResolvedValue({data:{currentLevel:'aal1',nextLevel:'aal2'},error:null});
    const response = await callback(new NextRequest('https://app.invalid/auth/callback?code=synthetic&next=/game'));
    expect(response.headers.get('location')).toBe('https://app.invalid/login?mfa=1&next=%2Fgame');
    expect(response.cookies.get('synthetic-session')?.value).toBe('test');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('fails closed on exchange failure', async () => {
    mocks.exchange.mockResolvedValue({error:{message:'invalid'}});
    const response = await callback(new NextRequest('https://app.invalid/auth/callback?code=synthetic'));
    expect(response.headers.get('location')).toBe('https://app.invalid/login?error=oauth');
    expect(response.cookies.get(OAUTH_NEXT_COOKIE)?.maxAge).toBe(0);
    expect(mocks.assurance).not.toHaveBeenCalled();
  });
});

describe('privileged server action', () => {
  it.each([{data:false,error:null},{data:null,error:{message:'offline'}}])('refuses deletion unless the caller is a secure active admin', async result => {
    mocks.rpc.mockResolvedValue(result);
    await expect(deleteUserAccount('synthetic-target')).rejects.toThrow('active admin');
    expect(mocks.rpc).toHaveBeenCalledWith('is_active_admin');
    expect(mocks.service).not.toHaveBeenCalled();
  });
});
