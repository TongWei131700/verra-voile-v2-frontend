'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { publicAsset } from '../../../../utils/public-asset';

const endpoint=publicAsset('/api/admin/card-batches');
export const kinds={image:'截图',text:'文字',url:'网页链接'};
type Kind=keyof typeof kinds;
type Result={name:string;outcome:string;category?:string;key?:string;product?:string};
type Batch={id:string;kind:Kind;state:string;stage:string;created_at:string;results:Result[];expired:boolean;calls:number;error?:string};
const field='min-w-0 rounded-lg border border-slate-200 bg-white p-2.5 text-sm focus:outline-teal-800';
const action='rounded-lg bg-teal-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40';
const labels:Record<string,string>={new:'新增',product:'已有商品',duplicate:'已待审',rejected:'曾驳回',issue:'需补充'};
const stamp=(value:string)=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});

export function CardGenerator({batch,choose}:{batch:string;choose:(id:string)=>void}) {
  const [kind,setKind]=useState<Kind>('image');
  const [values,setValues]=useState({image:'',text:'',url:''});
  const [note,setNote]=useState('');
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(false);
  const [data,setData]=useState<{rows:Batch[];ready:boolean;vision:boolean;ocr:boolean}>();
  const [version,setVersion]=useState(0);
  const upload=useRef<HTMLInputElement>(null);
  const pending=useRef('');
  const sending=useRef(false);
  const reading=useRef(0);
  const current=data?.rows.find(row=>row.id===batch);
  const active=current && ['queued','running'].includes(current.state);
  const value=values[kind];
  useEffect(()=>{
    let stopped=false;
    let timer:ReturnType<typeof setTimeout>;
    async function refresh(){
      try {
        const res=await fetch(endpoint+(batch?'?id='+encodeURIComponent(batch):''),{cache:'no-store'});
        const result=await res.json();
        if(stopped) return;
        if(!res.ok) throw Error(result.error);
        setData(result);
        if(!batch && result.rows.length) choose(result.rows[0].id);
        timer=setTimeout(refresh,result.rows.some((r:Batch)=>['queued','running'].includes(r.state))?1500:8000);
      } catch(error){
        if(!stopped){setMessage(error instanceof Error?error.message:'批次读取失败');timer=setTimeout(refresh,5000);}
      }
    }
    void refresh();
    return ()=>{stopped=true;clearTimeout(timer);};
  },[batch,version,choose]);

  useEffect(()=>{
    function paste(event:ClipboardEvent) {
      if (document.querySelector('dialog[open]') || sending.current) return;
      const file=Array.from(event.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
      if(file){event.preventDefault();picture(file);}
    }
    document.addEventListener('paste',paste);
    return ()=>document.removeEventListener('paste',paste);
  },[]);
  function change(next:Kind){
    pending.current='';setKind(next);setMessage('');
  }
  function picture(file?:File){
    if(!file) return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>10*1024*1024){
      setMessage('请选择不超过 10 MB 的 PNG、JPEG 或 WebP 图片');return;
    }
    const token=++reading.current;
    const reader=new FileReader();
    reader.onload=()=>{
      if(token!==reading.current) return;
      change('image');
      setValues(prev=>({...prev,image:String(reader.result)}));
    };
    reader.onerror=()=>setMessage('图片读取失败');
    reader.readAsDataURL(file);
  }
  async function send(operation:'submit'|'retry'|'cancel'){
    if(sending.current) return;
    sending.current=true;
    setLoading(true);setMessage('');
    try {
      const body=operation==='submit'?{id:pending.current ||=crypto.randomUUID(),kind,value,note}:{id:batch,action:operation};
      const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const result=await res.json();
      if(!res.ok) throw Error(result.error);
      if(operation==='submit'){
        pending.current='';
        setValues(prev=>({...prev,[kind]:''}));setNote('');
      }
      choose(result.id);
      setVersion(v=>v+1);
    } catch(error){setMessage(error instanceof Error?error.message:'提交失败，请重试');}
    finally {sending.current=false;setLoading(false);}
  }
  return <section aria-label="智能制卡" className="space-y-5">
    <fieldset disabled={loading} className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">从素材生成选项卡</h2>
          <p className="mt-1 text-sm text-slate-500">自动识别多个对象，建议板块并核对商品库。</p></div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {(Object.keys(kinds) as Kind[]).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>change(k)}
            className="rounded-lg px-4 py-2 text-sm aria-pressed:bg-white aria-pressed:text-teal-900 aria-pressed:shadow-sm">{kinds[k]}</button>)}
        </div>
      </div>
      {kind==='image'?<>
        <input hidden type="file" ref={upload} accept="image/png,image/jpeg,image/webp" onChange={e=>{picture(e.target.files?.[0]);e.target.value='';}} />
        <button className="grid min-h-44 w-full place-items-center rounded-xl border border-dashed border-teal-800/40 bg-teal-50/40 p-4 text-teal-900 hover:bg-teal-50"
          onClick={()=>upload.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();picture(e.dataTransfer.files[0]);}}>
          {value?<img src={value} alt="待识别截图，点击替换" className="max-h-60 rounded-lg"/>:<span>
            <svg className="mx-auto mb-3 size-8" fill="none" stroke="currentColor" strokeWidth="1.4" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/></svg>
            点击上传、拖入或粘贴截图<span className="mt-1 block text-xs text-slate-500">PNG、JPEG、WebP · 最大 10 MB</span></span>}
        </button>
        {value && <button className="text-sm text-red-700" onClick={()=>{pending.current='';setValues({...values,image:''});}}>移除截图</button>}
      </>:kind==='text'?<>
        <textarea aria-label="素材文字" className={field+' min-h-40 w-full'} maxLength={10000} placeholder="例如，科莫湖畔的白玫瑰拱门和木船旅拍" value={value}
          onChange={e=>{pending.current='';setValues({...values,text:e.target.value});}}/>
        {/^https:\/\/\S+$/.test(value.trim()) && <button className="text-sm text-teal-800 underline" onClick={()=>{setValues({...values,url:value.trim()});change('url');}}>按网页链接读取</button>}
      </>:<input type="url" aria-label="网页链接" className={field+' w-full'} value={value} placeholder="https://… 仅限公开网页"
        onChange={e=>{pending.current='';setValues({...values,url:e.target.value});}}/>}
      <input aria-label="补充要求" className={field+' w-full'} maxLength={500} value={note} placeholder="补充要求（选填），例如只提取花艺，忽略价格"
        onChange={e=>{pending.current='';setNote(e.target.value);}}/>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-xs leading-5 text-slate-500">{kind==='image' && data?.ocr?'本机提取截图文字，仅将文字和要求发送给千问。纯图片需要视觉模型。':'提交后将素材内容和要求发送给千问识别。'}请先遮盖私人信息。原件保留 7 天，每批最多 12 张，审核通过后才公开。</p>
        <button className={action} disabled={!value.trim() || !data?.ready || (kind==='image'&&!data.vision) || loading}
          onClick={()=>send('submit')}>{loading?'处理中…':'生成选项卡'}</button>
      </div>
      {data && (!data.ready || (kind==='image'&&!data.vision)) && <p className="text-sm text-amber-800">{data.ready?'视觉模型未配置，请改用文字或网页。':'千问制卡未启用，请检查模型配置。'}</p>}
    </fieldset>
    {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto font-semibold">生成记录</h2>
      {!!data?.rows.length && <select aria-label="最近批次" className={field} value={batch} onChange={e=>choose(e.target.value)}>
        {data.rows.map(row=><option key={row.id} value={row.id}>{stamp(row.created_at)} · {kinds[row.kind]} · {row.stage}</option>)}
      </select>}
      {active && <button className={field} onClick={()=>send('cancel')}>取消任务</button>}
      {current && ['failed','partial','cancelled'].includes(current.state) && !current.expired && current.calls<3 &&
        <button className={field} onClick={()=>send('retry')}>重试</button>}
      {current?.results.some(r=>r.outcome==='new') && <Link className="text-sm font-medium text-teal-800" href={'/admin/catalog?review=1&batch='+current.id}>查看本批待审核 →</Link>}
    </div>
    {!current?<p className="text-sm text-slate-500">{data?'暂无生成记录':'正在读取批次…'}</p>:<div className="space-y-2 text-sm">
      <p role="status" className="flex flex-wrap gap-3 rounded-xl bg-teal-50 p-3 text-teal-900">
        <strong className={active?'animate-pulse':''}>{current.stage}</strong>
        {Object.entries(labels).map(([key,label])=>{
          const count=current.results.filter(r=>r.outcome===key).length;
          return count?<span key={key}>{label} {count}</span>:null;
        })}
        {current.expired && '原件已过期'}
      </p>
      {current.error && <p role="alert" className="text-red-700">{current.error}</p>}
      {current.results.filter(r=>r.outcome!=='new').map((r,i)=><p key={i} className="text-slate-600">{labels[r.outcome]} · {r.name} {' '}
        {r.product?<Link className="text-teal-800 underline" href={'/admin/catalog?category='+r.category+'&product='+encodeURIComponent(r.product)}>查询商品</Link>:
          r.key?<Link className="text-teal-800 underline" href={'/admin/catalog?review=1&focus='+encodeURIComponent(JSON.stringify([r.category,r.key]))}>查看审核记录</Link>:null}</p>)}
    </div>}
  </section>;
}
