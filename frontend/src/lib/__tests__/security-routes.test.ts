import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import AdmZip from 'adm-zip';
const m = vi.hoisted(() => ({ session:vi.fn(),admin:vi.fn(),service:vi.fn(),limit:vi.fn(),document:vi.fn(),sign:vi.fn(),insert:vi.fn() }));
vi.mock('../server-session',()=>({secureRequestUser:m.session,secureRequestAdmin:m.admin}));
vi.mock('../supabase',()=>({createServiceRoleClient:m.service}));
vi.mock('../server-rate-limit',()=>({enforceRateLimit:m.limit}));
import { GET as file } from '@/app/api/documents/[id]/file/route';
import { POST as registration } from '@/app/api/registrations/route';
import { POST as restore } from '@/app/api/backup/restore/route';
const context = {params:Promise.resolve({id:'00000000-0000-4000-8000-000000000001'})};
beforeEach(()=>{
  vi.resetAllMocks();vi.stubEnv('DESKTOP_MODE','false');vi.stubEnv('NEXT_PUBLIC_DESKTOP_MODE','false');
  m.session.mockResolvedValue({client:{from:()=>({select:()=>({eq:()=>({maybeSingle:m.document})})})}});
  m.service.mockReturnValue({storage:{from:()=>({createSignedUrl:m.sign})},from:()=>({insert:m.insert})});
  m.admin.mockResolvedValue({user:{id:'synthetic-admin'}});m.limit.mockResolvedValue(null);
});
afterEach(()=>vi.unstubAllEnvs());
it('does not sign files hidden by metadata RLS',async()=>{
  m.document.mockResolvedValue({data:null});
  expect((await file(new NextRequest('https://app.invalid/api/documents/id/file'),context)).status).toBe(404);
  expect(m.service).not.toHaveBeenCalled();
});
it('does not redirect to legacy public file URLs',async()=>{
  m.document.mockResolvedValue({data:{file_url:'https://public.invalid/old.pdf'}});
  expect((await file(new NextRequest('https://app.invalid/api/documents/id/file'),context)).status).toBe(409);
  expect(m.service).not.toHaveBeenCalled();
});
it('signs an authorized private file for 60 seconds without caching',async()=>{
  m.document.mockResolvedValue({data:{file_url:'storage://documents/fixture/file.pdf'}});
  m.sign.mockResolvedValue({data:{signedUrl:'https://storage.invalid/synthetic-signed-file'}});
  const response=await file(new NextRequest('https://app.invalid/api/documents/id/file'),context);
  expect(m.sign).toHaveBeenCalledWith('fixture/file.pdf',60);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
});
it('rejects registration from another origin without database writes',async()=>{
  const response=await registration(new NextRequest('https://app.invalid/api/registrations',{method:'POST',headers:{origin:'https://other.invalid'},body:'{}'}));
  expect(response.status).toBe(403);expect(m.service).not.toHaveBeenCalled();
});
it('sets pending status server-side and returns no personal data',async()=>{
  m.insert.mockResolvedValue({error:null});
  const response=await registration(new NextRequest('https://app.invalid/api/registrations',{method:'POST',headers:{origin:'https://app.invalid'},body:JSON.stringify({full_name:'Người thử nghiệm',gender:1})}));
  expect(response.status).toBe(201);expect(await response.json()).toEqual({ok:true});
  expect(m.insert).toHaveBeenCalledWith({full_name:'Người thử nghiệm',gender:1,status:'pending'});
});
it('rejects legacy document backups before acquiring a service client or deleting data',async()=>{
  const tables=Object.fromEntries(['people','families','children','contributions','events','media','achievements','fund_transactions','scholarships','clan_articles','cau_duong_pools','cau_duong_assignments','clan_documents'].map(t=>[t,[] as object[]]));
  tables.clan_documents=[{id:'fixture',file_url:'https://public.invalid/old.pdf'}];
  const zip=new AdmZip();zip.addFile('manifest.json',Buffer.from(JSON.stringify({version:'1.0',tables})));
  const body=new FormData();body.set('file',new File([new Uint8Array(zip.toBuffer())],'fixture.zip'));
  const response=await restore(new NextRequest('https://app.invalid/api/backup/restore',{method:'POST',headers:{origin:'https://app.invalid'},body}));
  expect(response.status).toBe(400);expect(m.service).not.toHaveBeenCalled();
});
