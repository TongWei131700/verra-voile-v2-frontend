import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { createSceneEditor, SceneError } from '../../../../server/design/scene-editor';
import { imageLimit } from '../../../../server/design/scene-config';
import { renderAisle } from '../../../../server/design/wan-image';

const editor = createSceneEditor(renderAisle);
const headers = { 'Cache-Control':'private, no-store' };
function local(request:Request) {
  const host = request.headers.get('host') ?? '';
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && imageLimit() > 0;
}

// 仅在首次确认付费时取得短时令牌，浏览预制样例无需请求该接口。
export async function GET(request:Request) {
  if (!local(request) || request.headers.get('x-scene-preview') !== '1') return new Response(null,{status:404});
  const jar = await cookies();
  const owner = jar.get('vv_scene')?.value || randomUUID();
  jar.set('vv_scene',owner,{httpOnly:true,sameSite:'strict',path:'/',secure:new URL(request.url).protocol==='https:'});
  return Response.json({ session:editor.start(owner) },{headers});
}

export async function POST(request:Request) {
  if (!local(request)) return new Response(null,{status:404});
  const owner = (await cookies()).get('vv_scene')?.value;
  const session = request.headers.get('x-scene-session');
  const origin = new URL(request.url).protocol + '//' + request.headers.get('host');
  if (!owner || !session || request.headers.get('origin') !== origin ||
      !request.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:403});
  if (Number(request.headers.get('content-length')) > 4096) return new Response(null,{status:413});
  try {
    const result = await editor.edit(owner,session,await request.json().catch(()=>null),imageLimit());
    return Response.json({id:result.id, images:result.images},{headers});
  } catch(error) {
    if (error instanceof SceneError) return Response.json({message:error.message},{headers,status:error.status});
    const message = error instanceof Error && error.message === 'WanKeyRestricted'
      ? '百炼密钥未授权 wan2.7-image，请检查模型权限'
      : '万相未能完成编辑，已保留之前的图片和输入';
    return Response.json({message},{headers,status:502});
  }
}
