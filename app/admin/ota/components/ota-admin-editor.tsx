'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { configurationFields, venueFields, blankValue, type AdminDocument, type AdminValue, type Field } from '../../../../utils/ota-admin-fields';
import { publicAsset } from '../../../../utils/public-asset';

const endpoint = publicAsset('/api/admin/ota');
const fieldClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-2 focus:outline-indigo-100';
const secondary = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100 disabled:opacity-40';
const primary = 'rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50';

async function request<T>(path = '', body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(endpoint + path, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '后台请求失败');
  return result as T;
}

function description(value: AdminValue, fallback: string) {
  if (typeof value === 'string') return value || fallback;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
  const label = value.name || value.title || value.alt || value.url;
  return typeof label === 'string' ? label : fallback;
}

function FieldEditor({ field, value, change }: { field: Field; value: AdminValue; change: (value: AdminValue) => void }) {
  if (field.kind === 'group') {
    const record = value as Record<string, AdminValue>;
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Object.entries(field.fields!).map(([key, child]) => (
          <div key={key} className={['group', 'list', 'paragraph'].includes(child.kind) ? 'md:col-span-2' : undefined}>
            {child.kind === 'group' && <h3 className="mb-2 text-sm font-semibold">{child.label}</h3>}
            <FieldEditor field={child} value={record[key]} change={next => change({ ...record, [key]: next })} />
          </div>
        ))}
      </div>
    );
  }
  if (field.kind === 'list') {
    const items = value as AdminValue[];
    const item = field.item!;
    function move(index: number, direction: -1 | 1) {
      const next = items.slice();
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      change(next);
    }
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{field.label} <span className="text-sm font-normal text-slate-500">{items.length} 项</span></h3>
          <button type="button" className={secondary} onClick={() => change([...items, blankValue(item)])}>新增{item.label}</button>
        </div>
        <div className="space-y-2">
          {items.map((entry, index) => (
            <details key={index} className="rounded-lg border border-slate-200 bg-white">
              <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium">
                {index + 1}. {description(entry, item.label).slice(0, 90)}
              </summary>
              <div className="space-y-3 border-t border-slate-200 p-3">
                <FieldEditor field={item} value={entry} change={next => change(items.map((original, position) => position === index ? next : original))} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={secondary} disabled={index === 0} onClick={() => move(index, -1)}>上移</button>
                  <button type="button" className={secondary} disabled={index === items.length - 1} onClick={() => move(index, 1)}>下移</button>
                  <button type="button" className={secondary} disabled={items.length === 1} onClick={() => change(items.filter((_, position) => position !== index))}>删除</button>
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>
    );
  }
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{field.label}</span>
      {field.kind === 'paragraph' ? (
        <textarea rows={4} className={fieldClass} value={String(value ?? '')} onChange={event => change(event.target.value)} />
      ) : (
        <input className={fieldClass} type={field.kind === 'integer' ? 'number' : 'text'} value={typeof value === 'number' ? value : String(value ?? '')}
          onChange={event => change(field.kind === 'integer' ? (event.target.valueAsNumber || 0) : event.target.value)} />
      )}
    </label>
  );
}

export default function OtaAdminEditor({ configured, loggedIn }: { configured: boolean; loggedIn: boolean }) {
  const [password, setPassword] = useState('');
  const [venues, setVenues] = useState<{ slug: string; name: string }[]>([]);
  const [selection, setSelection] = useState('configuration');
  const [current, setCurrent] = useState<AdminDocument | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!loggedIn) return;
    const controller = new AbortController();
    request<typeof venues>('', undefined, controller.signal).then(setVenues).catch(error => {
      if (!controller.signal.aborted) setMessage({ text: error.message, error: true });
    });
    return () => controller.abort();
  }, [loggedIn]);

  useEffect(() => {
    if (!loggedIn) return;
    const controller = new AbortController();
    request<AdminDocument>('?key=' + encodeURIComponent(selection), undefined, controller.signal)
      .then(result => { if (!controller.signal.aborted) setCurrent(result); })
      .catch(error => { if (!controller.signal.aborted) setMessage({ text: error.message, error: true }); });
    return () => controller.abort();
  }, [loggedIn, selection, reload]);

  function open(key: string) {
    if (dirty && !window.confirm('当前更改尚未保存，继续并放弃修改？')) return;
    setCurrent(null);
    setDirty(false);
    setMessage(null);
    if (key === selection) setReload(value => value + 1);
    else setSelection(key);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      if (!loggedIn) {
        await request('', { action: 'login', password });
        window.location.reload();
        return;
      }
      if (!current) return;
      const updated = await request<AdminDocument>('', { action: 'save', key: current.key, revision: current.revision, data: current.data });
      setCurrent(updated);
      setDirty(false);
      if (updated.key !== 'configuration') {
        const { name } = updated.data as { name: string };
        setVenues(items => items.map(venue => venue.slug === updated.key ? { ...venue, name } : venue));
      }
      setMessage({ text: '已保存。OTA 接口下次读取时会返回更新后的数据。' });
    } catch (error) {
      setMessage({ text: (error as Error).message, error: true });
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    if (dirty && !window.confirm('退出将放弃未保存的改动，继续？')) return;
    try {
      await request('', { action: 'logout' });
      window.location.reload();
    } catch (error) {
      setMessage({ text: (error as Error).message, error: true });
    }
  }

  const active = current?.key === selection ? current : null;
  return (
    <main className="min-h-dvh bg-[#f3f5fa] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <h1 className="text-xl font-semibold">OTA 数据管理</h1>
          {loggedIn && <button type="button" className={secondary} disabled={pending} onClick={logout}>退出登录</button>}
        </div>
      </header>
      {!loggedIn ? (
        <form className="mx-auto mt-10 max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6" onSubmit={submit}>
          {!configured ? <p>管理员登录尚未配置。</p> : (
            <>
              <label className="block space-y-2 text-sm font-medium">
                <span>管理员密码</span>
                <input type="password" autoComplete="current-password" className={fieldClass} required value={password} onChange={event => setPassword(event.target.value)} />
              </label>
              <button type="submit" className={primary} disabled={pending}>登录</button>
            </>
          )}
          {message && <p role="alert" className="text-sm text-red-700">{message.text}</p>}
        </form>
      ) : (
        <div className="mx-auto grid max-w-7xl gap-5 px-5 py-6 md:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label="可编辑数据" className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:sticky md:top-4">
            <button type="button" className={'w-full text-left ' + secondary} aria-current={selection === 'configuration' ? 'true' : undefined}
              disabled={pending} onClick={() => open('configuration')}>配置模块与卡片</button>
            <label className="block space-y-1.5 text-sm font-medium">
              <span>场地详情</span>
              <select className={fieldClass} value={selection === 'configuration' ? '' : selection} disabled={pending}
                onChange={event => { if (event.target.value) open(event.target.value); }}>
                <option value="">选择场地</option>
                {venues.map(venue => <option key={venue.slug} value={venue.slug}>{venue.name}</option>)}
              </select>
            </label>
            <a className="block text-sm text-indigo-700 underline" href={publicAsset('/ota')} target="_blank" rel="noreferrer">打开 OTA 页面 ↗</a>
          </nav>
          <form onSubmit={submit} noValidate className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{selection === 'configuration' ? '配置模块与卡片' : '场地详情'}</h2>
              <div className="flex gap-2">
                <button type="button" className={secondary} disabled={pending} onClick={() => open(selection)}>重新加载</button>
                <button type="submit" className={primary} disabled={!active || !dirty || pending}>{pending ? '保存中…' : '保存'}</button>
              </div>
            </div>
            {message && <p role={message.error ? 'alert' : 'status'} className={'rounded-lg p-3 text-sm ' + (message.error ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800')}>{message.text}</p>}
            {active ? (
              <>
                <fieldset disabled={pending}>
                  <FieldEditor field={selection === 'configuration' ? configurationFields : venueFields} value={active.data}
                    change={data => { setCurrent({ ...active, data }); setDirty(true); setMessage(null); }} />
                </fieldset>
                <section className="border-t border-slate-200 pt-4 text-sm">
                  <h3 className="font-semibold">最近修改</h3>
                  {active.history.length ? (
                    <ul className="mt-2 space-y-1 text-slate-600">
                      {active.history.map(entry => <li key={entry.id}>版本 {entry.id} · {new Date(entry.at).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</li>)}
                    </ul>
                  ) : <p className="mt-2 text-slate-500">暂无后台修改记录</p>}
                </section>
              </>
            ) : !message && <p role="status" className="text-sm text-slate-600">正在加载数据…</p>}
          </form>
        </div>
      )}
    </main>
  );
}
