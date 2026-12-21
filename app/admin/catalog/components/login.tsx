'use client';

import { useState } from 'react';
import { publicAsset } from '../../../../utils/public-asset';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <main className="grid min-h-dvh place-items-center bg-slate-50 px-5">
    <form className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-white p-8 text-slate-900" onSubmit={async event => {
      event.preventDefault();
      const password = new FormData(event.currentTarget).get('password');
      setBusy(true);
      setError('');
      try {
        const response = await fetch(publicAsset('/api/admin/catalog'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', password }),
        });
        if (response.ok) return window.location.reload();
        setError((await response.json()).error);
      } catch { setError('登录失败，请稍后重试'); }
      setBusy(false);
    }}>
      <h1 className="text-2xl font-semibold">商品与风格管理</h1>
      <label className="block text-sm">管理员密码
        <input className="mt-2 w-full rounded-lg border border-slate-300 p-3" name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-teal-900 p-3 text-white disabled:opacity-50">{busy ? '登录中…' : '登录'}</button>
    </form>
  </main>;
}
