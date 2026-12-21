import InspirationCards, { useInspiration, rememberInspiration } from './inspiration-cards';
import { submitInspiration } from '../submit-inspiration';
import { publicAsset } from '../../../utils/public-asset';
import { sectionConfigs } from '../../listing/section-config';
import { type Category } from '../../../server/design/categories';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { extractTags } from '../../../utils/extract-tags';
import { ideaImage } from '../mock/options';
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
  return { tags: [...tags], removed, input: '' };
}

export type TagSheetRecommendation = { label: string; caption?: string; image: string };

// 可用性探测在页面加载时发起一次（模块级单例），打开弹窗时结果已就绪，避免首条消息降级。
let availabilityProbe: Promise<{ enabled: boolean; categories: string[] }> | null = null;
function probeAvailability() {
  if (typeof window === 'undefined') return Promise.resolve({ enabled: false, categories: [] as string[] });
  availabilityProbe ??= fetch(publicAsset('/api/design/inspiration'))
    .then(response => response.ok ? response.json() : null)
    .then(data => data ? { enabled: !!data.enabled, categories: Array.isArray(data.categories) ? data.categories as string[] : [] } : { enabled: false, categories: [] as string[] })
    .catch(() => ({ enabled: false, categories: [] as string[] }));
  return availabilityProbe;
}

export default function TagSheet({ category, initial, existing, close, confirm, title = '您的婚礼灵感', prompt = '请尽情描述您的梦中婚礼', closeLabel = '关闭婚礼灵感', placeholder, defaultImage, recommendations }: {
  category: string;
  initial: ReturnType<typeof parseIdeas>;
  existing: string[];
  close: () => void;
  confirm: (values: string[]) => Promise<void>;
  title?: string;
  prompt?: string;
  closeLabel?: string;
  placeholder?: string;
  defaultImage?: string;
  recommendations?: TagSheetRecommendation[];
}) {
  const [receipt, setReceipt] = useState('');
  const panel = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<typeof initial | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [hint, setHint] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState('');
  // 选项卡按服务端可用性展示：探测失败或关闭时静默降级本地规则标签。
  const queuedForm = useRef<HTMLFormElement | null>(null);
  const [availability, setAvailability] = useState<{ enabled: boolean; categories: string[] }>();
  useEffect(() => {
    let alive = true;
    probeAvailability().then(data => {
      if (!alive) return;
      setAvailability(data);
      const fallback = initial.input && !(data.enabled && data.categories.includes(category));
      if (fallback && data.enabled) void submitInspiration(category, initial.input);
      const parsed = fallback ? parseIdeas([initial.input, ...initial.tags].join('\n')) : initial;
      if (parsed.tags.length || parsed.removed.size || fallback) setPending(parsed);
    });
    return () => { alive = false; };
  }, [category, initial]);
  useEffect(() => {
    if (!availability || !queuedForm.current) return;
    const form = queuedForm.current;
    queuedForm.current = null;
    form.requestSubmit();
  }, [availability]);
  const inspired = availability?.enabled && availability.categories.includes(category);
  const local = (text:string) => setPending(parseIdeas(text));
  const agent = useInspiration(category as Category, inspired ? initial.input : '', local);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | null>(null);
  useLayoutEffect(() => {
    const sheet = panel.current!;
    const viewport = window.visualViewport;
    let frame = 0;
    function fit() {
      const height = viewport?.height ?? window.innerHeight;
      if (height <= 0) return;
      // 有些浏览器平移视觉视口，有些直接缩小布局视口，避免重复扣除键盘高度。
      const bottom = Math.max(0, window.innerHeight - height - (viewport?.offsetTop ?? 0));
      sheet.style.setProperty('--sheet-bottom', bottom + 'px');
      sheet.style.setProperty('--sheet-available', height + 'px');
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    }
    fit();
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    sheet.showModal();
    sheet.querySelector('input')?.focus({preventScroll:true});
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
  useEffect(() => () => { if (closeTimer.current) window.clearTimeout(closeTimer.current); }, []);
  function requestClose() {
    if (saving || closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(close, 240);
  }
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = inspired ? 0 : feed.current.scrollHeight;
    if (!pending) return;
    const timer = window.setTimeout(() => {
      const added = pending.tags.filter(tag => !tags.includes(tag));
      setTags([...tags, ...added]);
      setChosen(current => [
        ...current.filter(tag => !pending.removed.has(tag)),
        ...added.filter(tag => !existing.includes(tag)),
      ]);
      setHint(added.length || pending.removed.size ? '' : pending.tags.length
        ? '这些标签已经在上面了。' : `试试更短的关键词，比如「${sectionConfigs[category as Category].hintExamples[0]}」或「${sectionConfigs[category as Category].hintExamples[1]}」。`);
      setPending(null);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [pending, tags, existing]);

  return <dialog ref={panel} data-tag-sheet="" data-closing={closing ? '' : undefined} aria-labelledby="tag-sheet-title" onClose={close} onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => {
      if (!saving && event.target === event.currentTarget && (event.clientY < event.currentTarget.getBoundingClientRect().top || event.clientY > event.currentTarget.getBoundingClientRect().bottom || event.clientX < event.currentTarget.getBoundingClientRect().left || event.clientX > event.currentTarget.getBoundingClientRect().right)) requestClose();
    }}
    className={`fixed inset-x-0 top-auto bottom-[var(--sheet-bottom,0px)] mx-auto h-[max(360px,65dvh)] max-h-[var(--sheet-available,100dvh)] w-full max-w-[560px] lg:top-0 lg:my-auto lg:h-[min(700px,calc(100dvh-64px))] lg:w-[calc(100%-64px)] lg:max-w-[820px] lg:rounded-3xl lg:shadow-2xl overflow-hidden rounded-t-3xl bg-[#f7f6fd] p-0 text-neutral-900 backdrop:bg-slate-950/45 ${closing ? 'motion-safe:animate-[tag-sheet-down_.24s_ease-in_both]' : 'motion-safe:animate-[tag-sheet-rise_.36s_cubic-bezier(.22,1,.36,1)]'}`}>
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between px-5 py-4 lg:px-10 lg:pt-8">
        <h2 id="tag-sheet-title" className="text-lg font-semibold">{title}</h2>
        <button disabled={saving || closing} aria-label={closeLabel} className="size-9 rounded-full bg-white text-xl" onClick={requestClose}>×</button>
      </header>
      <div ref={feed} aria-label="灵感标签" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2 lg:px-10">
          {inspired && agent.last && <InspirationCards agent={agent} chosen={chosen} existing={existing} local={local}
            toggle={name => setChosen(chosen.includes(name) ? chosen.filter(x=>x!==name) : [...chosen,name])} />}
          {tags.length > 0 && <ul aria-label="已解析灵感" className="mt-3 grid grid-cols-4 gap-2.5 lg:grid-cols-5 lg:gap-4">
            {tags.map(tag => {
              const saved = existing.includes(tag);
              const checked = chosen.includes(tag) || saved;
              return <li key={tag}>
                <button type="button" aria-pressed={checked} disabled={saved || saving}
                  className="relative block w-full overflow-hidden rounded-xl bg-white text-center shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 aria-pressed:ring-2 aria-pressed:ring-neutral-900 disabled:opacity-60"
                  onClick={() => setChosen(checked ? chosen.filter(value => value !== tag) : [...chosen, tag])}>
                  <img src={defaultImage ?? ideaImage} alt="" draggable={false}
                    className="aspect-[87/76] max-h-[148px] w-full bg-slate-100 object-cover" />
                  <span title={tag} className="flex h-10 items-center justify-center px-1 text-[clamp(12px,3.25vw,13px)] leading-4 font-semibold">
                    <span className="line-clamp-2 break-all">{tag}</span>
                  </span>
                  <span aria-hidden="true" className={'absolute top-1 right-1 rounded-full ' + (
                    saved ? 'bg-black/70 px-1.5 py-0.5 text-[10px] leading-none text-white'
                      : checked ? 'grid size-5 place-items-center bg-neutral-900 text-[11px] leading-none text-white'
                        : 'grid size-5 place-items-center bg-white/90 text-[11px] leading-none text-neutral-700 shadow-sm')}>
                    {saved ? '已加入' : checked ? '✓' : '＋'}
                  </span>
                </button>
              </li>;
            })}
          </ul>}
          {inspired && agent.last && !tags.length && !pending ? null : !pending && !tags.length && !hint ? (
            recommendations?.length ? (
              <div className="flex min-h-full flex-col">
                <div className="m-auto flex w-full flex-col items-center gap-3 pt-1 pb-8">
                  <ul aria-label="推荐目的地" className="relative w-full h-[calc(clamp(112px,38vw,148px)*0.75+112px)] lg:h-[290px]">
                    {recommendations.map((item, index) => {
                      const total = recommendations.length;
                      const offset = index - (total - 1) / 2;
                      const dir = index % 2 === 0 ? -1 : 1;
                      const style = {
                        zIndex: total - index,
                        transform: 'translate(calc(-50% + var(--stack-x)), calc(-50% + var(--final-y))) rotate(var(--stack-r))',
                        animationDelay: `${index * 90}ms`,
                        '--row-x': `calc(${offset} * min(9.5vw, 50px))`,
                        '--row-y': `${offset * 4}px`,
                        '--stack-x': `${offset * 7}px`,
                        '--stack-y': `${offset * 15}px`,
                        '--final-y': `${offset * 15 - 18}px`,
                        '--stack-r': `${offset * 4.5}deg`,
                        '--enter-x': `${dir * 110}vw`,
                        '--enter-r': `${dir * 14}deg`,
                      } as CSSProperties;
                      return (
                        <li key={item.label}>
                          <button type="button" disabled={saving || !!pending}
                            onClick={() => setPending(parseIdeas(item.label))} style={style}
                            className="group absolute top-1/2 left-1/2 block aspect-[4/3] w-[clamp(112px,38vw,148px)] lg:w-[200px] overflow-hidden rounded-2xl bg-neutral-200 text-left shadow-[0_14px_30px_-16px_rgba(0,0,0,0.6)] ring-1 ring-white/60 motion-safe:animate-[tag-card-collect_1.7s_cubic-bezier(.22,.74,.3,1)_both]">
                            <img src={item.image} alt="" loading="lazy" draggable={false}
                              className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                            <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                            <span className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                              <span className="block text-[15px] leading-tight font-semibold">{item.label}</span>
                              {item.caption && <span className="mt-0.5 block text-[10px] tracking-wide text-white/75">{item.caption}</span>}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="text-center text-[17px] leading-snug font-medium tracking-wide text-neutral-700 motion-safe:animate-[tag-caption-in_.32s_ease-out_both]"
                    style={{ animationDelay: `${(recommendations.length - 1) * 90 + 1700}ms` }}>{prompt}</p>
                </div>
              </div>
            ) : (
              <div className="flex min-h-full flex-col items-center justify-center gap-4 pb-4">
                <picture>
                  <source media="(prefers-reduced-motion: reduce)" srcSet={publicAsset('/design/rings.png')} />
                  <img src={publicAsset('/design/rings.gif')} alt="" width={440} height={300}
                    className="h-auto w-[min(210px,48vw,27dvh)]" />
                </picture>
                <p className="text-center text-lg font-medium tracking-wide text-neutral-700">{prompt}</p>
              </div>
            )
          ) : pending ? <p role="status" className="mt-4 text-sm text-neutral-500 motion-safe:animate-pulse">
            正在整理灵感…
          </p> : <p className="mt-4 text-sm text-neutral-500">{hint || '点选标签调整选择，或继续输入想法，追加新标签。'}</p>}
      </div>
      <footer className="shrink-0 space-y-3 px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] lg:mx-auto lg:w-full lg:max-w-[740px] lg:px-0 lg:pb-8">
        <form className="flex items-center gap-2 rounded-3xl bg-white p-1.5 pl-4 ring-1 ring-black/10 focus-within:ring-neutral-500"
          onSubmit={event => {
            event.preventDefault();
            if (!draft.trim() || saving || pending) return;
            if (!availability) {
              queuedForm.current = event.currentTarget;
              return;
            }
            if (inspired) {
              if (!agent.loading) { void agent.send(draft.trim(),chosen); setDraft(''); }
              return;
            }
            if (availability.enabled) {
              setReceipt('正在匹配商品…');
              void submitInspiration(category, draft.trim()).then(count => {
                setReceipt(count === -1 ? '后台记录失败，请重新发送' : count ? '已记录 ' + count + ' 项待审核灵感' : '没有新增商品草稿');
              });
            }
            setPending(parseIdeas(draft.trim()));
            setDraft('');
            event.currentTarget.querySelector('input')?.focus({preventScroll:true});
          }}>
          <input aria-label="继续补充灵感" placeholder={tags.length || agent.cards.length ? "继续说说你的想法…" : placeholder ?? "写下你的婚礼想法"} enterKeyHint="send" maxLength={2000}
            disabled={saving} value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault(); }}
            className="min-w-0 flex-1 text-base outline-none"/>
          <button aria-label="发送" disabled={!draft.trim() || saving || !!pending || agent.loading} className="size-9 rounded-full bg-black text-xl text-white disabled:opacity-30">↑</button>
        </form>
        {receipt && <p role="status" className="text-xs text-neutral-700">{receipt}</p>}
        {error && <p role="alert" className="mb-2 text-sm">无法保存选项或视频，请检查浏览器存储空间。</p>}
        {(tags.length > 0 || agent.cards.length>0) && <button disabled={saving || agent.loading || !!pending || !chosen.length} className="h-12 w-full rounded-full bg-black font-semibold text-white disabled:opacity-40"
          onClick={async () => {
            setSaving(true);
            try { if (inspired) rememberInspiration(category as Category, agent.cards,chosen); await confirm(chosen); }
            catch { setSaving(false); setError(true); }
          }}>{saving ? '正在保存…' : '加入编排'}</button>}
      </footer>
    </div>
  </dialog>;
}
