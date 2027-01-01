import { useEffect, useRef, useState, type RefObject } from 'react';
import { parseScene, sceneId, sceneImages, sceneVersion, viewNames } from '../../../utils/venue-scene';
import { publicAsset } from '../../../utils/public-asset';

type Edition = {preset:number; paths:string[]; id?:string; input?:string};
const standard:Edition = {preset:0, paths:sceneImages(0)};
const endpoint = publicAsset('/api/design/scene');
async function decode(paths:string[]) {
  await Promise.all(paths.map(path=>{
    const image = new Image();
    image.src = path;
    return image.decode();
  }));
}

async function generate(current:Edition,input:string,signal:AbortSignal) {
  const access = await fetch(endpoint,{signal, headers:{'x-scene-preview':'1'},cache:'no-store'});
  if (!access.ok) throw new Error('本地万相试验未开启，可先使用预制样例');
  const {session} = await access.json();
  const response = await fetch(endpoint,{
    method:'POST',signal,headers:{'content-type':'application/json','x-scene-session':session},
    body:JSON.stringify({venue:sceneId,version:sceneVersion,preset:current.preset,input,previous:current.id}),
  });
  const result = await response.json().catch(()=>null);
  if (!response.ok) throw new Error(result?.message || '未完成编辑，已保留原图');
  if (!result?.id || result.images?.length !== 2 || !result.images.every((url:string)=>url.startsWith('data:image/webp;base64,'))) {
    throw new Error('返回的图片不完整，已保留原图');
  }
  return result as {id:string;images:string[]};
}

export function useVenueScene(available:boolean, live:boolean, field:RefObject<HTMLTextAreaElement|null>) {
  const [target,setTarget] = useState('');
  const [collapsed,setCollapsed] = useState(false);
  const [ready,setReady] = useState(false);
  const [missing,setMissing] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [view,setView] = useState(0);
  const [compare,setCompare] = useState(false);
  const [history,setHistory] = useState([standard]);
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  const pending = useRef<AbortController|null>(null);
  const active = available && target === sceneId;
  const current = history[history.length-1];

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setCompare(false);
    setStatus('');
  }
  function select(id = '') {
    setCollapsed(false);
    if (target === id) return;
    cancel();
    setTarget(id);
    setHistory([standard]);
    setView(0);
    setReady(false);
    setMissing(false);
  }

  useEffect(()=>{
    let stale = false;
    if (active) {
      setMissing(false);
      decode(standard.paths).then(()=>{ if(!stale) setReady(true); })
        .catch(()=>{ if(!stale) setMissing(true); });
    }
    return ()=>{ stale = true; pending.current?.abort(); };
  },[active,attempt]);

  function back(reset:boolean) {
    cancel();
    setHistory(previous=>reset ? [standard] : previous.length > 1 ? previous.slice(0,-1) : previous);
  }

  function redirect() {
    cancel();
    setStatus('请在主选项中切换场地');
  }

  async function apply(input:string, typed = false) {
    if (!active || !ready) return;
    const text = input.trim();
    const change = parseScene(text,current.preset);
    if (change.kind === 'venue') return redirect();
    if (!('preset' in change)) {
      cancel();
      return setStatus('请写明调整对象和颜色，例如「花路换成粉色」或「天幕改成紫色」');
    }
    setCollapsed(false);
    const relight = current.id && !change.flowers && change.preset !== current.preset;
    const paid = change.kind === 'live' || relight;
    if (paid && !live) return setStatus('预制样例支持粉色或蓝白花路、紫色或蓝色天幕');
    if (change.kind === 'live' && current.input === text ||
        change.kind === 'preset' && change.preset === current.preset && !(current.id && change.flowers)) {
      cancel();
      return setStatus('当前已是这个效果');
    }
    if (paid && !window.confirm('将把本厅无人概念图和布置指令发送至阿里云百炼，使用万相生成' +
      (relight ? ' 1 张全厅图' : ' 2 张效果图') + '，可能产生费用。继续吗？')) return;
    cancel();
    const job = new AbortController();
    pending.current = job;
    const paths = sceneImages(change.preset);
    const next:Edition = {preset:change.preset,paths};
    const changed = paths.map((path,index)=>path !== current.paths[index] || !!paid && (index===0 || index===1 && !relight));
    if (relight) changed[1] = false;
    const names = viewNames.filter((_,index)=>changed[index]).join('和');
    setBusy(true);
    setStatus('正在更新' + names);
    try {
      if (paid) {
        const result = await generate(current,text,job.signal);
        next.id = result.id;
        next.input = relight ? current.input : text;
        paths[0] = result.images[0];
        paths[1] = relight ? current.paths[1] : result.images[1];
      }
      if (job.signal.aborted) return;
      await decode(paths.filter((_,index)=>changed[index]));
      if (job.signal.aborted) return;
      setHistory(previous=>[...previous,next]);
      setView(angle=>changed[angle] ? angle : 0);
      setCompare(false);
      setStatus('已更新' + names + ' · 预览未保存');
      const element = field.current;
      if (typed && element && element.value.trim() === text) {
        element.value = '';
        element.style.height = '';
        element.blur();
      }
    } catch(error) {
      if (!job.signal.aborted) setStatus(paid && error instanceof Error && !(error instanceof DOMException)
        ? error.message : '图片加载失败，已保留原图，请重试');
    } finally {
      if (pending.current === job) { pending.current = null; setBusy(false); }
    }
  }

  return {
    active, target, select, redirect, ready, missing, retry:()=>setAttempt(a=>a+1),
    visible:active && ready && !collapsed, collapse:()=>{ cancel(); setCollapsed(true); },
    expand:()=>setCollapsed(false), apply, view, setView, compare, setCompare, busy, back, cancel,
    canUndo:history.length>1, paths:compare ? standard.paths : current.paths, current, status, live,
  };
}
export type VenueScene = ReturnType<typeof useVenueScene>;
