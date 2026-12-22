'use client';

import { InspirationPreview } from '../../../components/inspiration-preview';
import { assignment, filterDrafts } from '../../../../utils/filter-drafts';
import { CardGenerator, kinds } from './card-generator';
import { VenueDiscovery } from './venue-discovery';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { publicAsset } from '../../../../utils/public-asset';
import { sections } from '../../../../utils/design-sections';

const statuses = { pending: '待审核', approved: '已入库', rejected: '已驳回' };
type Status = keyof typeof statuses;
export type Draft = {
  batch_id?: string; discovery_run?: string | null; discovery_place?: string | null; expired?: boolean;
  suggested_category: string | null; approved_category: string | null;
  metadata?: { inputKind?: keyof typeof kinds | 'discovery'; warning?: string; styles?: {id:string;name:string}[]; image?: string; illustrative?: boolean; description:string; keywords:string[]; sources:{title:string;url:string}[]; reason:string; kind:string; update?: {productId:string;before:{name:string;local?:string};after:{name:string;city?:string};fields:string[]} };
  category: string; key: string; name: string; request_text: string; mentions: number;
  updated_at: string; status: Status; reviewed_at: string | null; product_id: string | null;
};
const draftId = (row: Draft) => JSON.stringify([row.category, row.key, row.mentions]);
const endpoint = publicAsset('/api/admin/catalog');
const categoryName = (category: string) => category==='admin'?'后台制卡':sections.find(s => s.category === category)?.title.slice(2);
const control = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm';
const tab = 'border-b-2 px-2 pb-3 text-sm font-medium ';
const active = 'border-teal-800 text-teal-900';
const inactive = 'border-transparent text-slate-500 hover:text-teal-800';

export default function InspirationDrafts({ review, open, reload, notice, generate, discovery, enabled, batch, focus, initialOrigin }: {
  generate:boolean; discovery:boolean; enabled:boolean; batch?:string; focus?:string; initialOrigin?:string;
  review: boolean; open: (row: Draft) => void; reload: number; notice: string;
}) {
  const discoveryEnabled = process.env.NODE_ENV === 'development' && process.env.VENUE_DISCOVERY_ENABLED !== 'false';
  const [batchId,setBatchId]=useState(batch||'');
  const [runId,setRunId]=useState('');
  const [origin,setOrigin]=useState(initialOrigin||(batch?'admin':''));
  const [rows, setRows] = useState<Draft[]>([]);
  const [status, setStatus] = useState<Status>('pending');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState('');
  const [popular, setPopular] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);
  const [detail, setDetail] = useState<Draft>();
  const [query, setQuery] = useState('');
  useEffect(() => setSelected([]), [status, category, source, query, origin, batchId, runId]);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch(endpoint + '?inspirations=1', { cache: 'no-store', signal: controller.signal });
        if (!res.ok) throw new Error();
        const result = await res.json();
        if (!controller.signal.aborted) {
          setRows(result); setFailed(false); setLoaded(true);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally { busy = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 3000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload, version]);
  useEffect(() => { setMessage(notice); }, [notice, reload]);

  async function reject(row: Draft) {
    if (!confirm('驳回「' + row.name + '」？记录会保留在已驳回列表。')) return;
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'review', decision: 'reject', category: row.category, key: row.key, mentions: row.mentions }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setMessage('已驳回「' + row.name + '」');
    } catch (error) { setMessage(error instanceof Error ? error.message : '驳回失败'); }
    setVersion(value => value + 1);
  }

  async function removeBatch(batch: Draft[], clear: boolean) {
    const label = clear ? '清空当前筛选范围内的全部待审核记录' : '驳回所选记录';
    if (!batch.length || processing || !confirm(label + '？共 ' + batch.length + ' 条，将移至已驳回。已入库商品不受影响。')) return;
    setProcessing(true);
    try {
      const items = batch.map(({category,key,mentions}) => ({category,key,mentions}));
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rejectDrafts', items }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage('已将 ' + result.count + ' 条记录移至已驳回');
      setSelected([]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '批量操作失败');
    } finally {
      setProcessing(false);
      setVersion(v => v + 1);
    }
  }

  const matchesFocus=(row:Draft)=>JSON.stringify([row.category,row.key])===focus;
  const originOf=(row:Draft)=>row.discovery_run?'discovery':row.batch_id?'admin':'user';
  const scoped=rows.filter(row=>(!batchId || row.batch_id===batchId) && (!runId || row.discovery_run===runId) &&
    (!origin || originOf(row)===origin) && (!focus || matchesFocus(row)));
  const matching = filterDrafts(scoped, source, query, '', popular);
  const current = matching.filter(row => row.status === status);
  const filtered = matching.filter(row => !category || assignment(row) === category);
  const preview = (row: Draft, large = false) => {
    const image=row.metadata?.inputKind==='image' && !row.expired
      ? publicAsset(`/api/admin/card-batches?image=${row.key}${large?'&full=1':''}`) : undefined;
    return <InspirationPreview large={large}
      card={{name:row.name,category:row.batch_id?row.suggested_category||'':row.category,
        screenshot:!!image,image:image||row.metadata?.image,illustrative:image?false:row.metadata?.illustrative}} />;
  };
  const visible = generate ? (batchId?matching:[]) : focus?matching:filtered.filter(row => row.status === status);
  const checked = visible.filter(row => selected.includes(draftId(row)));
  return <>
    <nav aria-label="管理导航" className="flex flex-wrap gap-2 sm:gap-6 border-b border-slate-200">
      <Link href="/admin/catalog" className={tab + (!review ? active : inactive)}>商品与风格</Link>
      <Link href="/admin/catalog?review=1" className={tab + (review && !generate ? active : inactive)}>灵感审核
        <span className="ml-2 rounded-full bg-teal-900 px-2 py-0.5 text-xs text-white">{rows.filter(r => r.status === 'pending').length}</span>
      </Link>
      {enabled && <Link href="/admin/catalog?tab=generate" className={tab + (generate ? active : inactive)}>智能制卡</Link>}
      {discoveryEnabled && <Link href="/admin/catalog?tab=discovery" className={tab + (discovery ? active : inactive)}>场地发现</Link>}
    </nav>
    {generate && <CardGenerator batch={batchId} choose={setBatchId}/>}
    {discovery && <VenueDiscovery/>}
    {failed && <p role="alert">灵感读取失败，请检查登录状态。系统会自动重试。</p>}
    {review && <section aria-label="灵感审核" className="space-y-4">
      {!generate && (batchId || focus) && <Link className="text-sm text-teal-800" href="/admin/catalog?review=1">← 返回全部审核记录</Link>}
      {!generate && !focus && <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex gap-1 rounded-xl bg-slate-200/60 p-1">
          {(Object.keys(statuses) as Status[]).map(key => <button key={key} aria-pressed={key === status}
            className={'rounded-lg px-2 py-2 text-sm sm:px-4 ' + (key === status ? 'bg-white font-medium text-teal-900 shadow-sm' : 'text-slate-600')}
            onClick={() => { setStatus(key); setMessage(''); }}>{statuses[key]} {filtered.filter(row => row.status === key).length}</button>)}
        </div>
        <select aria-label="来源类型" className={control} value={origin} onChange={e=>{setOrigin(e.target.value);setSource('');setBatchId('');setRunId('');}}>
          <option value="">全部类型</option><option value="user">用户灵感</option><option value="admin">后台制卡</option><option value="discovery">自动采集</option>
        </select>
        {origin==='admin'?<select aria-label="制卡批次" className={control} value={batchId} onChange={e=>setBatchId(e.target.value)}>
          <option value="">全部批次</option>
          {[...new Set(rows.flatMap(r=>r.batch_id?[r.batch_id]:[]))].map(id=><option key={id} value={id}>
            {new Date(rows.find(r=>r.batch_id===id)!.updated_at).toLocaleString('zh-CN')} · {id.slice(0,6)}</option>)}
        </select>:origin==='discovery'?<select aria-label="发现运行" className={control} value={runId} onChange={e=>setRunId(e.target.value)}>
          <option value="">全部运行</option>
          {[...new Set(rows.flatMap(r=>r.discovery_run?[r.discovery_run]:[]))].map(id=><option key={id} value={id}>
            {new Date(rows.find(r=>r.discovery_run===id)!.updated_at).toLocaleString('zh-CN')} · {id.slice(0,6)}</option>)}
        </select>:<select aria-label="生成来源"  className={control} value={source} onChange={e => setSource(e.target.value)}>
          <option value="">全部来源</option>
          {sections.map(s => <option key={s.id} value={s.category}>{categoryName(s.category)}</option>)}
        </select>}
        <select aria-label="排序" className={control} value={popular ? 'popular' : 'recent'} onChange={e => setPopular(e.target.value === 'popular')}>
          <option value="recent">最近提交</option><option value="popular">提及最多</option>
        </select>
        <input type="search"  placeholder="搜索商品或用户原话" className={control + ' min-w-0 max-w-full'} value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      <nav aria-label="入库板块" className="flex flex-wrap gap-1 border-b border-slate-200 pb-3">
        {['', ...sections.map(s => s.category), 'unknown'].map(key =>
          <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}
            className="rounded-full px-3 py-1.5 text-sm text-slate-600 aria-pressed:bg-teal-900 aria-pressed:text-white">
            {key ? categoryName(key) || '待分类' : '全部'} <span className="text-xs opacity-80">{current.filter(r => !key || assignment(r) === key).length}</span>
          </button>)}
      </nav>
      {status === 'pending' && visible.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="mr-auto flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-teal-900" disabled={processing}
            ref={node => { if (node) node.indeterminate = checked.length > 0 && checked.length < visible.length; }}
            checked={checked.length === visible.length}
            onChange={event => setSelected(event.target.checked ? visible.map(draftId) : [])} />
          全选 {checked.length}/{visible.length}
        </label>
        <button className={control + ' disabled:opacity-50'} disabled={processing || !checked.length}
          onClick={() => removeBatch(checked,false)}>驳回所选</button>
        <button className={control + ' text-red-700'} disabled={processing}
          onClick={() => removeBatch(visible,true)}>一键清空{source || query || category || origin || batchId ? '筛选结果' : '全部'}</button>
      </div>}
      </>}
      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {!generate && !visible.length && !failed && <p className="rounded-xl bg-white p-10 text-center text-slate-500">{loaded ? '暂无符合条件的记录' : '正在读取灵感…'}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-4">
        {visible.map(row => <article key={row.category + ':' + row.key}
          className={'relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-sm ' +
            (status === 'pending' && selected.includes(draftId(row)) ? 'ring-2 ring-teal-800' : 'ring-1 ring-slate-200')}>
          {!generate && !focus && status === 'pending' && <label className="absolute top-1 left-1 z-10 grid size-8 cursor-pointer place-items-center rounded-lg bg-white/95 shadow-sm">
            <input type="checkbox" aria-label={'选择' + row.name} className="size-4 accent-teal-900"
              disabled={processing} checked={selected.includes(draftId(row))}
              onChange={event => {
                const id = draftId(row);
                const add = event.target.checked;
                setSelected(prev => add ? [...prev,id] : prev.filter(key => key !== id));
              }} />
          </label>}
          <button aria-haspopup="dialog" className="relative w-full hover:bg-slate-50" onClick={() => setDetail(row)}>
            {preview(row)}
            <span className="absolute top-2 right-2 rounded-full bg-white/95 px-2 py-1 text-xs text-slate-700 shadow-sm">{row.metadata?.inputKind==='discovery'?'自动采集':row.metadata?.inputKind?kinds[row.metadata.inputKind]:'提及 '+row.mentions+' 次'}</span>
          </button>
          <div className="mx-3 flex-1 space-y-1 border-t border-slate-100 py-2 text-xs text-slate-500">
            <p>来源 · {row.discovery_run?'自动采集':categoryName(row.category)}</p>
            <p className="font-medium text-teal-800">建议 · {categoryName(row.suggested_category || '') || '待分类'}
              {!row.batch_id && row.suggested_category && row.suggested_category !== row.category && <span className="ml-1 text-amber-800">跨板块</span>}</p>
            {row.batch_id && <>
              <p>{row.metadata?.styles?.map(s=>s.name).join(' · ')||'风格待选'}</p>
              {!row.metadata?.image && <p>入库前需补封面</p>}
              {row.metadata?.warning && <p className="text-amber-800">{row.metadata.warning}</p>}
              {row.expired && <p>原件已过期</p>}
            </>}
            {row.status!=='pending' && <p>{statuses[row.status]}</p>}
            {row.approved_category && <p>已入库 · {categoryName(row.approved_category)}</p>}
          </div>
          {row.status === 'pending' && <footer className="flex gap-2 px-3 pb-3 text-sm">
            <button className="flex-1 rounded-lg border border-slate-200 py-2 text-red-700" onClick={() => reject(row)}>驳回</button>
            <button className="flex-1 rounded-lg bg-teal-900 py-2 text-white hover:bg-teal-800" onClick={() => open(row)}>审核</button>
          </footer>}
        </article>)}
      </div>
      {detail && <dialog aria-label="灵感详情" ref={node => { if (node && !node.open) node.showModal(); }}
        onClose={() => setDetail(undefined)} className="m-auto max-h-[90dvh] w-full max-w-lg space-y-3 rounded-xl p-5 text-sm backdrop:bg-black/40">
        {preview(detail,true)}
        <p className="text-slate-500">最近提交 · {new Date(detail.updated_at).toLocaleString('zh-CN')}</p>
        <p className="break-words rounded-lg bg-slate-50 p-3">{detail.batch_id?'素材证据':'用户原话'} · {detail.request_text}</p>
        <p className="text-teal-800">{detail.metadata?.keywords?.join(' / ')}</p>
        <p>{detail.metadata?.description}</p><p>{detail.metadata?.reason}</p>
        {detail.metadata?.sources?.map(s => <a key={s.url} className="block text-teal-800 underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
        <button className={control} onClick={() => setDetail(undefined)}>关闭</button>
      </dialog>}
    </section>}
  </>;
}
