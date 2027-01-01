import type { NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { adminConfigured, adminCookie, validAdminSession } from '../../../../server/admin-auth';
import { AdminDataError } from '../../../../server/admin-db';
import { InvalidAsset } from '../../../../server/scenes/storage';
import { sceneHistory, changeScene } from '../../../../server/scenes/admin';

const reply = (value:unknown,status=200) => Response.json(value,{
  status,headers:{'Cache-Control':'private, no-store'},
});

async function handle(request:NextRequest, work:()=>Promise<unknown>) {
  if (!adminConfigured() || !validAdminSession(request.cookies.get(adminCookie)?.value))
    return reply({error:'请先登录后台'},401);
  try { return reply(await work()); }
  catch (error) {
    if (error instanceof AdminDataError) return reply({error:error.message},error.status);
    if (error instanceof InvalidAsset) return reply({error:error.message},422);
    if (error instanceof SyntaxError || error instanceof ZodError) return reply({error:'请核对场景名称、场地和相机参数'},422);
    console.error('场景管理失败',error instanceof Error ? error.name : 'unknown');
    return reply({error:'场景操作失败，请检查存储配置和资源可用性'},503);
  }
}

export async function GET(request:NextRequest) {
  return handle(request,()=>sceneHistory(request.nextUrl.searchParams.get('scope') ?? ''));
}

export async function POST(request:NextRequest) {
  return handle(request,async ()=>{
    const origin = process.env.APP_ORIGIN || request.nextUrl.protocol+'//'+(request.headers.get('host') || request.nextUrl.host);
    if (request.headers.get('origin') !== origin) throw new AdminDataError('请求来源无效',403);
    const type = request.headers.get('content-type') ?? '';
    if (!type.startsWith('multipart/form-data;') || !request.body) throw new AdminDataError('请提交场景表单',415);
    const limit = 89 * 1024 * 1024;
    const tooLarge = () => new AdminDataError('上传总量不能超过 89 MB',413);
    if (Number(request.headers.get('content-length')) > limit) throw tooLarge();
    let bytes = 0;
    const stream = request.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > limit) throw tooLarge();
        controller.enqueue(chunk);
      },
    }));
    const form = await new Response(stream,{headers:{'Content-Type':type}}).formData().catch(()=>{
      throw bytes>limit ? tooLarge() : new AdminDataError('表单不完整',400);
    });
    return changeScene(form);
  });
}
