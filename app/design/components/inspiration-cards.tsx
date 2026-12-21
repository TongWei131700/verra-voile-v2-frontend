import { landmarkCopy } from '../../../utils/landmark-copy';
import { useEffect, useRef, useState } from 'react';
import DesignDetail from './design-detail';
import { publicAsset } from '../../../utils/public-asset';
import { rememberCards, savedCard } from '../../../utils/inspiration';
import { moduleCover } from '../../../utils/design-sections';
import type { Category } from '../../../server/design/categories';
import type { plan } from '../../../server/inspiration/plan';

type Result = Awaited<ReturnType<typeof plan>> & { contextId: string; count: number; mode:string };
type Card = Result['cards'][number];
export function savedInspiration(category:string,name:string) {
  return savedCard(category,name);
}
export function rememberInspiration(category:Category,cards:Card[],names:string[]) {
  rememberCards(category,cards,names,moduleCover(category)!);
}

export function useInspiration(category:Category,initial:string, local:(input:string)=>void) {
  const [result,setResult]=useState<Result>();
  const [cards,setCards]=useState<Card[]>([]);
  const [loading,setLoading]=useState(false);
  const [failure,setFailure]=useState('');
  const [last,setLast]=useState('');
  const active=useRef<AbortController|null>(null);
  const retryId=useRef('');
  async function send(input:string, chosen:string[], retry=false) {
    active.current?.abort();
    const controller=new AbortController();
    active.current=controller;
    setLast(input); setLoading(true); setFailure('');
    if(!retry) retryId.current=crypto.randomUUID();
    try {
      const response=await fetch(publicAsset('/api/design/inspiration'),{
        method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({category,input,requestId:retryId.current,contextId:result?.contextId})
      });
      const data=await response.json().catch(()=>null);
      if(controller.signal.aborted) return;
      if(!data || typeof data!=='object' || (response.ok && data.mode && (!Array.isArray(data.cards)||!data.intent))) {
        retryId.current=crypto.randomUUID();
        setFailure('灵感服务返回异常，请重试'); return;
      }
      if(!response.ok) {
        if(response.status===410) setResult(undefined);
        if(response.status!==409) retryId.current=crypto.randomUUID();
        setFailure(data.error||'无法获取灵感'); return;
      }
      if(!data.mode) { setLast(''); local(input); return; }
      const next:Result=data;
      const selected=cards.filter(c=>chosen.includes(c.name)&&!next.cards.some(n=>n.name===c.name));
      setCards([...selected,...next.cards]);
      setResult(next);
    } catch {
      if(!controller.signal.aborted) setFailure('暂时连不上灵感服务，请稍后重试');
    } finally { if(!controller.signal.aborted) setLoading(false); }
  }
  useEffect(()=>{
    const timer=window.setTimeout(()=>{if(initial) void send(initial,[]);},0);
    return ()=>{window.clearTimeout(timer);active.current?.abort();};
  },[]);
  return {result,cards,loading,failure,last,send};
}

export default function InspirationCards({agent, chosen, toggle, existing, local}:{
  agent:ReturnType<typeof useInspiration>;chosen:string[];toggle:(name:string)=>void;
  existing:string[];local:(input:string)=>void;
}) {
  const {result,cards,loading,failure,last,send}=agent;
  const [opened,setOpenCard]=useState<Card|null>(null);
  const [broken,setBroken]=useState<Set<string>>(new Set());
  const fallback=(card:Card)=>!!card.illustrative || !card.image || broken.has(card.image);
  const cover=(card:Card)=>fallback(card)?moduleCover(card.category)!:card.image;
  const openCard=opened && (fallback(opened)?{...opened,image:cover(opened),illustrative:true,landmark:opened.landmark && {
    city:opened.landmark.city,address:opened.landmark.address
  }}:opened);
  const detail=openCard?.landmark && !openCard.catalogId ? landmarkCopy(openCard) : openCard;
  const intent=result?.intent;
  const conflicts=cards.filter(c=>chosen.includes(c.name)&&intent?.exclude.some(k=>c.name.includes(k)));
  return <div className="space-y-3 py-2">
    {result?.mode==='mock' && <p>本地模拟 · 不计费，不写入审核区</p>}
    {last && <p className="ml-auto w-fit max-w-[88%] break-words rounded-2xl rounded-tr-sm bg-neutral-900 px-4 py-2 text-sm text-white">{last}</p>}
    {loading && <p role="status" className="text-sm leading-6 text-neutral-600">正在生成您的婚礼选项…</p>}
    {failure && <div role="alert" className="space-y-2 text-sm"><p>{failure}</p>
      <button className="mr-4 underline" onClick={()=>send(last,chosen,true)}>重试</button>
      <button className="underline" onClick={()=>local(last)}>使用本地标签</button></div>}
    {intent && !result?.question && !loading && !failure && <section className="space-y-2 text-sm text-neutral-700">
      <h3 className="font-semibold">我理解的婚礼需求</h3>
      {[
        {label:'想要',words:intent.keywords},
        {label:'偏好',words:intent.preferences??[]},
        {label:'避开',words:intent.exclude}
      ].map(({label,words})=>words.length>0 && <div key={label} className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-neutral-500">{label}</span>
        {[...new Set(words)].map(word=><button key={word} type="button"
          className="rounded-full bg-white px-3 py-1 text-xs text-neutral-800 ring-1 ring-neutral-900/10"
          onClick={()=>send(label==='避开'?'允许'+word:'去掉偏好 '+word,chosen)}>{word} ×</button>)}
      </div>)}
    </section>}
    {!loading && result?.question && <p>{result.question}</p>}
    {!loading && result?.question && intent?.candidate && <div className="flex flex-wrap gap-2">
      {(intent.alternatives??[intent.candidate]).map(place=><button key={place} type="button"
        className="rounded-full bg-neutral-900 px-4 py-2 text-sm text-white"
        onClick={()=>send('确认是'+(intent.region??'')+place,chosen)}>{place}</button>)}
    </div>}
    {!!conflicts.length && <p className="text-sm text-amber-800">已选项与新偏好冲突，请取消不需要的卡片。</p>}
    <ul aria-label="灵感选项卡" className="grid grid-cols-2 items-start gap-3 lg:grid-cols-4">
      {loading && <li data-card-skeleton="" aria-hidden="true" className="relative overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="aspect-[4/3] bg-linear-to-br from-stone-100 via-neutral-200 to-stone-100"/>
        <div className="space-y-3 p-3">
          <div className="h-3 w-2/5 rounded-full bg-neutral-200"/>
          <div className="h-2 w-3/4 rounded-full bg-neutral-100"/>
        </div>
      </li>}
      {cards.map(card=>{
        const saved=existing.includes(card.name);
        const checked=saved||chosen.includes(card.name);
        return <li key={card.id} className="inspiration-option overflow-hidden rounded-2xl bg-white shadow-sm">
          <button type="button" aria-pressed={checked} disabled={saved||loading}
            onClick={()=>setOpenCard(card)} className="relative w-full overflow-hidden rounded-2xl text-left aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-neutral-900">
            {cover(card) && <img src={cover(card)} alt=""
              onError={()=>{if(!fallback(card)) setBroken(prev=>new Set(prev).add(card.image));}} className={card.landmark?"aspect-[1.89] w-full object-cover":"aspect-[4/3] w-full object-cover"}/>}
            {fallback(card) && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-1 text-[10px] text-neutral-600">示意图</span>}
            <span className="absolute right-2 top-2 rounded-full bg-white px-2 py-1 text-xs">{saved?'已加入':checked?'✓ 已选':'＋'}</span>
            <strong className={'block break-words p-3 text-base'+(!cover(card)?' pr-16':'')}>{card.name}</strong>
          </button>
        </li>;
      })}
    </ul>
    {openCard && detail && <DesignDetail inspiration sources={openCard.sources} landmark={openCard.landmark} pad={detail.pad} name={openCard.name}
      image={cover(openCard)}
      hint={detail.reason}
      label={fallback(openCard)?'示意图':openCard.landmark?.city || (openCard.kind==='catalog'?'已有商品':openCard.kind==='web'?'联网灵感':'创意方案')+' · '+openCard.keywords.join(' / ')}
      description={detail.description}
      added={existing.includes(openCard.name)||chosen.includes(openCard.name)}
      onToggle={()=>toggle(openCard.name)} onClose={()=>setOpenCard(null)} />}
    {result && <p className="text-xs text-slate-500">{result.warnings.join(' · ')} {result.count>0?'已记录 '+result.count+' 项待审核灵感':''}</p>}
  </div>;
}