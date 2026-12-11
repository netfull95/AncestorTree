import { NextResponse, type NextRequest } from 'next/server';
import { registrationSchema } from '@/lib/registration-schema';
import { createServiceRoleClient } from '@/lib/supabase';
import { enforceRateLimit } from '@/lib/server-rate-limit';

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: 'Nguồn yêu cầu không hợp lệ.' }, { status: 403 });
  const limited = await enforceRateLimit(request, {scope:'registration',max:3,seconds:3600});
  if (limited) return limited;
  if (Number(request.headers.get('content-length') ?? 0)>8192) return NextResponse.json({ error:'Nội dung quá dài.' },{status:413});
  try {
    const text = await request.text();
    if (text.length>8192) return NextResponse.json({error:'Nội dung quá dài.'},{status:413});
    const parsed = registrationSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return NextResponse.json({error:'Vui lòng kiểm tra thông tin đăng ký.'},{status:400});
    const { honeypot, ...input } = parsed.data;
    if (!honeypot) {
      const {error} = await createServiceRoleClient().from('member_registrations').insert({...input,status:'pending'});
      if (error) return NextResponse.json({error:'Chưa gửi được đăng ký. Vui lòng thử lại.'},{status:503});
    }
    return NextResponse.json({ok:true},{status:201,headers:{'Cache-Control':'no-store'}});
  } catch { return NextResponse.json({error:'Dữ liệu không hợp lệ.'},{status:400}); }
}
