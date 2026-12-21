'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { publicAsset } from '../../../../utils/public-asset';
import { sections } from '../../../../utils/design-sections';

const statuses = { pending: '待审核', approved: '已入库', rejected: '已驳回' };
type Status = keyof typeof statuses;
export type Draft = {
  metadata?: { description:string; keywords:string[]; sources:{title:string;url:string}[]; reason:string; kind:string };
  category: string; key: string; name: string; request_text: string; mentions: number;
  updated_at: string; status: Status; reviewed_at: string | null; product_id: string | null;
};
const endpoint = publicAsset('/api/admin/catalog');
const categoryName = (category: string) => sections.find(s => s.category === category)?.title.slice(2);
const control = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm';
const tab = 'border-b-2 px-2 pb-3 text-sm font-medium ';
const active = 'border-teal-800 text-teal-900';
const inactive = 'border-transparent text-slate-500 hover:text-teal-800';

export default function InspirationDrafts({ review, open, reload, notice }: {
  review: boolean; open: (row: Draft) => void; reload: number; notice: string;
}) {
  const [rows, setRows] = useState<Draft[]>([]);
  const [status, setStatus] = useState<Status>('pending');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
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

  const filtered = rows.filter(row => (!category || row.category === category) &&
    (row.name + ' ' + row.request_text).toLowerCase().includes(query.trim().toLowerCase()));
  const visible = filtered.filter(row => row.status === status);
  return <>
    <nav aria-label="管理导航" className="flex gap-6 border-b border-slate-200">
      <Link href="/admin/catalog" className={tab + (!review ? active : inactive)}>商品与风格</Link>
      <Link href="/admin/catalog?review=1" className={tab + (review ? active : inactive)}>灵感审核
        <span className="ml-2 rounded-full bg-teal-900 px-2 py-0.5 text-xs text-white">{rows.filter(r => r.status === 'pending').length}</span>
      </Link>
    </nav>
    {failed && <p role="alert">灵感读取失败，请检查登录状态。系统会自动重试。</p>}
    {review && <section aria-label="灵感审核" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex gap-1 rounded-xl bg-slate-200/60 p-1">
          {(Object.keys(statuses) as Status[]).map(key => <button key={key} aria-pressed={key === status}
            className={'rounded-lg px-2 py-2 text-sm sm:px-4 ' + (key === status ? 'bg-white font-medium text-teal-900 shadow-sm' : 'text-slate-600')}
            onClick={() => { setStatus(key); setMessage(''); }}>{statuses[key]} {filtered.filter(row => row.status === key).length}</button>)}
        </div>
        <select aria-label="筛选板块" className={control} value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">全部板块</option>
          {sections.map(s => <option key={s.id} value={s.category}>{categoryName(s.category)}</option>)}
        </select>
        <input type="search" placeholder="搜索商品或用户原话" className={control + ' min-w-0 max-w-full'} value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {!visible.length && !failed && <p className="rounded-xl bg-white p-10 text-center text-slate-500">{loaded ? '暂无符合条件的记录' : '正在读取灵感…'}</p>}
      {visible.map(row => <article key={row.category + ':' + row.key} className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-md bg-teal-50 px-2 py-1 text-xs text-teal-800">{categoryName(row.category)}</span>
          <h2 className="min-w-0 break-words text-lg font-semibold">{row.name}</h2>
          <span className="ml-auto text-xs text-slate-500">{row.mentions} 次提及</span>
        </div>
        <div className="my-4 border-l-2 border-slate-200 pl-3 text-sm text-slate-600">
          <p className="mb-1 text-xs text-slate-500">用户原话</p>
          <p className="whitespace-pre-wrap break-words">{row.request_text}</p>
        </div>
        {row.metadata && <div className="mb-4 space-y-2 text-sm">
          <p className="text-teal-800">{row.metadata.kind === 'web' ? '联网灵感' : '创意示意'} · {row.metadata.keywords.join(' / ')}</p>
          <p>{row.metadata.description}</p>
          <p className="text-slate-500">{row.metadata.reason}</p>
          {row.metadata.sources.map(s => <a key={s.url} className="block text-teal-800 underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
        </div>}
        <footer className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
          <span className="mr-auto text-xs text-slate-500">{row.reviewed_at ? statuses[row.status] : '最近提交'} · {new Date(row.reviewed_at ?? row.updated_at).toLocaleString('zh-CN')}</span>
          {status === 'pending' && <>
            <button className={control + ' text-red-700'} onClick={() => reject(row)}>驳回</button>
            <button className="rounded-lg bg-teal-900 px-5 py-2 text-sm text-white hover:bg-teal-800" onClick={() => open(row)}>审核</button>
          </>}
        </footer>
      </article>)}
    </section>}
  </>;
}
