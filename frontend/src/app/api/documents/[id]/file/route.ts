import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { secureRequestUser } from '@/lib/server-session';
import { createServiceRoleClient } from '@/lib/supabase';
import { DOCUMENT_BUCKET, privateDocumentPath } from '@/lib/document-storage';

export const dynamic = 'force-dynamic';
const denied = (status: number, error: string) => NextResponse.json({error},{status,headers:{'Cache-Control':'no-store'}});

export async function GET(request: NextRequest, context: { params: Promise<{id:string}> }) {
  const {id} = await context.params;
  if (!z.string().uuid().safeParse(id).success) return denied(400,'Tài liệu không hợp lệ.');
  const viewer = await secureRequestUser(request);
  if (!viewer) return denied(401,'Cần đăng nhập và hoàn tất xác thực hai bước nếu đã bật.');
  // This SELECT runs as the caller, so document privacy RLS remains authoritative.
  const {data: document, error} = await viewer.client.from('clan_documents').select('file_url').eq('id',id).maybeSingle();
  if (error || !document) return denied(404,'Không tìm thấy tài liệu hoặc bạn không có quyền xem.');
  const path = privateDocumentPath(document.file_url);
  if (!path) return denied(409,'Tài liệu đang chờ chuyển sang kho riêng tư. Vui lòng liên hệ quản trị viên.');
  try {
    const {data, error: signingError} = await createServiceRoleClient().storage.from(DOCUMENT_BUCKET).createSignedUrl(path,60);
    if (signingError || !data?.signedUrl) return denied(503,'Chưa tải được tài liệu.');
    const response = NextResponse.redirect(data.signedUrl);
    response.headers.set('Cache-Control','private, no-store');
    response.headers.set('Referrer-Policy','no-referrer');
    return response;
  } catch { return denied(503,'Chưa tải được tài liệu.'); }
}
