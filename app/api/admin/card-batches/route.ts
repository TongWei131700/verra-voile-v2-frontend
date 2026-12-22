import { after, NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { adminConfigured, adminCookie, validAdminSession } from '../../../../server/admin-auth';
import { AdminDataError, writer } from '../../../../server/admin-db';
import { control, maintain, submit, work } from '../../../../server/card-agent/jobs';
import { config } from '../../../../server/card-agent/workflow';
import { z } from 'zod';

const headers={'Cache-Control':'private, no-store'};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
function access(request:NextRequest){
  if(process.env.NODE_ENV!=='development' || process.env.CARD_AGENT_ENABLED==='false') return reply({error:'功能未开放'},404);
  if(!adminConfigured() || !validAdminSession(request.cookies.get(adminCookie)?.value)) return reply({error:'请先登录'},401);
}
function failure(error:unknown) {
  if(error instanceof AdminDataError) return reply({error:error.message},error.status);
  return reply({error:'制卡服务暂不可用'},503);
}

export async function GET(request:NextRequest){
  const denied=access(request);
  if(denied) return denied;
  try {
    const search=request.nextUrl.searchParams;
    const image=search.get('image');
    if(image){
      if(!z.uuid().safeParse(image).success) return reply({},400);
      const row=(await writer().query(`SELECT b.material->>'value' AS data,d.metadata->'box' AS box
        FROM card_batches b JOIN inspiration_drafts d ON d.batch_id=b.id
        WHERE d.normalized_name=$1 AND b.kind='image' AND b.created_at>now()-interval '7 days'`,[image])).rows[0];
      if(!row?.data) return reply({},404);
      const photo=sharp(Buffer.from(row.data,'base64'));
      if(row.box && !search.has('full')){
        const {width,height}=await photo.metadata();
        const [x,y,r,b]=row.box;
        const left=Math.floor(width*x/1000),top=Math.floor(height*y/1000);
        photo.extract({left,top,width:Math.ceil(width*r/1000)-left,height:Math.ceil(height*b/1000)-top});
      }
      const bytes=await photo.resize({width:search.has('full')?1600:480,withoutEnlargement:true}).jpeg().toBuffer();
      return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'image/jpeg'}});
    }
    await maintain();
    const id=search.get('id');
    if(id && !z.uuid().safeParse(id).success) return reply({},400);
    const {rows}=await writer().query(`SELECT id,kind,state,stage,created_at,error,results,calls,material IS NULL AS expired
      FROM card_batches WHERE id=$1 OR id IN (SELECT id FROM card_batches ORDER BY created_at DESC LIMIT 40)
      ORDER BY created_at DESC`,[id]);
    if(rows.some(row=>row.state==='queued') && config().ready) after(()=>work());
    return reply({rows,...config()});
  } catch(e){return failure(e);}
}

export async function POST(request:NextRequest){
  const denied=access(request);
  if(denied) return denied;
  const origin=process.env.APP_ORIGIN || request.nextUrl.protocol+'//'+(request.headers.get('host')||request.nextUrl.host);
  if(request.headers.get('origin')!==origin) return reply({error:'来源无效'},403);
  try {
    if(!request.body || !request.headers.get('content-type')?.startsWith('application/json')) return reply({error:'请求无效'},400);
    const reader=request.body.getReader();
    const chunks:Uint8Array[]=[];
    let size=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done) break;
      if((size+=value.length)>14*1024*1024){await reader.cancel();return reply({error:'截图不能超过 10 MB'},413);}
      chunks.push(value);
    }
    let body;
    try {body=JSON.parse(Buffer.concat(chunks).toString());} catch {return reply({error:'请求格式无效'},400);}
    if(!body || typeof body!=='object') return reply({error:'请求无效'},400);
    if(body.action==='cancel'){await control(body.id,'cancel');return reply({id:body.id});}
    if(!config().ready || (body.kind==='image'&&!config().vision)) return reply({error:'请配置千问模型后再提交'},503);
    if(body.action==='retry') await control(body.id,'retry');
    else await submit(body);
    after(()=>work());
    return reply({id:body.id},202);
  } catch(e){return failure(e);}
}
