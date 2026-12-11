/**
 * @project AncestorTree
 * @file src/app/api/export/gedcom/route.ts
 * @description API endpoint for GEDCOM 7.0 file export (admin/editor only)
 * @version 1.0.0
 * @updated 2026-03-09
 */

import { NextResponse, type NextRequest } from 'next/server';
import { secureRequestUser } from '@/lib/server-session';
import { generateGedcom } from '@/lib/gedcom-export';
import type { TreeData } from '@/lib/supabase-data';

export async function GET(request: NextRequest) {
  // Desktop mode: export handled client-side via generateGedcom()
  if (process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true') {
    return NextResponse.json({ error: 'Use client-side export in desktop mode' }, { status: 400 });
  }

  const session = await secureRequestUser(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = session.client;
  const role = await supabase.rpc('is_active_admin_or_editor');
  if (role.error || role.data !== true) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    // Read only records visible to the authenticated caller through RLS.
    const [peopleRes, familiesRes, childrenRes] = await Promise.all([
      supabase.from('people').select('*'),
      supabase.from('families').select('*'),
      supabase.from('children').select('family_id, person_id, sort_order'),
    ]);

    if (peopleRes.error) throw peopleRes.error;
    if (familiesRes.error) throw familiesRes.error;
    if (childrenRes.error) throw childrenRes.error;

    const treeData: TreeData = {
      people: peopleRes.data || [],
      families: familiesRes.data || [],
      children: childrenRes.data || [],
    };

    const content = generateGedcom(treeData);
    const date = new Date().toISOString().slice(0, 10);

    return new Response(content, {
      headers: {
        'Content-Type': 'text/x-gedcom; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': `attachment; filename="ancestortree-${date}.ged"`,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[export/gedcom] Error:', message);
    return NextResponse.json({ error: 'Export failed' }, { status: 500 });
  }
}
