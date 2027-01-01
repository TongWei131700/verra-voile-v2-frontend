'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import type { History } from '../../../../server/scenes/admin';
import type { SceneConfig } from '../../../../server/scenes/schema';
import { publicAsset } from '../../../../utils/public-asset';

const endpoint = publicAsset('/api/admin/scenes');
const field = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal';
const button = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 disabled:opacity-50';
const primary = 'rounded-lg bg-teal-900 px-4 py-2 text-sm text-white disabled:opacity-50';
type Venue = {id:string;name:string};
type Version = History['versions'][number];
type Camera = SceneConfig['camera'];

function initialCamera():Camera {
  return {views:[['全景',0,2,10,0,0,50],['入口',0,1.6,7,0,0,55],
    ['左侧',-4,2,6,0.5,0,55],['右侧',4,2,6,-0.5,0,55],['俯视',0,7,6,0,-0.6,55]],
    bounds:[-10,10,-10,15],portrait:[1,0,-5,0],tour:[[0,2,8,0,0,50],[0,2,4,0,0,55]]};
}

async function request<T>(url:string, init:RequestInit):Promise<T> {
  const response = await fetch(url,init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || '操作失败');
  return body;
}

export default function SceneEditor({initial}:{initial:string}) {
  const [venues,setVenues] = useState<Venue[]>([]);
  const [target,setTarget] = useState(initial);
  const [filter,setFilter] = useState('');
  const [catalogError,setCatalogError] = useState(false);
  const [reload,setReload] = useState(0);
  const [history,setHistory] = useState<History>();
  const [selected,setSelected] = useState<Version>();
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const config = selected?.config;
  const model = config?.model.type==='glb' ? config.model : undefined;
  const venue = venues.find(v=>v.id===target);
  const options = venues.filter(v=>(v.name+' '+v.id).toLowerCase().includes(filter.trim().toLowerCase()) || v.id===target);

  useEffect(()=>{
    const controller = new AbortController();
    request<{products:Venue[]}>(publicAsset('/api/admin/catalog?catalog=venue'),{signal:controller.signal})
      .then(data=>{ if (!controller.signal.aborted) setVenues(data.products); })
      .catch(()=>{if (!controller.signal.aborted) setCatalogError(true);});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    const controller = new AbortController();
    setHistory(undefined);setSelected(undefined);setError('');setNotice('');
    request<History>(endpoint+'?scope='+encodeURIComponent(target),{signal:controller.signal})
      .then(data=>{if (!controller.signal.aborted) {setHistory(data);setSelected(data.versions[0]);}})
      .catch(e=>{if (!controller.signal.aborted) setError(e.message);});
    return ()=>controller.abort();
  },[target,reload]);

  async function change(action:'save'|'publish'|'withdraw', event?:FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!history || history.scope!==target || busy) return;
    if (action==='withdraw' && !confirm('撤下后该场地将使用默认场景，确认继续？')) return;
    setBusy(true);setError('');setNotice('');
    const body = new FormData(event?.currentTarget);
    try {
      body.set('command',JSON.stringify({scope:target,revision:history.revision,action,id:selected?.id}));
      if (action==='save') {
        const {name,label,description,background,flowerMaterial,camera} = Object.fromEntries(body);
        let poses;
        try { poses = JSON.parse(String(camera)); }
        catch { throw new Error('相机参数需要有效的 JSON 格式'); }
        body.set('details',JSON.stringify({name,label,description,background,flowerMaterial,camera:poses}));
      }
      const data = await request<History>(endpoint,{method:'POST',body});
      setHistory(data);
      setSelected(action==='save' ? data.versions[0] : data.versions.find(v=>v.id===selected?.id));
      setNotice(action==='save' ? '新版本已保存。预览确认后再发布。' :
        action==='publish' ? '发布完成，设计页已切换版本。' : '已撤下，设计页将使用默认场景。');
    } catch (e) { setError(e instanceof Error ? e.message : '操作失败，请重试'); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-9">
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><Link className="text-sm text-teal-800" href="/admin/catalog">← 商品与风格管理</Link>
          <h1 className="mt-2 text-2xl font-semibold">三维场景管理</h1></div>
        {history && <span className="text-sm text-slate-600">{history.storage==='oss'?'OSS 存储':'本地存储'} · {history.distributed?'独立分发域名':'同源预览'}</span>}
      </header>
      <div className="grid gap-4 rounded-xl bg-white p-5 shadow-sm sm:grid-cols-2">
        <label className="text-sm">搜索场地<input className={field} value={filter} placeholder="输入名称或编号筛选" onChange={e=>setFilter(e.target.value)}/></label>
        <label className="text-sm">绑定到<select className={field} disabled={busy} value={target} onChange={e=>setTarget(e.target.value)}>
          <option value="">默认场景 · 供尚未配置的场地使用</option>
          {target && !venue && <option value={target}>{target}</option>}
          {options.map(v=><option key={v.id} value={v.id}>{v.name} · {v.id}</option>)}
        </select></label>
        {catalogError && <p className="text-sm text-amber-800">场地目录暂不可用，可刷新重试。</p>}
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error} <button type="button" onClick={()=>setReload(n=>n+1)} className="underline">重新读取</button></p>}
      {notice && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
      {history?.scope===target ? <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section className="min-w-0 space-y-5">
          <div className="overflow-hidden rounded-xl bg-white shadow-sm">
            {selected ? <iframe key={selected.id} title="场景预览" src={selected.preview} className="aspect-[4/3] w-full border-0 bg-slate-950"/> :
              <div className="grid aspect-video place-content-center gap-2 bg-teal-950 px-5 text-center text-teal-50">
                <h2 className="text-xl">尚未创建场景</h2><p className="text-sm">上传模型和封面后保存，即可在这里预览。</p>
              </div>}
            <div className="flex flex-wrap items-center gap-3 p-4">
              <span className="mr-auto text-sm">{selected ? '预览 V'+selected.version : '新场景'}</span>
              {selected && <a className={button} target="_blank" rel="noreferrer" href={selected.preview}>大屏预览</a>}
              {target && history.liveId && <button disabled={busy} className={button} onClick={()=>change('withdraw')}>撤下</button>}
              {selected && <button className={primary} disabled={busy||selected.id===history.liveId} onClick={()=>change('publish')}>
                {selected.id===history.liveId ? '当前已发布' : '发布 V'+selected.version}</button>}
            </div>
          </div>
          {history.versions.length>0 && <div className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold">版本记录</h2>
            {history.versions.map(v=><button key={v.id} type="button" disabled={busy} aria-pressed={v.id===selected?.id}
              className="flex w-full items-center gap-3 rounded-lg p-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-teal-50"
              onClick={()=>{setSelected(v);setNotice('');setError('');}}>
              <img className="h-10 w-14 rounded object-cover" alt="" src={v.cover}/>
              <span className="min-w-0 flex-1 truncate">V{v.version} · {v.config.name}<small className="block text-slate-500">{v.created ? new Date(v.created).toLocaleString('zh-CN') : '初始导入'}</small></span>
              {history.liveId===v.id && <span className="text-teal-800">已发布</span>}
            </button>)}
          </div>}
        </section>
        <form key={selected?.id ?? target} onSubmit={e=>change('save',e)} className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">{selected?'基于 V'+selected.version+' 创建新版本':'创建首个版本'}</h2>
          <fieldset disabled={busy} className="grid gap-4 text-sm">
            <label>场景名称<input name="name" className={field} required maxLength={140} defaultValue={config?.name??venue?.name}/></label>
            <label>副标题<input name="label" className={field} maxLength={140} defaultValue={config?.label}/></label>
            <label>介绍<textarea name="description" className={field} rows={3} maxLength={4000} defaultValue={config?.description}/></label>
            <p className="text-xs leading-5 text-slate-500">GLB 2.0 请内嵌贴图，每个模型最多 32 MB。替换主模型时，若未上传轻量版，两档均使用新模型。图片支持 JPG、PNG、WebP，每张最多 8 MB。</p>
            {[['standard','主模型'],['light','手机轻量模型'],['cover','横版封面'],['portrait','竖版封面'],['phone','手机封面']].map(([key,title],i)=>
              <label key={key}>{title}{!selected && (i===0||i===2) ? ' *' : '（可选）'}<input type="file" name={key} required={!selected&&(i===0||i===2)}
                className={field+' file:mr-2 file:font-semibold file:text-teal-800'} accept={i<2?'.glb':'image/png,image/jpeg,image/webp'}/></label>)}
            <details><summary className="cursor-pointer font-medium">材质、机位与自动漫游</summary>
              <label className="mt-3 block">背景色<input name="background" className={field+' h-12'} type="color" defaultValue={model?.background??'#ede7db'}/></label>
              <label className="mt-3 block">可调花色材质名称<input className={field} name="flowerMaterial" defaultValue={model?.flowerMaterial}/></label>
              <p className="mt-3 text-xs leading-5 text-slate-500">views 首项是默认机位。五组参数依次填写名称、X、Y、Z、水平角、俯仰角和视野角。角度前两项使用弧度，视野角使用度。tour 为漫游路线。</p>
              <textarea className={field+' font-mono text-xs'} aria-label="相机参数" name="camera" rows={13} defaultValue={JSON.stringify(config?.camera??initialCamera(),null,2)}/>
            </details>
            <button className={primary} disabled={busy}>{busy?'处理中…':'保存新版本'}</button>
          </fieldset>
        </form>
      </div> : !error && <p>正在加载场景…</p>}
    </div>
  </main>;
}
