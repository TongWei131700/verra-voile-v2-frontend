import { publicAsset } from '../../../utils/public-asset';
import { useEffect, useRef, useState } from 'react';

import { extractTags } from '../../../utils/extract-tags';
import { videoPrefix } from './local-video';

export function parseIdeas(text: string) {
  const tags = new Set<string>();
  const removed = new Set<string>();
  for (const row of text.split(/\r?\n/)) {
    if (row.startsWith(videoPrefix)) {
      tags.add(row);
      continue;
    }
    for (const part of row.split(/[，,。；;！!？?、]|但是|而是|(?=不要|不想|不需要|不喜欢|拒绝|避免|不安排|没有)/)) {
      const line = part.trim();
      const value = line.replace(/^(?:不要|不想|不需要|不喜欢|拒绝|避免|不安排|没有)(?:再用|用|要|有)?/, '').trim();
      if (!value) continue;
      const found = extractTags(value, 0, false).tags;
      const custom = value.replace(/^(?:我想要|我希望|想要|希望|再加|换成|加上|喜欢|想加)/, '').trim();
      const fallback = custom.length <= 12 && !/怎么|什么|可以吗|觉得|能否|一下/.test(custom) ? custom : '';
      for (const tag of found.length ? found : fallback ? [fallback] : []) {
        if (line === value) {
          tags.add(tag);
          removed.delete(tag);
        } else {
          tags.delete(tag);
          removed.add(tag);
        }
      }
    }
  }
  return { tags: [...tags], removed };
}

export default function TagSheet({ initial, existing, close, confirm }: {
  initial: ReturnType<typeof parseIdeas>;
  existing: string[];
  close: () => void;
  confirm: (values: string[]) => Promise<void>;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<typeof initial | null>(initial.tags.length || initial.removed.size ? initial : null);
  const [tags, setTags] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [hint, setHint] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState('');
  useEffect(() => { panel.current?.showModal();
    panel.current?.querySelector('input')?.focus(); }, []);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
    if (!pending) return;
    const timer = window.setTimeout(() => {
      const added = pending.tags.filter(tag => !tags.includes(tag));
      setTags([...tags, ...added]);
      setChosen(current => [
        ...current.filter(tag => !pending.removed.has(tag)),
        ...added.filter(tag => !existing.includes(tag)),
      ]);
      setHint(added.length || pending.removed.size ? '' : pending.tags.length
        ? '这些标签已经在上面了。' : '试试更短的关键词，比如「蕾丝」或「长拖尾」。');
      setPending(null);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [pending, tags, existing]);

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
      <div ref={feed} aria-label="灵感标签" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2">
          {tags.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
            {tags.map(tag => {
              const saved = existing.includes(tag);
              const checked = chosen.includes(tag) || saved;
              return <button key={tag} aria-pressed={checked} disabled={saved || saving}
                className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-sm aria-pressed:border-neutral-900 aria-pressed:bg-neutral-900 aria-pressed:text-white disabled:opacity-60"
                onClick={() => setChosen(checked ? chosen.filter(value => value !== tag) : [...chosen, tag])}>
                <span className="min-w-0 break-all text-left">{tag}</span>
                <span aria-hidden="true">{saved ? '已加入' : checked ? '✓' : '＋'}</span>
              </button>;
            })}
          </div>}
          {!pending && !tags.length && !hint ? (
            <div className="flex min-h-full flex-col items-center justify-center gap-4 pb-4">
              <picture>
                <source media="(prefers-reduced-motion: reduce)" srcSet={publicAsset('/design/rings.png')} />
                <img src={publicAsset('/design/rings.gif')} alt="" width={440} height={300}
                  className="h-auto w-[min(210px,48vw,27dvh)]" />
              </picture>
              <p className="text-center text-lg font-medium tracking-wide text-neutral-700">您只管描述您的梦中婚礼</p>
            </div>
          ) : pending ? <p role="status" className="mt-4 text-sm text-neutral-500 motion-safe:animate-pulse">
            正在整理灵感…
          </p> : <p className="mt-4 text-sm text-neutral-500">{hint || '点选标签调整选择，或继续输入想法，追加新标签。'}</p>}
      </div>
      <footer className="shrink-0 space-y-3 px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
        <form className="flex items-center gap-2 rounded-3xl bg-white p-1.5 pl-4 ring-1 ring-black/10 focus-within:ring-neutral-500"
          onSubmit={event => {
            event.preventDefault();
            if (!draft.trim() || saving || pending) return;
            setPending(parseIdeas(draft.trim()));
            setDraft('');
            event.currentTarget.querySelector('input')?.focus();
          }}>
          <input aria-label="继续补充灵感" placeholder={tags.length ? "继续说说你的想法…" : "写下你的婚礼想法"} enterKeyHint="send" maxLength={2000}
            disabled={saving} value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault(); }}
            className="min-w-0 flex-1 text-base outline-none"/>
          <button aria-label="发送" disabled={!draft.trim() || saving || !!pending} className="size-9 rounded-full bg-black text-xl text-white disabled:opacity-30">↑</button>
        </form>
        {error && <p role="alert" className="mb-2 text-sm">无法保存视频，请检查浏览器存储空间或取消勾选视频。</p>}
        {tags.length > 0 && <button disabled={saving || !!pending || !chosen.length} className="h-12 w-full rounded-full bg-black font-semibold text-white disabled:opacity-40"
          onClick={async () => {
            setSaving(true);
            try { await confirm(chosen); }
            catch { setSaving(false); setError(true); }
          }}>{saving ? '正在保存…' : '加入编排'}</button>}
      </footer>
    </div>
  </dialog>;
}
