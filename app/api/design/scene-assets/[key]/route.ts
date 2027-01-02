import type { NextRequest } from 'next/server';
import { adminConfigured, adminCookie, validAdminSession } from '../../../../../server/admin-auth';
import { sceneAssetKey } from '../../../../../server/scenes/schema';
import { hasAsset } from '../../../../../server/scenes/registry';
import { storageMode, contentType, readLocal, cacheControl } from '../../../../../server/scenes/storage';

export async function GET(request:NextRequest, {params}:{params:Promise<{key:string}>}) {
  const {key} = await params;
  if (!sceneAssetKey.safeParse(key).success) return new Response(null,{status:404});
  const live = storageMode() === 'disk' && await hasAsset(key,false);
  if (!live && !(adminConfigured() && validAdminSession(request.cookies.get(adminCookie)?.value) && await hasAsset(key,true)))
    return new Response(null,{status:404});
  const body = await readLocal(key).catch(()=>null);
  if (!body) return new Response(null,{status:404});
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(body),{headers:{
    'Content-Type':contentType(key), 'Content-Length':String(body.length), 'X-Content-Type-Options':'nosniff',
    'Cache-Control':live ? cacheControl : 'private, no-store',
  }});
}
