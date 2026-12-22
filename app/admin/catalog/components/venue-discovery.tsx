'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { publicAsset } from '../../../../utils/public-asset';

const endpoint = publicAsset('/api/admin/discovery');
const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const primary = 'rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40';
const sub = 'border-b-2 px-2 pb-2 text-sm font-medium ';
const views = { coverage: '全国覆盖', hot: '近期热点', runs: '运行记录', sources: '数据来源' } as const;
type View = keyof typeof views;
const stamp = (value?: string | null) => value ? new Date(value).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const day = (value?: string | null) => value ? String(value).slice(0, 10) : '—';
const tagStyle: Record<string, string> = {
  hot: 'bg-neutral-900 text-white', rising: 'bg-neutral-700 text-white', listing: 'bg-slate-200 text-slate-700',
  fresh: 'bg-slate-100 text-slate-600', closed: 'bg-red-100 text-red-800',
};

async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '请求失败');
  return result;
}

export function VenueDiscovery() {
  const [view, setView] = useState<View>('coverage');
  const [data, setData] = useState<any>();
  const [province, setProvince] = useState('');
  const [windowDays, setWindowDays] = useState(30);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>();
  const [version, setVersion] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [runRegion, setRunRegion] = useState('11');

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await request(`${endpoint}?view=overview&window=${windowDays}${province ? '&province=' + province : ''}`, { cache: 'no-store' });
        if (stopped) return;
        setData(result); setError('');
        const active = result.runs?.some((r: any) => ['queued', 'running'].includes(r.state));
        timer = setTimeout(refresh, active ? 3000 : 10000);
      } catch (e) {
        if (!stopped) { setError(e instanceof Error ? e.message : '读取失败'); timer = setTimeout(refresh, 6000); }
      }
    }
    void refresh();
    return () => { stopped = true; clearTimeout(timer); };
  }, [windowDays, province, version]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      await request(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      setMessage('操作已提交');
      setVersion(v => v + 1);
    } catch (e) { setMessage(e instanceof Error ? e.message : '操作失败'); }
    finally { setBusy(false); }
  }, [busy]);

  const openPlace = useCallback(async (id: string) => {
    try { setDetail(await request(`${endpoint}?view=place&id=${id}`)); }
    catch (e) { setMessage(e instanceof Error ? e.message : '详情读取失败'); }
  }, []);

  const plan = data?.plan;
  const budget = data?.budget;
  const preview = data?.preview;
  const coverage = data?.coverage;
  const provinces = coverage?.provinces ?? [];
  const hotPlaces = data?.hot?.places ?? [];
  const runs = data?.runs ?? [];
  const sources = data?.sources ?? [];
  const activeSources = sources.filter((s: any) => !s.disabled).length;

  return <section aria-label="场地发现" className="space-y-5">
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mr-auto">
        <h2 className="text-lg font-semibold">场地发现</h2>
        <p className="mt-1 text-sm text-slate-500">自动发现中国城市与景点，生成可追溯场地候选，人工审核后入库。</p>
      </div>
      {budget && <p className="text-sm text-slate-600">今日配额 · 页面 {budget.pages}/{budget.pageLimit} · 模型 {budget.modelCalls}/{budget.modelLimit}</p>}
      <button className={control} onClick={() => setShowPreview(v => !v)}>预览采集计划</button>
      <select aria-label="试跑地区" className={control} value={runRegion} onChange={e => setRunRegion(e.target.value)}>
        {provinces.map((p: any) => <option key={p.code} value={p.code}>{p.name}</option>)}
      </select>
      <button className={control} disabled={busy} onClick={() => post({ action: 'run', region: runRegion, kind: 'baseline' })}>立即试跑</button>
      {plan?.enabled
        ? <button className={control} disabled={busy} onClick={() => post({ action: 'plan', enabled: false })}>暂停自动采集</button>
        : <button className={primary} disabled={busy} onClick={() => post({ action: 'plan', enabled: true })}>启用自动采集</button>}
    </div>
    {message && <p role="status" className="rounded-lg bg-slate-100 p-3 text-sm text-slate-800">{message}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {showPreview && preview && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
      <p className="font-medium text-slate-900">采集计划预览 · {preview.note}</p>
      <p className="mt-2">触发槽位：{preview.due.length ? preview.due.map((d: any) => `${d.kind} @ ${d.scheduledFor}`).join('；') : '当前无到期槽位'}</p>
      <p>轮转地区：{preview.regions.map((r: any) => r.code).join('、') || '—'} · 可用来源 {preview.activeSources}/{preview.totalSources}</p>
      <p>预估请求 ≤{preview.estimatedPages} 页 · 每日上限 {preview.pageLimit} 页 / {preview.modelLimit} 次模型 / 单次 {preview.cardLimit} 张卡</p>
    </div>}

    <nav aria-label="发现视图" className="flex flex-wrap gap-2 border-b border-slate-200 sm:gap-6">
      {(Object.keys(views) as View[]).map(key => <button key={key} className={sub + (view === key ? 'border-neutral-900 text-neutral-900' : 'border-transparent text-slate-500 hover:text-neutral-800')}
        onClick={() => setView(key)}>{views[key]}</button>)}
      <Link className={sub + 'border-transparent text-slate-500 hover:text-neutral-800'} href="/admin/catalog?review=1&origin=discovery">批次审核 →</Link>
    </nav>

    <div className="flex flex-wrap items-center gap-3">
      <select aria-label="省级地区" className={control} value={province} onChange={e => setProvince(e.target.value)}>
        <option value="">全部地区</option>
        {provinces.map((p: any) => <option key={p.code} value={p.code}>{p.name}</option>)}
      </select>
      {view === 'hot' && <select aria-label="热度窗口" className={control} value={windowDays} onChange={e => setWindowDays(Number(e.target.value))}>
        <option value={7}>最近 7 天</option><option value={30}>最近 30 天</option><option value={90}>最近 90 天</option>
      </select>}
      {coverage && <p className="text-sm text-slate-500">清单 {coverage.version} · 核查 {day(coverage.checkedOn)} · 一级城市 {coverage.totals.tier1} · 二级 {coverage.totals.tier2} · 城市卡 {coverage.totals.cityCards} · 有效景点 {coverage.totals.attractions}</p>}
    </div>

    {view === 'coverage' && <div className="space-y-2">
      {!provinces.length && <p className="rounded-xl bg-white p-10 text-center text-slate-500">地域清单尚未导入。</p>}
      {provinces.length > 0 && provinces.every((p: any) => !p.started) && <p className="rounded-xl bg-white p-6 text-center text-slate-500">尚未发现任何场地卡。启用计划或立即试跑后，这里会显示覆盖进度；空白不等于零热度。</p>}
      {provinces.filter((p: any) => !province || p.code === province).map((p: any) => <div key={p.code} className="rounded-xl border border-slate-200 bg-white">
        <button className="flex w-full flex-wrap items-center gap-3 p-4 text-left hover:bg-slate-50" onClick={() => setExpanded(expanded === p.code ? null : p.code)}>
          <span className="font-medium">{p.name}</span>
          <span className={'rounded-full px-2 py-0.5 text-xs ' + (p.achieved ? 'bg-neutral-900 text-white' : p.started ? 'bg-slate-200 text-slate-700' : 'bg-slate-100 text-slate-500')}>
            {p.achieved ? '基础达标' : p.started ? '已启动' : '未接入'}</span>
          <span className="text-sm text-slate-500">一级 {p.tier1.cities.filter((c: any) => c.cityCard !== 'none').length}/{p.tier1.target} 城市卡</span>
          <span className="ml-auto text-slate-400">{expanded === p.code ? '收起 ▲' : '下钻 ▼'}</span>
        </button>
        {expanded === p.code && <div className="divide-y divide-slate-100 border-t border-slate-100">
          {[...p.tier1.cities, ...p.tier2.cities].map((c: any) => <div key={c.code} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
            <span className="w-28 font-medium">{c.name}</span>
            <span className="text-xs text-slate-400">{c.level === 'prefecture' ? '自治州/盟/地区' : c.level === 'destination' ? '目的地' : c.level === 'county' ? '县域' : '城市'}</span>
            <span className={'rounded px-2 py-0.5 text-xs ' + (c.cityCard === 'approved' ? 'bg-neutral-900 text-white' : c.cityCard === 'pending' ? 'bg-slate-200 text-slate-700' : 'bg-slate-100 text-slate-500')}>
              城市卡 · {c.cityCard === 'approved' ? '已入库' : c.cityCard === 'pending' ? '待审' : '缺'}</span>
            <span className="text-slate-600">景点 {c.attractions.valid}/{c.attractions.target}{c.attractions.gap > 0 && <span className="ml-1 text-amber-700">缺 {c.attractions.gap}</span>}</span>
          </div>)}
        </div>}
      </div>)}
    </div>}

    {view === 'hot' && <div className="space-y-3">
      {!hotPlaces.length && <p className="rounded-xl bg-white p-10 text-center text-slate-500">
        {activeSources === 0 ? '来源未接入：请先在数据来源登记并核实可用来源。' : '暂无窗口内热度证据。空白不等于零热度；没有新证据时显示上次有效时间。'}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {hotPlaces.map((c: any) => <article key={c.placeId} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div><h3 className="font-semibold">{c.name}</h3>
              <p className="text-xs text-slate-500">{c.province ?? ''}{c.city ? ' · ' + c.city : ''} · {c.kind === 'city' ? '城市' : '景点'}</p></div>
            {c.status === 'closed' && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">闭园复核</span>}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {c.tags.listing && <span className={'rounded-full px-2 py-0.5 text-xs ' + tagStyle.listing}>基础名录</span>}
            {c.tags.hot && <span className={'rounded-full px-2 py-0.5 text-xs ' + tagStyle.hot}>近期热门</span>}
            {c.tags.rising && <span className={'rounded-full px-2 py-0.5 text-xs ' + tagStyle.rising}>热度上升</span>}
            {c.tags.fresh && <span className={'rounded-full px-2 py-0.5 text-xs ' + tagStyle.fresh}>新增发现</span>}
            {!c.tags.hot && c.tags.lastValid && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">上次有效 {day(c.tags.lastValid)}</span>}
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {c.tags.hot ? `入选依据 · ${c.tags.method}${c.tags.samples ? '（样本 ' + c.tags.samples + '）' : ''}${c.rank ? ' · 名次 ' + c.rank : ''}` : '暂无热门依据'}
            {c.tags.rising && c.tags.growth?.comparable && ` · 涨幅 ${c.tags.growth.pct}% / 净增 ${c.tags.growth.net} 人次`}
            {c.tags.growth && !c.tags.growth.comparable && ` · 不可比（${c.tags.growth.reason}）`}
          </p>
          <p className="mt-1 text-xs text-slate-400">统计期止 {day(c.periodEnd)} · 独立证据 {c.evidenceCount}</p>
          <div className="mt-auto flex gap-2 pt-3 text-sm">
            <button className={control} onClick={() => openPlace(c.placeId)}>证据详情</button>
            <Link className={control} href={`/admin/catalog?review=1&origin=discovery`}>审核</Link>
          </div>
        </article>)}
      </div>
    </div>}

    {view === 'runs' && <div className="space-y-2">
      {!runs.length && <p className="rounded-xl bg-white p-10 text-center text-slate-500">暂无运行记录。启用计划后按北京时间自动触发。</p>}
      {runs.map((r: any) => <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
        <span className="font-medium">{r.region}</span>
        <span className="text-xs text-slate-400">{r.kind}</span>
        <span className={'rounded-full px-2 py-0.5 text-xs ' + (r.state === 'done' ? 'bg-neutral-900 text-white' : r.state === 'failed' ? 'bg-red-100 text-red-800' : 'bg-slate-200 text-slate-700')}>{r.state}</span>
        <span className="text-slate-600">扫描 {r.summary?.scanned ?? 0} · 证据 {r.summary?.evidence ?? 0} · 新增 {r.summary?.created ?? 0} · 复用 {r.summary?.reused ?? 0} · 更新 {r.summary?.updated ?? 0} · 拦截 {r.summary?.blocked ?? 0} · 失败 {r.summary?.failed ?? 0} · 调用 {r.summary?.calls ?? 0}</span>
        <span className="text-xs text-slate-400">{stamp(r.started_at)} → {stamp(r.finished_at)}</span>
        {r.error && <span className="text-xs text-red-700">{r.error}</span>}
        <span className="ml-auto flex gap-1">
          {['queued', 'running'].includes(r.state) && <button className={control} disabled={busy} onClick={() => post({ action: 'pause', id: r.id })}>暂停</button>}
          {r.state === 'paused' && <button className={control} disabled={busy} onClick={() => post({ action: 'resume', id: r.id })}>恢复</button>}
          {['queued', 'running', 'paused'].includes(r.state) && <button className={control} disabled={busy} onClick={() => post({ action: 'cancel', id: r.id })}>取消</button>}
          {r.state === 'failed' && <button className={control} disabled={busy} onClick={() => post({ action: 'retry', id: r.id })}>重跑</button>}
        </span>
      </div>)}
    </div>}

    {view === 'sources' && <div className="space-y-2">
      {!sources.length && <p className="rounded-xl bg-white p-10 text-center text-slate-500">暂无登记来源。来源须经登记与授权核实后方可采集。</p>}
      {sources.map((s: any) => <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
        <span className="font-medium">{s.title}</span>
        <span className="text-xs text-slate-400">{s.id} · {s.agency}</span>
        <span className="text-xs text-slate-500">{s.region ?? '全国'} · {s.purpose} · {s.parser} v{s.parserVersion}</span>
        <span className="text-xs text-slate-500">间隔 ≥{s.minInterval}s · 最近成功 {stamp(s.lastSuccess)}</span>
        {s.disabled && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">停用 · {s.lastError}</span>}
        {!s.disabled && s.failures > 0 && <span className="text-xs text-amber-700">失败 {s.failures} 次</span>}
        <button className={control + ' ml-auto'} disabled={busy} onClick={() => post({ action: 'source', id: s.id, disable: !s.disabled, reason: '人工切换' })}>{s.disabled ? '启用' : '停用'}</button>
      </div>)}
    </div>}

    {detail && <dialog aria-label="地点证据详情" ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setDetail(undefined)} className="m-auto max-h-[90dvh] w-full max-w-2xl space-y-3 rounded-xl p-5 text-sm backdrop:bg-black/40">
      <h2 className="text-lg font-semibold">{detail.place.name} <span className="text-xs font-normal text-slate-500">{detail.place.kind === 'city' ? '城市' : '景点'} · {detail.place.status}</span></h2>
      <p className="text-slate-600">{detail.place.city ?? ''}{detail.place.county ? ' · ' + detail.place.county : ''} · 别名 {(detail.place.aliases ?? []).join('、') || '无'}</p>
      <p className="text-xs text-slate-500">关联地区：{detail.regions.map((r: any) => `${r.name ?? r.region}(${r.region})`).join('、')}</p>
      {detail.external.length > 0 && <p className="text-xs text-slate-500">来源标识：{detail.external.map((e: any) => `${e.source}:${e.external_id}`).join('、')}</p>}
      {detail.children.length > 0 && <p className="text-xs text-slate-500">子景点：{detail.children.map((c: any) => c.name).join('、')}</p>}
      <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3">
        <p className="font-medium text-slate-900">历次观测与证据</p>
        {detail.evidence.map((e: any) => <div key={e.id} className="border-b border-slate-200 pb-2 text-xs last:border-0">
          <p className="text-slate-700">{e.kind}{e.stage ? ' · ' + e.stage : ''}{e.rank ? ' · 名次 ' + e.rank : ''}{e.value != null ? ` · ${e.value}${e.unit ?? ''}` : ''}</p>
          <p className="text-slate-500">统计期 {day(e.period_start)} ~ {day(e.period_end)} · 发布 {day(e.published_on)} · 采集 {stamp(e.fetched_at)} · {e.agency ?? ''} {e.scope ?? ''}</p>
          <p className="break-words text-slate-600">摘录：{e.excerpt}</p>
          <a className="text-neutral-800 underline" href={e.url} target="_blank" rel="noreferrer">{e.url}</a>
        </div>)}
        {!detail.evidence.length && <p className="text-slate-500">暂无证据。</p>}
      </div>
      {detail.drafts.length > 0 && <div className="space-y-2 rounded-lg bg-slate-50 p-3">
        <p className="font-medium text-slate-900">审核记录与更新对照</p>
        {detail.drafts.map((d: any) => <div key={d.key} className="text-xs">
          <p className="text-slate-700">{d.name} · {d.status}{d.product_id ? ' · 商品 ' + d.product_id : ''}</p>
          {d.metadata?.update && <p className="text-slate-600">更新对照：{d.metadata.update.before.name} → {d.metadata.update.after.name}（{d.metadata.update.fields.join('、')}）</p>}
        </div>)}
      </div>}
      <button className={control} onClick={() => setDetail(undefined)}>关闭</button>
    </dialog>}
  </section>;
}