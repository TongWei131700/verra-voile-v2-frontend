'use client';

import Link from 'next/link';
import InspirationDrafts, { type Draft } from './inspiration-drafts';
import { useEffect, useState, type FormEvent } from 'react';
import type { CatalogDocument } from '../../../../server/catalog-admin';
import { sections } from '../../../../utils/design-sections';
import { publicAsset } from '../../../../utils/public-asset';

type Kind = 'products' | 'styles';
type Item = CatalogDocument[Kind][number];
const endpoint = publicAsset('/api/admin/catalog');
const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const primary = 'rounded-lg bg-teal-900 px-4 py-2 text-white disabled:opacity-50';

async function request(url: string, options: RequestInit) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export default function CatalogEditor({ review, generate, discovery, enabled, focus, batch, productId, initialCategory, initialOrigin }: {
  review: boolean; generate: boolean; discovery: boolean; enabled: boolean; focus?: string; batch?: string; productId?: string; initialCategory?: string; initialOrigin?: string;
}) {
  const [draft, setDraft] = useState<Draft>();
  const [category, setCategory] = useState(sections.find(s=>s.category===initialCategory)?.category ?? 'venue');
  const [kind, setKind] = useState<Kind>('products');
  const [query, setQuery] = useState(productId ?? '');
  const [data, setData] = useState<CatalogDocument>();
  const [editing, setEditing] = useState<Item | 'new'>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState('');
  const [limit, setLimit] = useState(50);
  const product = kind === 'products';
  const label = product ? '商品' : '风格';
  const item = editing === 'new' ? undefined : editing;

  useEffect(() => {
    if (review && (!editing || !category)) return;
    const controller = new AbortController();
    request(endpoint + '?catalog=' + category, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [category, reload, review, !!editing && review]);

  function refresh() {
    setError('');
    setData(undefined);
    setReload(value => value + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    const remove = form.get('operation') === 'delete';
    if (remove && !confirm('确定删除「' + item?.name + '」？保存后前台将不再展示该' + label + '。')) return;
    setBusy(true);
    setError('');
    try {
      await request(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(form), styles: form.getAll('styles'),
          action: review ? 'review' : 'catalog', category: draft?.category ?? category, targetCategory: category, kind,
          decision: 'approve', key: draft?.key, mentions: draft?.mentions, revision: data?.revision,
          operation: remove ? 'delete' : item ? 'update' : 'create' }),
      });
      setEditing(undefined);
      setNotice(review ? '已通过并入库，可在商品库中查看' : remove ? '已删除' : '已保存，前台刷新后可见');
      if (!item) setQuery('');
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存失败');
    } finally { setBusy(false); }
  }

  const names = new Map(data?.styles.map(style => [style.id, style.name]));
  const rows = (data?.[kind] ?? []).map(row => ({
    row, info: 'styles' in row ? row.styles.map(id => names.get(id)).join(' · ') :
      data?.groups.find(group => group.key === row.group)?.title,
  })).filter(({row,info}) => [row.name,row.id,info,'local' in row ? row.local : row.english]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()));

  function field(key: string, title: string, required = false) {
    return <label className="grid gap-1">{title}
      <input className={control} name={key} required={required} readOnly={key === 'id' && !!item}
        defaultValue={item ? Reflect.get(item, key) : review && key === 'name' ? draft?.name :
          review && key === 'image' && !draft?.metadata?.illustrative && draft?.metadata?.image?.startsWith('https://') ? draft.metadata.image : ''} />
    </label>;
  }

  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-10">
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">商品与风格管理</h1>
        <Link href="/admin/scenes" className={control + " ml-auto mr-2"}>三维场景</Link>
        <button className={control} onClick={async () => {
          try {
            await request(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
            window.location.reload();
          } catch { setError('退出失败，请重试'); }
        }}>退出登录</button>
      </header>
      {process.env.NODE_ENV === 'development' && <InspirationDrafts review={review} generate={generate} discovery={discovery} enabled={enabled} batch={batch} focus={focus} reload={reload} notice={notice} initialOrigin={initialOrigin}
        open={row => {
          setDraft(row); setCategory(row.suggested_category ?? ''); setEditing('new'); setNotice(''); refresh();
        }} />}

      {!review && !discovery && <>
      <div className="flex flex-wrap gap-2">
        <select aria-label="板块" className={control} value={category} onChange={e => {
          setCategory(e.target.value); setQuery(''); setNotice(''); setLimit(50); refresh();
        }}>{sections.map(section => <option key={section.category} value={section.category}>
          {section.title.replace(/^设计/,'')}</option>)}</select>
        {(['products','styles'] as const).map(key => <button key={key} className={kind === key ? primary : control}
          onClick={() => { setKind(key); setQuery(''); setNotice(''); setLimit(50); }}>
          {key === 'products' ? '商品' : '风格'} {data?.[key].length}</button>)}
        <input type="search" className={control + ' min-w-0 flex-1'} placeholder="搜索名称、标识或风格"
          value={query} onChange={e => setQuery(e.target.value)} />
        <button className={primary} disabled={!data} onClick={() => { setEditing('new'); setNotice(''); }}>新增{label}</button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {!editing && error && <p role="alert">{error} <button className={control} onClick={refresh}>重新加载</button></p>}
      {!data && !error && <p>正在读取目录…</p>}
      {data && <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm">
        <p className="p-4 text-sm text-slate-500">共 {rows.length} 项</p>
        {rows.slice(0,limit).map(({row,info}) => <button key={row.id} className="flex w-full items-center gap-4 p-4 text-left hover:bg-teal-50"
          onClick={() => { setEditing(row); setNotice(''); }}>
          <span className="min-w-0 flex-1 break-words">{row.name}<small className="block text-slate-500">{row.id}</small></span>
          <span className="w-1/3 text-sm">{info}</span><span className="text-teal-800">编辑</span>
        </button>)}
        {rows.length > limit && <button className={control} onClick={() => setLimit(limit + 50)}>显示更多</button>}
      </div>}
      </>}
      {editing && (review || data) && <dialog ref={node => { if (node && !node.open) node.showModal(); }}
        onCancel={e => { e.preventDefault(); if (!busy) { setEditing(undefined); setError(''); } }}
        className="m-auto max-h-[90dvh] w-full max-w-xl rounded-xl p-6 backdrop:bg-black/40">
        <form onSubmit={save} className="grid gap-4 text-sm">
          {review && draft ? <>
            <h2 className="text-xl font-semibold">审核商品 · {draft.name}</h2>
            <p>生成来源 · {sections.find(s => s.category === draft.category)?.title.slice(2) || '后台制卡'}　建议 · {sections.find(s => s.category === draft.suggested_category)?.title.slice(2) || '待分类'}</p>
            {draft.batch_id && <div className="rounded-lg bg-teal-50 p-3 text-teal-900">
              {draft.metadata?.warning && <p>{draft.metadata.warning}</p>}
              {draft.metadata?.inputKind==='image' && !draft.expired && <img alt="截图原件" className="mb-2 max-h-52 w-full object-contain" src={publicAsset(`/api/admin/card-batches?image=${draft.key}&full=1`)}/>}
              {draft.metadata?.description}
            </div>}
            <label className="grid gap-1">入库板块
              <select required className={control} value={category} disabled={busy} onChange={e => {
                setData(undefined); setError(''); setCategory(e.target.value);
              }}>
                <option value="">请选择入库板块</option>
                {sections.map(section => <option key={section.id} value={section.category}>{section.title.slice(2)}</option>)}
              </select>
            </label>
            <div className="rounded-lg bg-slate-50 p-3 text-slate-600">
              <p className="mb-1 text-xs">{draft.batch_id || draft.discovery_run ? '素材证据' : '用户原话'} · 仅供审核</p><p className="break-words">{draft.request_text}</p>
            </div>
            <p className="text-teal-900">请核对名称，填写 HTTPS 封面网址。通过后商品将进入前台目录。</p>
          </> : <>
            <h2 className="text-xl">{item ? '编辑' : '新增'}{label}</h2>
            {field('id','唯一标识（字母、数字、下划线或短横线）',true)}
          </>}
          {field('name','名称',true)}
          {product && category==='venue' && item && <Link href={{pathname:'/admin/scenes',query:{venue:item.id}}} className="text-teal-800 underline">管理此场地的三维场景 →</Link>}
          {product ? <>
            {field('local','外文名')}{field('country','国家')}{field('image','封面图片网址（HTTPS）',true)}
            <label className="grid gap-1">简介<textarea className={control} name="description"
              defaultValue={item && 'description' in item ? item.description : draft?.metadata?.description ?? ''} /></label>
            <fieldset key={category}><legend className="mb-2">所属风格（可多选）</legend>
              {review && category && !data && !error && <p role="status">加载风格中…</p>}
              {data?.styles.map(style => <label className="mr-4 inline-flex items-center gap-1 py-1" key={style.id}>
                <input type="checkbox" name="styles" value={style.id}
                  defaultChecked={draft ? category===draft.suggested_category && draft.metadata?.styles?.some(s=>s.id===style.id) : item && 'styles' in item && item.styles.includes(style.id)} />{style.name}</label>)}
            </fieldset>
          </> : <>
            {field('english','英文名称')}
            <label className="grid gap-1">分组<select className={control} name="group" defaultValue={item && 'group' in item ? item.group : undefined}>
              {data?.groups.map(group => <option key={group.key} value={group.key}>{group.title}</option>)}
            </select></label>
          </>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <footer className="flex gap-3">
            <button className={primary} disabled={busy || !data || !category}>{review ? '确认入库' + (category ? ' · ' + sections.find(s => s.category === category)?.title.slice(2) : '') : '保存'}</button>
            <button className={control} type="button" disabled={busy} onClick={() => { setEditing(undefined); setError(''); }}>取消</button>
            {item && <button className="ml-auto text-red-700" name="operation" value="delete" formNoValidate disabled={busy}>删除</button>}
          </footer>
        </form>
      </dialog>}
    </div>
  </main>;
}
