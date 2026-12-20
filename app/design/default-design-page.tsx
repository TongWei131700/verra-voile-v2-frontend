'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { groups, imageFor, photos } from './mock/options';
import { useIdeaMotion } from './components/use-idea-motion';
import { useDrag } from './components/use-drag';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { publicAsset } from '../../utils/public-asset';
import { planKey as key, readDesignPlan } from './plan-storage';

const visibleCards = 3;
const lanes = [[0, 2], [1, 3]];
type Sheet = '已选环节' | '主选项' | '灵感';

export default function DesignPage({ returnPath, backHome = false }: { returnPath?: string; backHome?: boolean }) {
  const router = useRouter();
  const [plan, setPlan] = useState<string[][]>(() => groups.map(() => []));
  const [active, setActive] = useState(-1);
  const [sheet, setSheet] = useState<Sheet>('主选项');
  const [notice, setNotice] = useState('');
  const main = useIdeaMotion();
  const categoryRail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  const lastGroup = useRef(-1);
  const all = plan.flat();
  // The plan keeps ceremony order. The editor presents its most recent end first.
  const selected = [...(plan[active] ?? [])].reverse();
  const overflow = selected.length > visibleCards;

  function removeSelected(value: string) {
    change(active, plan[active].filter(item => item !== value));
    if (selected.length === 1) dialog.current?.close();
  }

  function edit(group: number) {
    setActive(group);
    setEditing(true);
  }

  function closeEditor() {
    setActive(-1);
    setEditing(false);
  }

  useEffect(() => {
    try {
      setPlan(readDesignPlan());
      lastGroup.current = Number(localStorage.getItem(key + '.last') ?? -1);
    } catch { setNotice('当前浏览器无法读取本地方案'); }
  }, []);

  function change(group: number, values: string[]) {
    const next = plan.map((list, i) => i === group ? values : list);
    setPlan(next);
    lastGroup.current = group;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      localStorage.setItem(key + '.last', String(group));
    }
    catch { setNotice('当前方案仅在本次打开时保留'); }
  }

  function place({ group, value, index }: { group: number; value: string; index?: number }, at?: number, reveal = true) {
    const list = [...plan[group]];
    edit(group);
    if (index === undefined && list.includes(value)) return;
    let position = list.length;
    if (index !== undefined) {
      position = list.length - (at ?? Math.min(visibleCards, list.length));
      list.splice(index, 1);
      if (index < position) position--;
    }
    list.splice(position, 0, value);
    change(group, list);
    if (reveal && index === undefined) requestAnimationFrame(() => folder.current?.scrollIntoView({ block: 'nearest' }));
  }

  const { bind, preview, suppressClick } = useDrag(main, (item, at) => { if ('group' in item) place(item, at, false); });
  const expanded = editing || !!preview;
  const previous = useRef(expanded);
  useLayoutEffect(() => {
    if (previous.current === expanded) return;
    previous.current = expanded;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animations = Array.from(folder.current?.querySelectorAll(':scope > :is(h1, div, button)') ?? [],
      el => el.animate([
        { opacity: 0.35, transform: `translateY(${expanded ? 8 : -6}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 240, easing: 'ease-out' }));
    return () => animations.forEach(animation => animation.cancel());
  }, [expanded]);

  function open(kind: Sheet) {
    setSheet(kind);
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
    if (dialog.current) dialog.current.scrollTop = 0;
  }

  function heading(kind: '主选项' | '灵感') {
    return <div className="mt-2 flex h-[42px] max-h-[60px] grow-[0.18] items-center justify-between lg:mt-6 lg:mb-4 lg:h-auto lg:max-h-none lg:grow-0">
      <h2 className="font-semibold lg:text-xl">{kind === '灵感' ? '推荐灵感' : kind}</h2>
      <button className="py-3 text-xs text-slate-500 lg:text-sm lg:hover:text-teal-700" aria-label={'查看全部' + kind} onClick={() => open(kind)}>查看全部　›</button>
    </div>;
  }

  function categories(large: boolean) {
    return <div data-categories={large ? undefined : true} ref={large ? undefined : categoryRail} className={large ? 'grid grid-cols-2 gap-3 md:grid-cols-4' : 'grid min-h-[112px] basis-[120px] max-h-[202px] grow grid-rows-1 grid-flow-col auto-cols-[28.5%] lg:auto-cols-[220px] lg:h-[240px] lg:min-h-0 lg:max-h-none lg:basis-auto lg:grow-0 lg:mx-0 lg:px-0 lg:gap-4 gap-2.5 -mx-[13px] px-[13px] py-px overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-px-[13px] [scrollbar-width:none] [&>button]:snap-start [&>button]:flex [&>button]:flex-col [&>button]:items-center'}>
      {groups.map(({ name, image, hint }, i) => <button key={name} aria-pressed={i === active}
        {...(large ? {} : bind({ group: active < 0 ? i : active, value: name, image }))}
        className={'overflow-hidden rounded-xl bg-white font-semibold border-2 border-slate-200 lg:hover:shadow-md aria-pressed:border-teal-500' +
          (large ? '' : ' touch-pan-x select-none')}
        onClick={event => {
          if (!large && event.detail && suppressClick.current) return;
          dialog.current?.close();
          const rail = categoryRail.current;
          const card = rail?.children[i];
          if (rail && card) {
            const bounds = card.getBoundingClientRect();
            const view = rail.getBoundingClientRect();
            if (bounds.left < view.left || bounds.right > view.right) {
              rail.scrollBy({ left: bounds.left - view.left - 13, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
            }
          }
          edit(i);
        }}>
        <img src={image} alt="" draggable={false} className={'w-full object-cover ' + (large ? 'aspect-[3/2]' : 'min-h-[72px] h-0 flex-1')} />
        <span className="block py-2.5 text-[clamp(14px,3.85vw,15px)]">{name}</span>
        {large && <span className="block pb-3 text-xs font-normal text-slate-500">{hint}</span>}
      </button>)}
    </div>;
  }

  return <main ref={main} onClick={event => {
    if (!(event.target as Element).closest('button, a, input, dialog, [data-drop], form')) closeEditor();
  }} className="relative flex min-h-dvh w-full flex-col bg-[linear-gradient(#e6f5df,#f7f6fd_330px)] px-[13px] pt-3.5 text-sm lg:px-10 lg:pt-8 2xl:px-[max(40px,calc((100vw-1280px)/2))] text-[#15171a] [&_button]:cursor-pointer">
    {photos.map((src, i) => <img key={src} src={src} alt="" draggable={false}
      className={'lg:hidden absolute h-[92px] w-[90px] rounded-2xl border-[5px] border-white object-cover ' +
        (i ? 'left-[min(25%,108px)] top-6 rotate-[15deg]' : 'left-8 top-9 -rotate-[8deg]')} />)}
    <header className="relative flex h-11 items-start justify-between lg:h-auto lg:items-center lg:mb-7">
      <button aria-label={returnPath ? '返回我的方案' : backHome ? '返回首页' : '返回上一页'} className="grid size-9 place-items-center rounded-full bg-white shadow-sm"
        onClick={() => returnPath ? router.replace(returnPath) : !backHome && window.history.length > 1 ? router.back() : router.replace('/')}>
        <img src={publicAsset('/order/back.svg')} alt="" width={20} height={20}/>
      </button>
      <div className="hidden lg:ml-4 lg:mr-auto lg:block"><p className="text-xl font-semibold tracking-tight">设计工作台</p><p className="mt-1 text-sm text-slate-500">选择、组合你的婚礼灵感</p></div>
      <Link className="rounded-full bg-white px-4 py-2 shadow-sm lg:px-5 lg:py-3 lg:text-sm" href="/order?source=design">我的方案</Link>
    </header>
    <div className="contents lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-stretch lg:gap-6">
    <section data-drop ref={folder} className={'relative isolate rounded-2xl bg-white px-5 pb-5 drop-shadow-sm lg:!bg-white lg:rounded-[28px] lg:p-6 lg:shadow-[0_16px_50px_rgba(38,64,62,0.08)] ' +
      'flex min-h-[198px] grow-[1.5] flex-col justify-evenly pt-[clamp(48px,7dvh,80px)] lg:min-h-[220px] lg:grow-0 lg:justify-start lg:pt-6' + (preview?.over ? ' ring-2 ring-teal-500' : '')}
      style={{ background: 'linear-gradient(transparent 60px,white 61px)' }}>
      <svg aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 w-full lg:hidden" height="100%" style={{ maxHeight: 310 }} viewBox="0 0 364 234" preserveAspectRatio="none">
        <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#e5faff"/><stop offset=".9" stopColor="white"/></linearGradient></defs>
        <path fill="url(#sky)" d="M0 54Q0 38 16 38H137C169 38 173 0 205 0H348Q364 0 364 16V218Q364 234 348 234H16Q0 234 0 218Z"/>
      </svg>
      <small className="absolute right-4 top-2.5 text-xs text-[#527880] lg:hidden">欧婚纪 · 婚礼设计</small>
      {!expanded ? <>
        <h1 className="break-words text-xl font-semibold lg:mt-auto lg:text-center lg:text-2xl">{all.length
          ? <>已选 {all.length} 个婚礼环节<br/>{all.slice(0, 2).join(' · ')}</>
          : <>在南法的花园里，<br/>办一场属于我们的婚礼</>}</h1>
        <div className="mt-3 flex items-center justify-between lg:mb-auto lg:flex-col lg:gap-5">
          <svg className="lg:w-40" width="46%" viewBox="0 0 162 29" aria-hidden="true"><path d="M2 26C58 0 116 1 87 16C58 26 79 4 160 9" stroke="#5ba4a0" fill="none"/></svg>
          <button className="rounded-full bg-neutral-950 px-5 py-2.5 text-[13px] text-white"
            onClick={() => edit(plan[lastGroup.current]?.length ? lastGroup.current : plan.findIndex(list => list.length))}>
            {all.length ? '继续编排' : '开始编排'}<span aria-hidden="true"> →</span>
          </button>
        </div>
      </> : <>
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-[17px] font-semibold">{groups[active]?.name ?? '我的编排'}</h1>
          <button className="text-teal-800" onClick={closeEditor}>{selected.length ? '完成' : '收起'}</button>
        </div>
        {selected.length ? <div className={'grid grid-cols-4 gap-[clamp(8px,2.5vw,11px)] lg:grid-cols-3 xl:grid-cols-4 lg:gap-3' + (overflow ? ' pt-3' : '')}>
          {selected.slice(0, visibleCards).map((value, index) => {
            const stack = overflow && index === visibleCards - 1;
            return <div key={value} data-card={index}
              {...bind({ group: active, value, index: selected.length - 1 - index })}
              onClick={event => {
                if (stack && (!event.detail || !suppressClick.current)) open('已选环节');
              }}
              className={'relative isolate touch-none select-none rounded-xl ' +
                (preview?.at === index ? 'ring-2 ring-teal-500' : '')}>
              {stack && selected.slice(visibleCards, visibleCards + 2).map((older, depth) =>
                <div key={older} aria-hidden="true" className="absolute overflow-hidden rounded-xl border-2 border-white bg-white shadow-[0_2px_7px_#18373940]"
                  style={{
                    zIndex: -1 - depth,
                    inset: depth ? '-21px 7px 14px' : '-12px 3px 8px',
                    transform: depth ? 'rotate(-4deg)' : 'rotate(5deg)',
                  }}>
                  <img alt="" draggable={false} className="h-2/3 w-full object-cover" src={imageFor(older, active)} />
                </div>)}
              <div className={'h-full overflow-hidden rounded-xl bg-white text-center ' +
                (stack ? 'ring-2 ring-white shadow-[0_4px_10px_#18373933]' : 'shadow-sm')}>
                <img src={imageFor(value, active)} alt="" draggable={false} className="aspect-[87/76] max-h-[148px] w-full bg-slate-100 object-cover lg:h-[132px] lg:max-h-none"/>
                <span title={value} className="flex h-10 items-center justify-center px-1 text-[clamp(12px,3.25vw,13px)] lg:h-12 lg:px-2 lg:text-sm font-semibold leading-4"><span className="line-clamp-2 break-all">{value === '用鲜花布置迎宾区' ? '迎宾花艺' : value}</span></span>
              </div>
              {stack && <button aria-label="查看全部已选环节" className="absolute inset-0 rounded-xl text-white">
                <span className="absolute bottom-[44px] left-1 whitespace-nowrap rounded-full bg-black/65 px-1.5 py-0.5 text-[11px] leading-4">全部 {selected.length} ›</span>
              </button>}
              <button data-remove aria-label={'移除' + value} className="absolute right-1 top-1 size-6 rounded-full bg-white/90 text-base" onClick={event => {
                event.stopPropagation();
                removeSelected(value);
              }}>×</button>
            </div>;
          })}
          <button aria-label="加入更多" className="flex w-full flex-col items-center justify-around rounded-xl border border-dashed border-[#91b9bc] bg-white/60 text-[clamp(12px,3.25vw,13px)] lg:min-h-[110px] lg:gap-2 lg:justify-center lg:bg-[#f7fbfa] lg:text-sm lg:hover:bg-teal-50 text-[#477677]" onClick={() => open('灵感')}>
            <span className="text-2xl">＋</span>加入更多
          </button>
        </div> : (
          <button className="min-h-[84px] w-full grow rounded-xl border border-dashed lg:min-h-[150px] lg:grow-0 border-[#91b9bc] bg-white/80 text-[#477677]" onClick={() => open('灵感')}>
            ＋ 拖入或点选下方环节
          </button>
        )}
      </>}
    {expanded && <p className="hidden lg:mt-auto lg:block lg:pt-8 lg:text-sm lg:text-slate-400">拖入右侧选项，或点击加入更多</p>}
    </section>
    <div className="contents lg:block lg:min-w-0 lg:rounded-[28px] lg:border lg:border-white lg:bg-white/70 lg:p-7 lg:shadow-[0_16px_50px_rgba(38,64,62,0.06)]">
    {heading('主选项')}
    {categories(false)}
    {heading('灵感')}
    {lanes.map(([first, second]) => <div data-ideas key={first} className="-mx-[13px] mb-3 overflow-x-auto [scrollbar-width:none] lg:mx-0 lg:mb-2 lg:[scrollbar-width:thin] lg:pb-1">
      <div className="flex w-max gap-3 px-[13px] lg:px-0">
      {[first,second].flatMap(i => groups[i].ideas.map(value => {
        const item = { value, group: active < 0 ? i : active };
        return <button key={value} {...bind(item)} aria-label={value} className="flex h-11 shrink-0 touch-pan-x select-none items-center gap-3 rounded-xl bg-white px-4 lg:ring-1 lg:ring-inset lg:ring-slate-200 lg:hover:bg-teal-50"
          onClick={event => { if (!event.detail || !suppressClick.current) place(item); }}>{value}<span className="text-slate-400">→</span></button>;
      }))}
      </div>
    </div>)}
    </div>
    </div>
    <footer className="sticky bottom-0 mt-auto lg:static lg:ml-auto lg:mt-6 lg:w-[calc(46.5116%-11.1628px)] lg:bg-none lg:pt-0 lg:pb-8 bg-gradient-to-t from-[#f7f6fd] via-[#f7f6fd] to-transparent pt-6 pb-[max(24px,env(safe-area-inset-bottom))]">
      <form className="flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-lg" onSubmit={event => {
        event.preventDefault();
        const value = input.current?.value.trim();
        if (!value) return;
        place({ value, group: active < 0 ? 3 : active });
        event.currentTarget.reset();
        input.current?.blur();
      }}>
        <button type="button" aria-label="输入环节" className="px-1 text-2xl" onClick={() => input.current?.focus()}>＋</button>
        <input ref={input} aria-label="自定义环节" className="min-w-0 flex-1 text-base" placeholder="写下你想要的婚礼环节" maxLength={32} required/>
        <button aria-label="添加" className="size-9 rounded-full bg-black text-xl text-white">↑</button>
      </form>
      {notice && <p role="status">{notice}</p>}
    </footer>
    {preview && <div className={'pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full overflow-hidden rounded-xl shadow-lg ' +
      (preview.image ? 'w-[87px] bg-white pb-2 text-center font-semibold' : 'bg-black px-4 py-2 text-white')} style={{ left: preview.x, top: preview.y }}>
      {preview.image && <img alt="" src={preview.image} className="mb-2 h-[76px] w-full object-cover" />}
      {preview.value}
    </div>}
    <dialog ref={dialog} aria-label={sheet} className="fixed inset-x-0 bottom-0 top-auto mx-auto max-h-[86dvh] w-full max-w-none rounded-t-3xl bg-[#f7f7fb] px-4 pb-8 text-[#202330] backdrop:bg-slate-900/35 lg:inset-0 lg:m-auto lg:w-[calc(100%-64px)] lg:max-h-[calc(100dvh-64px)] lg:max-w-[900px] lg:rounded-3xl lg:px-8"
      onClick={event => { if (event.target === dialog.current && event.clientY < event.currentTarget.getBoundingClientRect().top) dialog.current?.close(); }}>
      <div className="sticky top-0 flex items-center justify-between bg-[#f7f7fb] py-4">
        <h2 className="text-lg font-semibold">{sheet === '已选环节' ? sheet : '全部' + sheet}</h2>
        <button aria-label="关闭" className="size-9 text-xl" onClick={() => dialog.current?.close()}>×</button>
      </div>
      {sheet === '已选环节' ? <ol className="grid gap-2">
        {selected.map((value, index) => <li key={value} className="flex items-center gap-3 rounded-xl bg-white p-2">
          <img src={imageFor(value, active)} alt="" className="size-14 rounded-lg object-cover"/>
          <span className="min-w-0 flex-1 break-words">{value}</span>
          {index > 0 && <button className="p-2 text-xs text-teal-800" onClick={() => {
            change(active, [...plan[active].filter(item => item !== value), value]);
            dialog.current?.close();
          }}>置顶</button>}
          <button aria-label={'移除' + value} className="size-9 text-lg text-slate-500" onClick={() => removeSelected(value)}>×</button>
        </li>)}
      </ol> : sheet === '主选项' ? categories(true) : groups.map(({ name, ideas }, i) => <div key={name} className="mb-4">
        <h3 className="mb-2 text-[13px] text-slate-600">{name}</h3>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">{ideas.map(value => {
            const group = active < 0 ? i : active;
            const added = plan[group].includes(value);
            return <button key={value} disabled={added} className="flex items-center justify-between rounded-xl bg-white p-2.5 text-left text-[13px] disabled:text-teal-700"
              onClick={() => { place({ value, group }); dialog.current?.close(); }}>{value}<span>{added ? '✓' : '＋'}</span></button>;
          })}</div>
      </div>)}
    </dialog>
  </main>;
}
