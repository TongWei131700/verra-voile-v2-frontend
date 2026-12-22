import { runInspiration, withLookupTools } from './mastra';
import { baiduPhotos } from './landmarks';
import { resolvePhoto } from './photo-cache';
import { createHash, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { writer } from '../admin-db';
import { readCatalog } from '../catalog-admin';
import { normalizeName } from '../../utils/inspiration';
import { clean, plan, ensureIntroduction } from './plan';
import type { Provider } from './plan';
import { provider } from './provider';
import type { Category } from '../design/categories';

const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const fail=(error:string,status=400)=>Response.json({error},{status});
const encoder=new TextEncoder();
const sseHeaders={'content-type':'text/event-stream','cache-control':'no-store','x-accel-buffering':'no'};
const encode=(event:unknown)=>encoder.encode('data: '+JSON.stringify(event)+'\n\n');
// 已提交结果的重放：唯一终态，不重跑工作流。
function sseResult(result:Record<string,unknown>){
  return new Response(new ReadableStream({start(controller){
    try{controller.enqueue(encode({type:'result',...result}));controller.close();}catch{}
  }}),{headers:sseHeaders});
}
// 可选流式：阶段进度不含卡片，事务提交后才下发唯一终态 result 或 error。
function sseGenerate(id:string,generate:(emit:(event:unknown)=>void)=>Promise<Record<string,unknown>>){
  return new Response(new ReadableStream({async start(controller){
    const emit=(event:unknown)=>{try{controller.enqueue(encode(event));}catch{}};
    try{
      emit({type:'result',...await generate(emit)});
    }catch(error){
      const code=error instanceof Error?error.message:'';
      console.warn('inspiration',id,/^(limit|config|schema|empty|http\d+)$/.test(code)?code:'failed');
      emit({type:'error',status:code==='limit'?429:503,error:code==='limit'?'今日模型调用已达上限，可使用本地标签':'千问暂时无法生成卡片，请重试或使用本地标签'});
    }finally{try{controller.close();}catch{}}
  }}),{headers:sseHeaders});
}
export async function recommend(request:Request, input:string,id:string,context:string|null,category:Category, stream=false) {
  if(!uuid.test(id)||context && !uuid.test(context)) return fail('请求编号无效');
  if(!clean(input)) return fail('请移除联系方式或个人信息后再试，本次未发送给千问');
  const jar=await cookies();
  const cookie=jar.get('vv_inspiration')?.value;
  const sid=cookie && uuid.test(cookie)?cookie:randomUUID();
  jar.set('vv_inspiration',sid,{httpOnly:true,sameSite:'strict',maxAge:1800,path:'/'});
  const db=writer();
  const hash=createHash('sha256').update(JSON.stringify([input,context])).digest('hex');
  const mode=process.env.INSPIRATION_MODE;
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(25000)]);
  await db.query("DELETE FROM inspiration_requests WHERE created_at<now()-interval '30 minutes'");
  const prev=context && (await db.query('SELECT result FROM inspiration_requests WHERE session_id=$1 AND request_id=$2',[sid,context])).rows[0]?.result;
  if(context && (!prev || prev.category !== category)) return fail('上次对话已过期，请开始新一轮',410);
  const args=[sid,id];
  const claim=await db.query(`INSERT INTO inspiration_requests(session_id,request_id,fingerprint)
    VALUES($1,$2,$3) ON CONFLICT DO NOTHING`,[...args,hash]);
  if(!claim.rowCount) {
    const old=(await db.query('SELECT * FROM inspiration_requests WHERE session_id=$1 AND request_id=$2',args)).rows[0];
    if(old?.fingerprint!==hash) return fail('请求编号冲突',409);
    if(old.result) return stream?sseResult(old.result):Response.json(old.result);
    return fail('该请求仍在处理中',409);
  }
  try {
    const recent=await db.query("SELECT count(*) FROM inspiration_requests WHERE session_id=$1 AND created_at>now()-interval '1 minute'",[sid]);
    if(+recent.rows[0].count>6) return fail('请求较多，请一分钟后再试',429);
    const generate=async (emit:(event:unknown)=>void):Promise<Record<string,unknown>>=>{
    const load = async () => {
      emit({type:'progress',stage:'catalog'});
      const catalog=await readCatalog(category);
      const styles=new Map(catalog.styles.map(s=>[s.id,s.name]));
      return catalog.products.map(p=>({...p,styles:p.styles.map(id=>styles.get(id)??id)}));
    };
    const call=mode==='mock'?mockProvider:withLookupTools(provider(signal,id,category));
    const photos=new Map<string,ReturnType<typeof resolvePhoto>>();
    function preparePhoto(name:string,place?:string){
      if(mode!=='qwen'||process.env.QWEN_SEARCH_ENABLED!=='true'||photos.has(name)) return;
      const search=()=>process.env.INSPIRATION_IMAGE_SEARCH==='baidu'
        ? baiduPhotos(name+(category==='venue'?' 风光 实景':' 摄影'),signal)
        : call('images',{keywords:[name],place});
      photos.set(name,resolvePhoto(name,signal,search)
        .catch(()=>({status:'missing',reason:'aborted',photo:undefined})));
    }
    const output=await runInspiration(signal,load,products=>{
      emit({type:'progress',stage:'plan'});
      return plan(input,prev?.intent??null,products,call,category,
        event=>console.info('inspiration',id,'decision',event),preparePhoto);
    },async output=>{
      emit({type:'progress',stage:'photos'});
      await Promise.all(output.cards.map(async card=>{
        if(card.catalogId) return;
        const region=output.intent.region;
        const key=region && !card.name.includes(region)?region+' '+card.name:card.name;
        preparePhoto(key,card.landmark?card.name:undefined);
        if(card.landmark && mode==='qwen'){
          await ensureIntroduction(card,output.intent,call);
          console.info('inspiration',id,'introduction',card.description?'ready':'missing');
        }
        const result=await photos.get(key);
        if(!result) return;
        const {status,photo,reason}=result;
        if(photo){
          card.image=photo.image;
          card.illustrative=false;
          if(card.landmark) Object.assign(card.landmark,{credit:photo.credit,photoSource:photo.photoSource});
          else card.sources.push({title:photo.credit,url:photo.photoSource});
        }
        console.info('inspiration',id,'photo',status,reason??'');
      }));
    });
    signal.throwIfAborted();
    const client=await db.connect();
    try {
      await client.query('BEGIN');
      let count=0;
      for(const card of [...output.cards].sort((a,b)=>a.id.localeCompare(b.id))) {
        if(card.catalogId || mode==='mock') continue;
        const changed=await client.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,suggested_category)
          VALUES($5,$1,$2,$3,$4,$6)
          ON CONFLICT(category,normalized_name) DO UPDATE SET mentions=inspiration_drafts.mentions+1,
          updated_at=now(),request_text=excluded.request_text,metadata=excluded.metadata,suggested_category=excluded.suggested_category
          WHERE inspiration_drafts.status='pending'`,[normalizeName(card.name),card.name,input,{...card,model:process.env.QWEN_MODEL||'qwen-plus'},category,card.suggestedCategory]);
        count+=changed.rowCount??0;
      }
      const result={...output,mode,category,requestId:id,contextId:id,count};
      await client.query('UPDATE inspiration_requests SET result=$3 WHERE session_id=$1 AND request_id=$2',[...args,result]);
      signal.throwIfAborted();
      await client.query('COMMIT');
      return result;
    } catch(error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {client.release();}
    };
    if(stream) return sseGenerate(id,generate);
    return Response.json(await generate(()=>{}));
  } catch(error) {
    const code=error instanceof Error?error.message:'';
    console.warn('inspiration',id,/^(limit|config|schema|empty|http\d+)$/.test(code)?code:'failed');
    if(code==='limit') return fail('今日模型调用已达上限，可使用本地标签',429);
    return fail('千问暂时无法生成卡片，请重试或使用本地标签',503);
  }
}

// Development fixture, never calls a provider or persists simulated products.
const mockProvider: Provider = async step => {
  if(step==='intent') return {keywords:['紫藤','睡莲'],exclude:['玫瑰'],preferences:[]};
  if(step==='search') return [];
  return {cards:['紫藤花瀑布','睡莲桌花','紫藤花架'].map(name=>({
    kind:'concept',name,description:'本地示例',reason:'本地模拟，非真实推荐',keywords:[name]
  }))};
};
