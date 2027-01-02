import type { NextRequest } from 'next/server';
import { adminConfigured, adminCookie, validAdminSession } from '../../../../server/admin-auth';
import { versionConfig } from '../../../../server/scenes/registry';
import { renderPlayer } from '../../../../server/scenes/player';

export async function GET(request:NextRequest, {params}:{params:Promise<{document:string}>}) {
  const {document} = await params;
  const id = document.endsWith('.html') && document.slice(0,-5);
  const preview = request.nextUrl.searchParams.get('preview') === '1';
  if (!id || !/^[0-9a-f]{64}$/.test(id) ||
      (preview && !(adminConfigured() && validAdminSession(request.cookies.get(adminCookie)?.value))))
    return new Response(null,{status:404});
  const config = await versionConfig(id,preview);
  const inside = request.nextUrl.searchParams.get('space') === 'interior';
  if (!config || (inside && !config.interior)) return new Response(null,{status:404});
  const original = request.nextUrl.searchParams.get('trial') === 'original';
  return new Response(await renderPlayer(config,preview,id,inside,original),{headers:{
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff', 'Content-Security-Policy':"frame-ancestors 'self'; object-src 'none'; base-uri 'none'",
  }});
}
