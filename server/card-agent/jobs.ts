import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AdminDataError, writer } from '../admin-db';
import { normalizeName } from '../../utils/inspiration';
import { cleanImage, validateURL } from './material';
import { generate, runCards, type Generate, type Output } from './workflow';

const submission=z.object({id:z.uuid(),kind:z.enum(['image','text','url']),value:z.string().trim().min(1),
  note:z.string().trim().max(500).default('')});
export async function submit(body:unknown) {
  const parsed=submission.safeParse(body);
  if(!parsed.success) throw new AdminDataError('请选择素材并填写有效内容');
  const input=parsed.data;
  const fingerprint=createHash('sha256').update(JSON.stringify(input)).digest('hex');
  if(input.kind==='image'){
    const match=/^data:(image\/(?:png|jpeg|webp));base64,/.exec(input.value);
    if(!match) throw new AdminDataError('请选择 PNG、JPEG 或 WebP 截图');
    input.value=(await cleanImage(Buffer.from(input.value.slice(match[0].length),'base64'),match[1])).toString('base64');
  } else if(input.kind==='url') input.value=validateURL(input.value).href;
  else if(input.value.length>10000) throw new AdminDataError('文字超过 10000 字符，请拆分');
  const saved=await writer().query(`INSERT INTO card_batches(id,kind,fingerprint,material) VALUES($1,$2,$3,$4)
    ON CONFLICT(id) DO UPDATE SET id=excluded.id WHERE card_batches.fingerprint=excluded.fingerprint RETURNING id`,
    [input.id,input.kind,fingerprint,input]);
  if(!saved.rowCount) throw new AdminDataError('请求编号已用于其他素材',409);
  return input.id;
}

export async function control(id:string,action:string) {
  if(!z.uuid().safeParse(id).success || !['retry','cancel'].includes(action)) throw new AdminDataError('操作无效');
  const update=action==='cancel'?
    "state='cancelled',stage='已取消',lease=NULL WHERE id=$1 AND state IN ('queued','running')":
    "state='queued',stage='等待重试',error=NULL,lease=NULL WHERE id=$1 AND state IN ('failed','partial','cancelled') AND material IS NOT NULL AND created_at>now()-interval '7 days' AND calls<3";
  if(!(await writer().query('UPDATE card_batches SET '+update,[id])).rowCount)
    throw new AdminDataError('批次已变化、素材过期或已达三次调用上限',409);
}

type Result={name:string;outcome:string;key?:string;category?:string;product?:string;warning?:string;target?:string|null;place?:string};
async function commit(id:string,lease:string,output:Output) {
  const client=await writer().connect();
  try {
    await client.query('BEGIN');
    const owned=await client.query('SELECT results,kind FROM card_batches WHERE id=$1 AND lease=$2 FOR UPDATE',[id,lease]);
    if(!owned.rowCount) throw Error('cancel');
    const results:Result[]=owned.rows[0].results.filter((r:Result)=>r.outcome!=='issue');
    await client.query('SELECT pg_advisory_xact_lock(230023)');
    for(const c of output.cards) {
      if(results.length>=12) break;
      const norm=normalizeName(c.name);
      if(results.some(r=>normalizeName(r.name)===norm &&
        (r.outcome==='product'?r.category===c.category:r.outcome==='new' && r.target===c.category && r.place===c.location))) continue;
      if(c.product) {
        results.push({name:c.name,outcome:'product',category:c.category!,product:c.product});
        continue;
      }
      const prior=await client.query(`SELECT category,normalized_name AS key,status,metadata->>'location' AS place,
        coalesce(suggested_category,nullif(category,'admin')) AS target FROM inspiration_drafts
        WHERE normalized_name=$1 OR (category='admin' AND metadata->>'normalized'=$1)
        ORDER BY updated_at DESC`,[norm]);
      const match=prior.rows.find(r=>r.target===c.category && (r.place||'')===c.location && r.status!=='approved');
      if(match){
        if(!results.some(r=>r.key===match.key && r.category===match.category))
          results.push({name:c.name,outcome:match.status==='pending'?'duplicate':'rejected',key:match.key,category:match.category});
        continue;
      }
      const key=randomUUID();
      const warning=c.warning || (prior.rowCount?'存在同名记录，请核对板块和地点':undefined);
      const metadata={...c.metadata,normalized:norm,location:c.location,warning,inputKind:owned.rows[0].kind};
      await client.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,suggested_category,batch_id)
        VALUES('admin',$1,$2,$3,$4,$5,$6)`,[key,c.name,c.evidence,metadata,c.category,id]);
      results.push({name:c.name,outcome:'new',category:'admin',key,warning,target:c.category,place:c.location});
    }
    for(const name of output.issues) results.push({name,outcome:'issue'});
    await client.query(`UPDATE card_batches SET state=$3,stage=$4,results=$5,lease=NULL WHERE id=$1 AND lease=$2`,
      [id,lease,output.issues.length?'partial':'done',output.issues.length?'需补充':'完成',JSON.stringify(results)]);
    await client.query('COMMIT');
  } catch(error){await client.query('ROLLBACK');throw error;}
  finally {client.release();}
}

const messages:Record<string,string>={
  ocr:'本机文字识别失败，请粘贴原文',no_text:'未识别出文字，请上传带文字的截图或配置视觉模型',
  limit:'今日制卡预算已用完',config:'请检查千问模型配置',blocked:'网页地址无法安全访问，请改用截图或文字',
  website:'无法读取公开正文，请改用截图或文字',large:'网页过长，请分段粘贴正文',redirect:'网页跳转过多，请提交最终地址',
};
export async function maintain() {
  await writer().query(`UPDATE card_batches SET material=NULL WHERE material IS NOT NULL AND created_at<now()-interval '7 days'`);
  await writer().query("UPDATE card_batches SET state='failed',stage='已过期',error='原件已过期，请重新提交' WHERE material IS NULL AND state='queued'");
  await writer().query(`UPDATE card_batches SET state='failed',lease=NULL,stage='已中断',error='任务超时，可重试'
    WHERE state='running' AND started_at<now()-interval '100 seconds'`);
}

export async function work(call:Generate=generate) {
  await maintain();
  const lease=randomUUID();
  const job=await writer().query(`UPDATE card_batches SET state='running',started_at=now(),lease=$1
    WHERE id=(SELECT id FROM card_batches WHERE state='queued' AND material IS NOT NULL ORDER BY created_at
      LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id,material,results`,[lease]);
  if(!job.rowCount) return;
  const {id,material,results}=job.rows[0];
  const controller=new AbortController();
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]);
  const timer=setInterval(async()=>{
    try {if(!(await writer().query('SELECT 1 FROM card_batches WHERE id=$1 AND lease=$2',[id,lease])).rowCount) controller.abort();}
    catch {controller.abort();}
  },1500);
  try {
    const completed=results.filter((r:Result)=>r.outcome!=='issue').map((r:Result)=>r.name);
    if(completed.length) material.note+=' 只补充上次未成功的项，跳过已处理的 '+completed.join('、');
    const output=await runCards(material,async(source,note,abort)=>{
      abort.throwIfAborted();
      const limit=Number(process.env.CARD_DAILY_CALL_LIMIT??30);
      const budget=await writer().query(`WITH allowed AS (
        UPDATE card_batches SET calls=calls+1 WHERE id=$1 AND lease=$2 AND calls<3 AND $3::int>0
          AND coalesce((SELECT calls FROM card_budget WHERE day=current_date),0)<$3 RETURNING id)
        INSERT INTO card_budget(day,calls) SELECT current_date,1 FROM allowed
        ON CONFLICT(day) DO UPDATE SET calls=card_budget.calls+1 WHERE card_budget.calls<$3 RETURNING calls`,[id,lease,limit]);
      if(!budget.rowCount) throw Error('limit');
      return call(source,note,abort);
    },signal,async stage=>{
      signal.throwIfAborted();
      if(!(await writer().query('UPDATE card_batches SET stage=$3 WHERE id=$1 AND lease=$2',[id,lease,stage])).rowCount) throw Error('cancel');
    });
    signal.throwIfAborted();
    await commit(id,lease,output);
  } catch(error) {
    const code=error instanceof Error?error.message:'';
    const message=signal.aborted?'任务已中断，请重试':messages[code]||
      (material.kind==='url'?'网页或模型处理失败，请改用截图或文字':'模型未能生成有效结果，请检查配置或重试');
    await writer().query("UPDATE card_batches SET state='failed',stage='未完成',lease=NULL,error=$3 WHERE id=$1 AND lease=$2",[id,lease,message]);
  } finally {clearInterval(timer);}
}
