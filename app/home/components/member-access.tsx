'use client';

import { useEffect, useRef, useState } from 'react';
import { publicAsset } from '../../../utils/public-asset';

const field = 'mt-2 block h-12 w-full rounded-xl border border-neutral-200 bg-white px-4 text-base font-normal text-black outline-none focus:border-neutral-700';
const endpoint = publicAsset('/api/account');

export default function MemberAccess() {
  const panel = useRef<HTMLDialogElement>(null);
  const [user, setUser] = useState<string | null>();
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const username = useRef<HTMLInputElement>(null);
  const [suggestion, setSuggestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint,{signal:controller.signal,cache:'no-store'}).then(async res => {
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!controller.signal.aborted) setUser(data.user);
    }).catch(() => { if (!controller.signal.aborted) setError('暂时无法读取账户'); });
    return () => controller.abort();
  },[retry]);

  async function send(action: 'register' | 'login' | 'logout', fields?: FormData) {
    if (busy) return;
    const password = fields?.get('password');
    if (action === 'register' && password !== fields?.get('confirm')) {
      setError('两次输入的密码不一致');
      return;
    }
    setBusy(true);
    setError('');
    setSuggestion('');
    try {
      const res = await fetch(endpoint,{method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action, username:fields?.get('username'), password})});
      const data = await res.json();
      if (!res.ok) {
        if (action === 'register' && data.suggestion) setSuggestion(data.suggestion);
        return setError(data.error || '请稍后重试');
      }
      panel.current?.close();
      setUser(data.user);
      setRegister(false);
      setVisible(false);
    } catch { setError('连接失败，请稍后重试'); }
    finally { setBusy(false); }
  }

  return <section className="py-6" aria-labelledby="member-title">
    <h2 id="member-title" className="sr-only">注册信息</h2>
    {user === undefined ? <div className="py-8 text-center text-sm text-neutral-600">
      {error ? <button onClick={() => { setError(''); setRetry(retry+1); }} className="underline">重新加载</button> : '正在读取账户…'}
    </div> : user ? (
      <div className="flex items-center gap-4 rounded-2xl bg-[#f7f5f1] p-5">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[#38342f] text-xl text-[#ffe1a6]">{Array.from(user)[0].toUpperCase()}</span>
        <div className="min-w-0 flex-1"><p className="text-xs text-neutral-500">已登录</p><p className="break-all font-semibold">{user}</p></div>
        <button className="min-h-11 text-sm underline underline-offset-4" disabled={busy} onClick={() => send('logout')}>退出登录</button>
      </div>
    ) : (
      <>
        <button type="button" aria-haspopup="dialog" onClick={() => panel.current?.showModal()}
          className="flex w-full items-center gap-4 rounded-2xl bg-[#f7f5f1] p-5 text-left active:bg-neutral-200">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-12 rounded-full bg-white p-2.5 text-neutral-600" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="12" cy="8" r="4"/>
            <path d="M4 21a8 7 0 0 1 16 0"/>
          </svg>
          <span className="flex-1 text-lg font-semibold">暂未登录</span>
          <svg aria-hidden="true" className="size-5 text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 5 7 7-7 7"/>
          </svg>
        </button>
        <dialog ref={panel} aria-label="登录或注册" className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-32px)] max-w-[440px] overflow-y-auto overscroll-contain rounded-3xl bg-[#f7f5f1] p-5 text-neutral-900 shadow-xl backdrop:bg-black/45"
          onCancel={event => { if (busy) event.preventDefault(); }}
          onClick={event => {
            if (busy || event.target !== event.currentTarget) return;
            const box = event.currentTarget.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) event.currentTarget.close();
          }}
          onClose={() => {
            panel.current?.querySelector('form')?.reset();
            setRegister(false);
            setVisible(false);
            setSuggestion('');
            setError('');
          }}>
          <div className="mb-5 flex gap-6">
            {['登录','注册'].map((label,index) => <button key={label} disabled={busy} aria-pressed={register === (index === 1)}
              onClick={() => { setRegister(index === 1); setVisible(false); setSuggestion(''); setError(''); }}
              className="min-h-11 border-b-2 border-transparent text-lg text-neutral-500 aria-pressed:border-black aria-pressed:font-semibold aria-pressed:text-black">{label}</button>)}
            <button type="button" aria-label="关闭" disabled={busy} onClick={() => panel.current?.close()}
              className="ml-auto grid size-11 place-items-center rounded-full bg-white text-xl">×</button>
          </div>
          <form key={String(register)} className="space-y-4 text-sm font-medium" onSubmit={event => {
            event.preventDefault();
            void send(register ? 'register' : 'login',new FormData(event.currentTarget));
          }}>
            <label className="block">用户名
              <input ref={username} name="username" onInput={() => { setSuggestion(''); setError(''); }} autoComplete="username" autoCapitalize="none" spellCheck={false} required
                placeholder="请输入用户名" className={field}/>
            </label>
            <div className="relative">
              <label className="block">密码
                <input type={visible ? 'text' : 'password'} name="password" autoComplete={register ? 'new-password' : 'current-password'}
                  required placeholder={register ? '请设置密码' : '请输入密码'} className={field + ' pr-16'}/>
              </label>
              <button type="button" className="absolute right-0 bottom-0 h-12 px-4 text-xs text-neutral-600" onClick={() => setVisible(!visible)}>{visible ? '隐藏' : '显示'}</button>
            </div>
            {register && <label className="block">确认密码
              <input type={visible ? 'text' : 'password'} name="confirm" required autoComplete="new-password" placeholder="请再次输入密码" className={field}/>
            </label>}
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            {register && error && suggestion && <button type="button"
              className="min-h-11 w-full rounded-xl bg-white px-3 py-2 text-left break-all text-neutral-800"
              onClick={() => {
                if (!username.current) return;
                username.current.value = suggestion;
                username.current.focus();
                setSuggestion('');
                setError('');
              }}>使用推荐用户名 <strong>{suggestion}</strong></button>}
            <button disabled={busy} className="mt-2 h-12 w-full rounded-full bg-neutral-950 text-base font-semibold text-white disabled:opacity-60">
              {busy ? '请稍候…' : register ? '创建账户' : '登录账户'}
            </button>
          </form>
        </dialog>
      </>
    )}
    {error && user !== null && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
  </section>;
}
