import { regions } from '../../../utils/destination-regions';
import { landmarkCopy } from '../../../utils/landmark-copy';
import { useEffect, useRef, useState } from 'react';
import DesignDetail from './design-detail';
import { publicAsset } from '../../../utils/public-asset';
import { rememberCards, savedCardSnapshot } from '../../../utils/inspiration';
import { moduleCover } from '../../../utils/design-sections';
import type { Category } from '../../../server/design/categories';
import type { plan } from '../../../server/inspiration/plan';

type Result = Awaited<ReturnType<typeof plan>> & { contextId: string; count: number; mode:string };
type Card = Result['cards'][number];
function cardDetail(card: Card) {
  const detail = card.landmark && !card.catalogId ? landmarkCopy(card) : card;
  const illustrative = card.illustrative || !card.image;
  const kind = card.kind === 'catalog' ? '已有商品' : card.kind === 'web' ? '联网灵感' : '创意方案';
  return {
    name: card.name, sources: card.sources, landmark: card.landmark, pad: detail.pad,
    image: illustrative ? moduleCover(card.category)! : card.image,
    hint: detail.reason, description: detail.description,
    label: illustrative || card.landmark?.destination ? '' : card.landmark?.city || [kind, card.keywords?.join(' / ')].filter(Boolean).join(' · '),
  };
}

export function savedInspiration(category: string, name: string) {
  const card = savedCardSnapshot(category, name);
  if (!card) return;
  if (!card.category || typeof card.reason !== 'string' || typeof card.description !== 'string') {
    return { name, image: card.image, hint: name, description: '', label: '您的灵感' };
  }
  if (card.landmark && !card.landmark.destination && regions.has(name)) {
    return cardDetail({ ...card, pad: undefined, landmark: { ...card.landmark, destination: true } });
  }
  return cardDetail(card);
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
  },[initial]);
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
    city:opened.landmark.city,address:opened.landmark.address,destination:opened.landmark.destination
  }}:opened);

  const intent=result?.intent;
  return <div className="space-y-4 pt-3">
    {loading && <p role="status" className="text-sm leading-6 text-neutral-600">正在生成您的婚礼选项…</p>}
    {failure && <div role="alert" className="space-y-2 text-sm"><p>{failure}</p>
      <button className="mr-4 underline" onClick={()=>send(last,chosen,true)}>重试</button>
      <button className="underline" onClick={()=>local(last)}>使用本地标签</button></div>}
    {!loading && result?.question && <p>{result.question}</p>}
    {!loading && result?.question && intent?.candidate && <div className="flex flex-wrap gap-2">
      {(intent.alternatives??[intent.candidate]).map(place=><button key={place} type="button"
        className="rounded-full bg-neutral-900 px-4 py-2 text-sm text-white"
        onClick={()=>send('确认是'+(intent.region??'')+place,chosen)}>{place}</button>)}
    </div>}
    <ul aria-label="灵感选项卡" className="grid grid-cols-4 items-start gap-2.5 lg:grid-cols-5 lg:gap-4">
      {loading && <li data-card-skeleton="" aria-hidden="true" className="relative overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="aspect-[87/76] bg-linear-to-br from-stone-100 via-neutral-200 to-stone-100"/>
        <div className="mx-auto my-4 h-2 w-2/3 rounded-full bg-neutral-100"/>
      </li>}
      {cards.map((card, index) => {
        const checked = existing.includes(card.name) || chosen.includes(card.name);
        return <li key={card.id} className="inspiration-option" style={{ animationDelay: Math.min(index, 5) * 80 + 'ms' }}>
          <button type="button" aria-haspopup="dialog" aria-pressed={checked} disabled={loading}
            onClick={() => setOpenCard(card)}
            className="relative block w-full overflow-hidden rounded-xl bg-white text-center shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:ring-2 aria-pressed:ring-neutral-900">
            <img src={cover(card)} alt="" draggable={false}
              onError={()=>{if(!fallback(card)) setBroken(prev=>new Set(prev).add(card.image));}}
              className="aspect-[87/76] max-h-[148px] w-full bg-slate-100 object-cover"/>
            <span className="flex h-10 items-center justify-center px-1 text-[clamp(12px,3.25vw,13px)] leading-4 font-semibold">
              <span className="line-clamp-2 break-all">{card.name}</span>
            </span>
            <span aria-hidden="true" className={'absolute top-1 right-1 grid size-5 place-items-center rounded-full text-[11px] ' +
              (checked ? 'bg-neutral-900 text-white' : 'bg-white/90 text-neutral-700 shadow-sm')}>{checked ? '✓' : '＋'}</span>
          </button>
        </li>;
      })}
    </ul>
    {!!cards.length && !loading && <p className="text-sm text-neutral-500">点击卡片查看详情，或继续输入想法，追加新选项。</p>}
    {openCard && <DesignDetail inspiration {...cardDetail(openCard)}
      readOnly={existing.includes(openCard.name)}
      added={existing.includes(openCard.name)||chosen.includes(openCard.name)}
      onToggle={()=>toggle(openCard.name)} onClose={()=>setOpenCard(null)} />}
  </div>;
}