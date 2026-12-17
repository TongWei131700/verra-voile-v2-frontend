import { useEffect, useRef, useState } from 'react';

export default function TagSheet({ text, existing, close, confirm }: {
  text: string;
  existing: string[];
  close: () => void;
  confirm: (values: string[]) => Promise<void>;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const tags = [...new Set(text.split(/\r?\n/).map(line => line.trim()).filter(Boolean))];
  const [chosen, setChosen] = useState(() => tags.filter(tag => !existing.includes(tag)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    panel.current?.showModal();
    const timer = window.setTimeout(() => setLoading(false), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  return <dialog ref={panel} aria-labelledby="tag-sheet-title" onClose={close} onCancel={event => { if (saving) event.preventDefault(); }}
    onClick={event => {
      if (!saving && event.target === event.currentTarget && event.clientY < event.currentTarget.getBoundingClientRect().top) close();
    }}
    className="fixed inset-x-0 top-auto bottom-0 mx-auto h-[65dvh] max-h-none w-full max-w-[560px] overflow-hidden rounded-t-3xl bg-[#f7f6fd] p-0 text-neutral-900 backdrop:bg-slate-950/45">
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between px-5 py-4">
        <h2 id="tag-sheet-title" className="text-lg font-semibold">您的婚礼灵感</h2>
        <button disabled={saving} aria-label="关闭婚礼灵感" className="size-9 rounded-full bg-white text-xl" onClick={close}>×</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2">
        <p role="status" className="mb-4 text-sm leading-6 text-neutral-500">
          {loading ? <span className="motion-safe:animate-pulse">正在根据您的输入生成标签…</span>
            : '以下标签根据您的输入生成，可多选后加入编排。'}
        </p>
        <div className="flex flex-wrap gap-3">
          {!loading && tags.map(tag => {
            const saved = existing.includes(tag);
            const checked = chosen.includes(tag);
            return <button key={tag} aria-pressed={checked || saved} disabled={saved || saving}
              className="relative flex min-h-11 min-w-[128px] max-w-full items-center justify-start rounded-xl bg-white pl-4 pr-8 disabled:pr-16 py-2 text-sm text-[#15171a] disabled:opacity-60"
              onClick={() => setChosen(checked ? chosen.filter(value => value !== tag) : [...chosen, tag])}>
              <span className="min-w-0 break-all text-left">{tag}</span>
              <span className="absolute right-3 text-slate-400">{saved ? '已加入' : checked ? '✓' : '→'}</span>
            </button>;
          })}
        </div>
      </div>
      <footer className="px-5 pt-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        {error && <p role="alert" className="mb-2 text-sm">无法保存视频，请检查浏览器存储空间或取消勾选视频。</p>}
        <button disabled={saving || loading || !chosen.length} className="h-12 w-full rounded-full bg-black font-semibold text-white disabled:opacity-40"
          onClick={async () => {
            setSaving(true);
            try { await confirm(chosen); }
            catch { setSaving(false); setError(true); }
          }}>{saving ? '正在保存…' : '加入编排'}</button>
      </footer>
    </div>
  </dialog>;
}
