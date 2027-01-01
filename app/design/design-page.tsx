'use client';

import { sceneId } from '../../utils/venue-scene';
import { SceneIdeas, ScenePreview } from './components/venue-scene';
import { useVenueScene } from './components/use-venue-scene';
import { savedInspiration } from './components/inspiration-cards';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import LocalVideo, { videoPrefix, videoStore } from './components/local-video';
import { readChapels, type Venue } from './plan-storage';
import OptionBrowser from './components/option-browser';
import TagSheet, { parseIdeas } from './components/tag-sheet';
import DesignDetail, { OptionDetail } from './components/design-detail';
import { moduleCover } from '../../utils/design-sections';
import { ideaImage } from './mock/options';
import { meadowKey, meadows } from './mock/meadows';
import { groups, imageFor, photos } from './mock/options';
import { useIdeaMotion } from './components/use-idea-motion';
import { useDrag } from './components/use-drag';

import { workspace } from './components/workspace-layout';
import WorkspaceCover from './components/workspace-cover';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { publicAsset } from '../../utils/public-asset';
import { modulePlanKey, readDesignPlan, readMeadowIds } from './plan-storage';

const lanes = [[0, 2], [1, 3]];
type Sheet = '全部设计要素' | '主选项' | '灵感';

export default function DesignPage({ meadow, chapel, returnPath, pickedVenue, liveScene = false }: {
  liveScene?: boolean;
  returnPath?: string;
  meadow: boolean;
  pickedVenue?: string;
  chapel?: Awaited<ReturnType<typeof import('../../server/design/catalog').designOptions>>;
}) {
  const [chapels, setChapels] = useState<Venue[]>([]);
  const venueMode = meadow || !!chapel;
  const featured = chapel?.preview ?? meadows;
  const isVenue = meadow || chapel?.category === 'venue';
  const suggestions = isVenue ? [] : chapel?.suggestions ?? [];
  const router = useRouter();
  const [meadowIds, setLocationIds] = useState<string[]>([]);
  const [inspiration, setInspiration] = useState<{ snapshot?: ReturnType<typeof savedInspiration>; id: string; group: number; value: string; image: string } | null>(null);
  const [idea, setIdea] = useState<{ value: string; group: number } | null>(null);
  const [detail, setDetail] = useState<typeof meadows[number] | null>(null);
  const locations = chapel ? chapels : meadowIds.flatMap(id => meadows.filter(place => place.id === id));
  const locationIds = locations.map(place => place.id);
  const cover = locations[0] ?? featured[0];
  const covers = venueMode ? [(locations[1] ?? featured.find(place => place.id !== cover.id) ?? cover).image, cover.image] : photos;
  const [plan, setPlan] = useState<string[][]>(() => groups.map(() => []));
  const [active, setActive] = useState(-1);
  const [sheet, setSheet] = useState<Sheet>('主选项');
  const [browserOpen, setBrowserOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const main = useIdeaMotion();

  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [videos, setVideos] = useState<Map<string, File>>(new Map());
  const [submitted, setSubmitted] = useState<ReturnType<typeof parseIdeas> | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const scene = useVenueScene(isVenue && locationIds.includes(sceneId), liveScene, input);
  const folder = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const lastGroup = useRef(-1);
  const all = plan.flat();
  const key = modulePlanKey(chapel?.storageKey ?? meadowKey);
  const orderKey = (chapel?.storageKey ?? meadowKey) + '.order';
  const [order, setOrder] = useState<string[]>([]);
  const defaultImage = moduleCover(chapel?.category ?? 'venue');
  const elements: NonNullable<typeof inspiration>[] = plan.flatMap((items, group) => items.map(value => {
    const snapshot = savedInspiration(chapel?.category ?? 'venue', value);
    return { id: group + ':' + value, value, group, snapshot,
      image: snapshot?.image || (defaultImage ?? imageFor(value, group)) };
  })).reverse();
  for (const location of locations) elements.push({ id: 'venue:' + location.id, value: location.name, group: -1, image: location.image });
  const rank = new Map(order.map((id, i) => [id, i]));
  const selected = elements.sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
  const addedIdea = idea && selected.find(item => item.group >= 0 && item.value === idea.value);
  const visibleCards = 3;
  const overflow = selected.length > visibleCards;

  function saveOrder(ids: string[]) {
    setOrder(ids);
    try { localStorage.setItem(orderKey, JSON.stringify(ids)); }
    catch { setNotice('当前排序仅在本次打开时保留'); }
  }

  function promote(id: string) {
    saveOrder([id, ...order.filter(item => item !== id)]);
  }

  async function importFiles(files: File[]) {
    const pending = new Map(videos);
    const errors: string[] = [];
    for (const file of files) {
      try {
        if (/\.(txt|md)$/i.test(file.name)) {
          if (file.size > 8000) throw new Error('文案最多 2000 字');
          const text = (await file.text()).trim();
          const field = input.current;
          if (!field || !text) throw new Error('文案为空');
          const value = [field.value, text].filter(Boolean).join('\n');
          if (value.length > 2000) throw new Error('合并后的文案超过 2000 字');
          field.value = value;
          field.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) {
          if (!file.size) throw new Error('视频为空');
          const name = videoPrefix + file.name.replace(/[\r\n]/g, ' ');
          let label = name;
          for (let i = 2; pending.has(label) || all.includes(label); i++) label = name + ' (' + i + ')';
          pending.set(label, file);
        } else throw new Error('请选择 TXT、MD 或视频文件');
      } catch (e) { errors.push(file.name + '：' + (e instanceof Error ? e.message : '读取失败')); }
    }
    setVideos(pending);
    setNotice(errors.join('；'));
  }

  const clearDialog = useRef<HTMLDialogElement>(null);
  function clearPlan() {
    clearDialog.current?.close();
    const clips = all.filter(value => value.startsWith(videoPrefix));
    if (clips.length) void videoStore(store => {
      for (const clip of clips) store.delete(key + clip);
      return store.count();
    }).catch(() => setNotice('本地视频清理失败'));
    if (venueMode) saveLocations([]);
    persistPlan(groups.map(() => []), -1);
    const removed = new Set(selected.map(item => item.id));
    saveOrder(order.filter(id => !removed.has(id)));
    closeEditor();
  }

  function removeSelected({ group, value, id }: typeof selected[number]) {
    if (value.startsWith(videoPrefix)) {
      void videoStore(store => store.delete(key + value)).catch(() => setNotice('本地视频清理失败'));
    }
    if (group === -1) saveLocations(locations.filter(place => 'venue:' + place.id !== id));
    else change(group, plan[group].filter(item => item !== value));
    saveOrder(order.filter(item => item !== id));
    if (selected.length === 1) {
      if (sheet !== '主选项') dialog.current?.close();
      closeEditor();
    }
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
      setPlan(readDesignPlan(key));
      const ids = JSON.parse(localStorage.getItem(orderKey) ?? '[]');
      const saved = readMeadowIds();
      let orderIds = Array.isArray(ids) && ids.every(id => typeof id === 'string')
        ? ids.map(id => id === 'venue' && saved.length ? 'venue:' + saved[0] : id)
        : [];
      if (meadow) setLocationIds(saved);
      if (chapel) {
        const stored = readChapels(chapel.venues, chapel.storageKey);
        const picked = pickedVenue ? chapel.venues.find(place => place.id === pickedVenue) : undefined;
        if (picked) {
          // 从具体场地进入设计页时，直接把该场地放入设计框并保存。
          const locations = stored.some(place => place.id === picked.id) ? stored : [picked, ...stored];
          if (locations !== stored) {
            const list = locations.map(place => place.id);
            localStorage.setItem(chapel.storageKey, JSON.stringify(list));
            localStorage.setItem(chapel.storageKey + '.summary', JSON.stringify({
              style: chapel.style,
              suggestions: (chapel.suggestions ?? []).map(item => item.id).filter(id => list.includes(id)),
            }));
          }
          setChapels(locations);
          if (isVenue) scene.select(picked.id);
          const venueId = 'venue:' + picked.id;
          if (!orderIds.includes(venueId)) orderIds = [venueId, ...orderIds];
          localStorage.setItem(orderKey, JSON.stringify(orderIds));
          setEditing(true);
        } else {
          setChapels(stored);
          if (isVenue) scene.select(stored.length === 1 ? stored[0].id : '');
        }
        if (pickedVenue) {
          const url = new URL(window.location.href);
          url.searchParams.delete('venue');
          window.history.replaceState(null, '', url);
        }
      }
      setOrder(orderIds);
      lastGroup.current = Number(localStorage.getItem(key + '.last') ?? -1);
    } catch { setNotice('当前浏览器无法读取本地方案'); }
    finally { setLoaded(true); }
  }, [meadow, chapel, orderKey, key, pickedVenue]);

  function change(group: number, values: string[]) {
    const next = plan.map((list, i) => i === group ? values : list);
    persistPlan(next, group);
  }

  function persistPlan(next: string[][], group: number) {
    setPlan(next);
    lastGroup.current = group;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      if (chapel) localStorage.setItem(key + '.style', chapel.style ?? '');
      localStorage.setItem(key + '.last', String(group));
    }
    catch { setNotice('当前方案仅在本次打开时保留'); }
  }

  function place({ group, value, index }: { group: number; value: string; index?: number }, at?: number, reveal = true) {
    if (index !== undefined) {
      const ids = selected.map(item => item.id);
      const end = at ?? Math.min(visibleCards, ids.length);
      const [moved] = ids.splice(index, 1);
      ids.splice(end > index ? end - 1 : end, 0, moved);
      saveOrder(ids);
      return;
    }
    if (all.includes(value)) return;
    edit(group);
    if (plan[group].includes(value)) return;
    promote(group + ':' + value);
    change(group, [...plan[group], value]);
    if (reveal && index === undefined) requestAnimationFrame(() => folder.current?.scrollIntoView({ block: 'nearest' }));
  }

  function saveLocations(places: Venue[]) {
    const ids = places.map(place => place.id);
    if (isVenue && !ids.includes(scene.target)) scene.select();
    if (chapel) setChapels(places);
    else setLocationIds(ids);
    try {
      const storageKey = chapel?.storageKey ?? meadowKey;
      localStorage.setItem(storageKey, JSON.stringify(ids));
      if (chapel) localStorage.setItem(storageKey + '.summary', JSON.stringify({
        style: chapel.style, suggestions: suggestions.map(item => item.id).filter(id => ids.includes(id)),
      }));
    }
    catch { setNotice('当前选址仅在本次打开时保留'); }
  }

  function selectVenue(place?: Venue) {
    if (!place) return;
    if (isVenue) scene.select(place.id);
    if (locationIds.includes(place.id)) return;
    saveLocations([place, ...locations]);
    promote('venue:' + place.id);
    setEditing(true);
  }

  const drag = useDrag(main, (item, at) => {
    if ('action' in item) void scene.apply(item.value);
    else if ('meadowId' in item) selectVenue((chapel?.venues ?? featured).find(place => place.id === item.meadowId));
    else place(item, at, false);
  });
  const { bind, preview, suppressClick } = drag;
  const expanded = selected.length > 0 || editing || (!!preview && !preview.meadow);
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
    setBrowserOpen(kind === '主选项');
    setSheet(kind);
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
  }

  function heading(kind: '主选项' | '灵感') {
    return <div className={workspace.heading}>
      <h2 className="font-semibold lg:text-xl">{kind === '灵感' ? '推荐灵感' : kind}</h2>
      <button className="py-3 text-xs text-slate-500 lg:text-sm lg:hover:text-teal-700" aria-label={'查看全部' + kind} onClick={() => open(kind)}>查看全部　›</button>
    </div>;
  }

  function categories() {
    return <div data-categories className={workspace.rail}>
      {venueMode ? featured.map(place => {
        const { id, image, name } = place;
        return (
        <button key={id} aria-haspopup="dialog" aria-pressed={locationIds.includes(id)}
          style={{ touchAction: 'pan-x' }}
          {...bind({ meadowId: id, value: name, image })}
          className="relative select-none overflow-hidden rounded-xl bg-white text-center border-2 border-slate-200 lg:hover:shadow-md aria-pressed:border-teal-700"
          onClick={event => {
            if (event.detail && suppressClick.current) return;
            setDetail(place);
          }}>
          <Image unoptimized={!!chapel} src={image} alt="" draggable={false} width={420} height={300} sizes="(min-width: 1024px) 260px, 29vw" className={'h-0 min-h-14 w-full flex-1 ' + (chapel?.category === 'wine' ? 'object-contain' : 'object-cover')} />
          {locationIds.includes(id) && <span aria-hidden="true" className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-teal-800 text-white ring-2 ring-white">✓</span>}
          <span className="w-full truncate px-1 py-2.5 text-sm font-semibold">{name}</span>
        </button>
        );
      }) : groups.map(({ name, image }, i) => <button key={name} aria-haspopup="dialog" aria-pressed={all.includes(name)}
        {...bind({ group: i, value: name, image })}
        className={'overflow-hidden rounded-xl bg-white font-semibold border-2 border-transparent aria-pressed:border-teal-500' +
          ' touch-pan-x select-none'}
        onClick={event => {
          if (event.detail && suppressClick.current) return;
          setIdea({ value: name, group: i });
        }}>
        <img src={image} alt="" draggable={false} className={'w-full object-cover ' + 'min-h-[72px] h-0 flex-1'} />
        <span className="block py-2.5 text-[clamp(14px,3.85vw,15px)]">{name}</span>
      </button>)}
      {venueMode && (
        <button type="button" aria-haspopup="dialog" onClick={() => open('主选项')}
          className="justify-center gap-3 rounded-xl bg-white text-sm font-semibold text-neutral-950 active:bg-neutral-100">
          <span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-black text-white">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12h16m-6-6 6 6-6 6" />
            </svg>
          </span>
          查看更多
        </button>
      )}
    </div>;
  }

  return <main ref={main} onClick={event => {
    if (!(event.target as Element).closest('button, a, input, dialog, [data-drop], form')) closeEditor();
  }} className={workspace.shell + ' lg:text-base'}>
    {covers.map((src, i) => <Image unoptimized={!!chapel} key={i} width={180} height={184} sizes="90px" src={src} alt="" draggable={false}
      className={'lg:hidden absolute h-[92px] w-[90px] rounded-2xl border-[5px] border-white object-cover ' +
        (i ? 'left-[min(25%,108px)] top-6 rotate-[15deg]' : 'left-8 top-9 -rotate-[8deg]')} />)}
    <header className={workspace.header}>
      <button aria-label={returnPath ? '返回我的方案' : chapel ? '返回首页' : '返回上一页'} className="grid size-9 place-items-center rounded-full bg-white shadow-sm"
        onClick={() => returnPath ? router.replace(returnPath) : !chapel && window.history.length > 1 ? router.back() : router.replace(chapel && chapel.category !== 'venue' ? '/#' + chapel.category : '/')}>
        <img src={publicAsset('/order/back.svg')} alt="" width={20} height={20}/>
      </button>
      <div className="hidden lg:ml-4 lg:mr-auto lg:block"><p className="text-xl font-semibold tracking-tight">设计工作台</p><p className="mt-1 text-sm text-slate-500">选择、组合你的婚礼灵感</p></div>
      <Link className="rounded-full bg-white px-4 py-2 shadow-sm lg:px-5 lg:py-3 lg:text-sm" href={chapel ? '/order?source=design&category=' + chapel.category + '&style=' + encodeURIComponent(chapel.style) : meadow ? '/order?source=design&style=meadow' : '/order?source=design'}>我的方案</Link>
    </header>
    <div className={workspace.columns}>
    <section data-drop ref={folder} className={'relative isolate rounded-2xl bg-white px-5 pb-5 drop-shadow-sm lg:!bg-white lg:rounded-[28px] lg:p-6 lg:shadow-[0_16px_50px_rgba(38,64,62,0.08)] ' +
      'flex min-h-[198px] grow-[1.5] flex-col justify-evenly pt-[clamp(48px,7dvh,80px)] lg:min-h-[220px] lg:grow-0 lg:justify-start lg:pt-6' + (preview?.over ? ' ring-2 ring-teal-500' : '')}
      style={{ background: 'linear-gradient(transparent 60px,white 61px)' }}>
      <svg aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 w-full lg:hidden" height="100%" style={{ maxHeight: 310 }} viewBox="0 0 364 234" preserveAspectRatio="none">
        <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#e5faff"/><stop offset=".9" stopColor="white"/></linearGradient></defs>
        <path fill="url(#sky)" d="M0 54Q0 38 16 38H137C169 38 173 0 205 0H348Q364 0 364 16V218Q364 234 348 234H16Q0 234 0 218Z"/>
      </svg>
      <small className="absolute right-4 top-2.5 text-xs text-[#527880] lg:hidden">欧婚纪 · 婚礼设计</small>
      {!loaded ? <div aria-busy="true" /> : !expanded ? <>
        <WorkspaceCover category={chapel?.category} />
        <h1 className="break-words 2xl:text-[clamp(32px,1.7vw,44px)] 2xl:leading-snug 2xl:font-serif 2xl:text-white 2xl:tracking-wide text-xl font-semibold lg:mt-auto lg:text-center lg:text-2xl">{chapel ? '设计您的' + chapel.title : meadow ? '设计您的草原风格场地' : '设计您的婚礼'}</h1>
        {venueMode && <p aria-live="polite" className="mt-1 text-[13px] text-teal-800 lg:mt-2 lg:text-center lg:text-base 2xl:mt-4 2xl:text-lg 2xl:text-white">
          {preview?.meadow ? (preview.over ? '松开选择' : '拖到这里选择') + preview.value : chapel ? chapel.prompt : '选择一处草地，作为婚礼的背景'}
        </p>}
        <div className="mt-3 flex items-center justify-between lg:mb-auto lg:flex-col lg:gap-5">
          <svg className="lg:w-40 2xl:my-2 2xl:[&_path]:stroke-amber-100" width="46%" viewBox="0 0 162 29" aria-hidden="true"><path d="M2 26C58 0 116 1 87 16C58 26 79 4 160 9" stroke="#5ba4a0" fill="none"/></svg>
          <button className="rounded-full bg-neutral-950 px-5 py-2.5 text-[13px] text-white 2xl:bg-white 2xl:px-9 2xl:py-4 2xl:text-base 2xl:font-semibold 2xl:text-neutral-900 2xl:hover:bg-amber-50"
            onClick={() => edit(plan[lastGroup.current]?.length ? lastGroup.current : plan.findIndex(list => list.length))}>
            开始编排<span aria-hidden="true"> →</span>
          </button>
        </div>
      </> : <>
        <div className="mb-3 flex items-center justify-between">
          <h1 className="flex items-center gap-2 text-[17px] font-semibold lg:text-xl">
            {venueMode ? '我的编排' : groups[active]?.name ?? '我的编排'}
          </h1>
          {selected.length > 0 && <button className="ml-auto mr-4 text-xs text-teal-800" onClick={() => open('全部设计要素')}>全部设计要素</button>}
          {selected.length > 0 && <button className="mr-3 py-2 text-xs text-[#a64139]" onClick={() => clearDialog.current?.showModal()}>清空</button>}
          {editing && (!chapel || !selected.length) && <button className="text-teal-800" onClick={closeEditor}>{selected.length ? '完成' : '收起'}</button>}
        </div>
        {scene.active && scene.ready && !scene.visible && <button className="mb-2 self-start py-1 text-sm text-teal-800" onClick={scene.expand}>展开深海秘境预览</button>}
        {isVenue && locations.length > 1 && !scene.target && <p className="text-xs text-slate-500">请选择一处场地，在「全部设计要素」中开始预览</p>}
        {scene.visible ? <ScenePreview scene={scene} more={()=>open('灵感')} /> : selected.length ? <div data-plan-row className="grid grid-cols-4 gap-2.5 pt-3 lg:grid-cols-3 xl:grid-cols-4 lg:gap-3 lg:pt-4">
          {selected.slice(0, visibleCards).map((item, index) => {
            const { value, group, image, id } = item;
            const stack = overflow && index === visibleCards - 1;
            const custom = !stack && group >= 0 && !value.startsWith(videoPrefix);
            const Card = custom ? 'button' : 'div';
            const dragProps = bind({ group, value, image, index });
            return <div key={id} data-card={index}
              {...dragProps}
              onClick={event => {
                if (event.detail && suppressClick.current) return;
                if (stack) open('全部设计要素');
                else if (custom) setInspiration(item);
                else if (chapel && group === -1) setDetail(locations.find(place => 'venue:' + place.id === id) ?? null);
              }}
              className={'relative isolate select-none rounded-xl touch-none ' +
                (preview?.at === index ? 'ring-2 ring-teal-500' : '')}>
              {stack && selected.slice(visibleCards, visibleCards + 2).map((older, depth) =>
                <div key={older.id} aria-hidden="true" className="absolute inset-x-1 -z-10 h-2/3 overflow-hidden rounded-xl border-2 border-white shadow-md"
                  style={{ top: depth ? -13 : -7, transform: depth ? 'rotate(-4deg)' : 'rotate(5deg)', zIndex: -1 - depth }}>
                  <img src={older.image} alt="" draggable={false} className="size-full object-cover" />
                </div>)}
              <Card aria-haspopup={custom ? 'dialog' : undefined}
                className="h-full w-full overflow-hidden rounded-xl bg-white text-center shadow-sm focus-visible:outline-neutral-900">
                {value.startsWith(videoPrefix) ? <LocalVideo source={key + value} className="aspect-[87/76] max-h-[148px] lg:aspect-[4/3] lg:max-h-none w-full bg-black object-cover" /> :
                  <img src={image} alt="" draggable={false} className="aspect-[87/76] max-h-[148px] lg:aspect-[4/3] lg:h-[132px] lg:max-h-none w-full bg-slate-100 object-cover"/>}
                <span title={value} className="flex h-10 items-center justify-center px-1 text-[clamp(12px,3.25vw,13px)] lg:h-12 lg:px-2 lg:text-sm font-semibold leading-4"><span className="line-clamp-2 break-all">{value === '用鲜花布置迎宾区' ? '迎宾花艺' : value}</span></span>
              </Card>
              {stack && <button aria-label="展开全部设计要素" className="absolute inset-0 rounded-xl text-white">
                <span className="absolute bottom-[44px] left-1 rounded-full bg-black/65 px-2 py-0.5 text-xs">+{selected.length - visibleCards} ›</span>
              </button>}
              <button data-remove aria-label={'移除' + value} className="absolute right-1 top-1 size-6 rounded-full bg-white/90 text-base" onClick={event => {
                event.stopPropagation();
                removeSelected(item);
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
    {expanded && !scene.visible && <p className="hidden lg:mt-auto lg:block lg:pt-8 lg:text-sm lg:text-slate-400">拖入右侧选项，或点击加入更多</p>}
    </section>
    <div className={workspace.options}>
    {heading('主选项')}
    {categories()}
    {heading('灵感')}
    {isVenue ? <SceneIdeas scene={scene} count={locations.length} drag={drag} /> : lanes.map(([first, second], lane) => <div data-ideas key={first} className="-mx-[13px] mb-3 overflow-x-auto [scrollbar-width:none] lg:mx-0 lg:mb-2 lg:[scrollbar-width:thin] lg:pb-1">
      <div className={workspace.ideas}>
      {suggestions.length ? suggestions.slice(0,12).filter((_,i) => i % 2 === lane).map(item => (
        <button key={item.id} data-original-id={item.id} aria-pressed={locationIds.includes(item.id)}
          {...bind({meadowId:item.id, value:item.name, image:item.image})}
          className="flex h-11 max-w-[230px] shrink-0 touch-pan-x select-none items-center gap-2 rounded-xl bg-white px-3 lg:ring-1 lg:ring-inset lg:ring-slate-200 lg:hover:bg-teal-50 aria-pressed:ring-1 aria-pressed:ring-teal-700"
          onClick={e => { if (!e.detail || !suppressClick.current) setDetail(item); }}>
          <img alt="" loading="lazy" draggable={false} src={item.image} className="size-7 shrink-0 rounded-full object-cover"/>
          <span className="truncate">{item.name}</span>
          <span aria-hidden="true" className="text-teal-800">{locationIds.includes(item.id) ? '✓' : '→'}</span>
        </button>
      )) : [first,second].flatMap(i => groups[i].ideas.map(value => {
        const added = all.includes(value);
        const item = { value, group: active < 0 ? i : active, image: ideaImage };
        return <button key={value} {...bind(item)} aria-haspopup="dialog" aria-pressed={added} aria-label={value} className="flex h-11 shrink-0 touch-pan-x select-none items-center gap-3 rounded-xl bg-white px-4 lg:ring-1 lg:ring-inset lg:ring-slate-200 lg:hover:bg-teal-50 aria-pressed:bg-teal-50 aria-pressed:text-teal-800 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-teal-700"
          onClick={event => { if (!event.detail || !suppressClick.current) setIdea(item); }}>{value}<span aria-hidden="true" className={added ? 'font-semibold' : 'text-slate-400'}>{added ? '✓' : '→'}</span></button>;
      }))}
      </div>
    </div>)}
    </div>
    </div>
    <footer className={workspace.footer}>
      <input ref={picker} hidden type="file" multiple accept=".txt,.md,video/*,.mov,.m4v" onChange={event => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        if (files.length && scene.visible) scene.collapse();
        void importFiles(files);
      }} />
      {!!videos.size && <div className="mb-2 flex gap-3 overflow-x-auto rounded-xl bg-white p-2">
        {Array.from(videos, ([label, file]) => <div key={label} className="w-48 shrink-0">
          <LocalVideo source={file} controls className="h-24 w-full rounded-lg bg-black" />
          <div className="flex items-center gap-1"><span className="flex-1 truncate text-xs">{file.name}</span>
            <button aria-label={'移除附件' + file.name} className="size-8" onClick={() => {
              const next = new Map(videos);
              next.delete(label);
              setVideos(next);
            }}>×</button>
          </div>
        </div>)}
      </div>}
      <form className="flex cursor-text items-center gap-2 rounded-2xl bg-white p-2.5 shadow-lg ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-neutral-500"
        onClick={event => {
          if (event.target !== event.currentTarget && event.target !== input.current) return;
          if (scene.visible || input.current?.value.trim() || videos.size) return input.current?.focus();
          setSubmitted(parseIdeas(''));
        }}
        onSubmit={event => {
          event.preventDefault();
          const field = input.current;
          const value = [field?.value.trim(), ...videos.keys()].filter(Boolean).join('\n');
          if (!field || !value) return field?.focus();
          if (scene.visible && !videos.size) {
            const otherVenue = chapel?.venues.some(place => place.id !== sceneId && place.name.length >= 2 && value.includes(place.name));
            if (otherVenue) scene.redirect();
            else void scene.apply(value,true);
            return;
          }
          setSubmitted({ ...parseIdeas([...videos.keys()].join('\n')), input: field.value.trim() });
          field.value = '';
          field.style.height = '';
          field.blur();
        }}>
        <button type="button" aria-label="上传文案或视频" title="上传文案或视频" className="px-1 text-2xl" onClick={() => picker.current?.click()}>＋</button>
        <textarea ref={input} aria-label="自定义环节"
          onMouseDown={event => {
            // 空白入口由弹层接管焦点，避免先唤起底层键盘再切换输入框。
            if (!scene.visible && !event.currentTarget.value.trim() && !videos.size) event.preventDefault();
          }} rows={1} enterKeyHint="send"
          className="max-h-32 min-h-9 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-base leading-6 outline-none"
          placeholder="写下你的婚礼想法" maxLength={2000} required={!videos.size}
          onInput={event => {
            const field = event.currentTarget;
            field.style.height = 'auto';
            field.style.height = field.scrollHeight + 'px';
          }}
          onKeyDown={event => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }} />
        <button type="submit" aria-label="发送" className="size-9 rounded-full bg-black text-xl text-white">↑</button>
      </form>
      {notice && <p role="status">{notice}</p>}
    </footer>
    {preview && <div className={'pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full overflow-hidden rounded-xl shadow-lg ' +
      (preview.image ? 'w-[87px] bg-white pb-2 text-center font-semibold' : 'bg-black px-4 py-2 text-white')} style={{ left: preview.x, top: preview.y }}>
      {preview.image && <img alt="" src={preview.image} className="mb-2 h-[76px] w-full object-cover" />}
      {preview.value}
    </div>}
    {submitted && <TagSheet category={chapel?.category ?? 'venue'} initial={submitted} existing={selected.map(item => item.value)} defaultImage={defaultImage ?? ideaImage}
      close={() => setSubmitted(null)} confirm={async values => {
        const attachments = [...videos].filter(([label]) => values.includes(label));
        if (attachments.length) await videoStore(store => {
          for (const [label, file] of attachments) store.put(file, key + label);
          return store.count();
        });
        setVideos(new Map());
        setNotice('');
        const next = plan.map(list => [...list]);
        const ids: string[] = [];
        let last = 3;
        for (const value of values) {
          if (selected.some(item => item.value === value)) continue;
          const group = groups.findIndex(item => item.ideas.includes(value));
          last = group < 0 ? 3 : group;
          next[last].push(value);
          ids.unshift(last + ':' + value);
        }
        persistPlan(next, last);
        saveOrder([...ids, ...order.filter(id => !ids.includes(id))]);
        edit(last);
        setSubmitted(null);
        if (input.current) {
          input.current.value = '';
          input.current.style.height = '';
        }
        requestAnimationFrame(() => folder.current?.scrollIntoView({ block: 'nearest' }));
      }} />}
    <dialog ref={clearDialog} aria-labelledby="clear-title" className="fixed inset-0 m-auto w-[min(320px,90vw)] rounded-3xl bg-white p-6 text-[#15171a] backdrop:bg-slate-950/45">
      <h2 id="clear-title" className="text-lg font-semibold">清空我的编排？</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">将移除当前编排中的全部 {selected.length} 项{all.length > 0 ? '，包括其他风格共用的设计要素' : ''}。清空后无法恢复。</p>
      <div className="mt-5 flex gap-3">
        <button className="h-11 flex-1 rounded-full bg-neutral-100" onClick={() => clearDialog.current?.close()}>取消</button>
        <button className="h-11 flex-1 rounded-full bg-[#a64139] text-white" onClick={clearPlan}>确认清空</button>
      </div>
    </dialog>
    {inspiration && <DesignDetail inspiration added name={inspiration.value} image={inspiration.image}
      hint={inspiration.value} label="您的灵感" description="" {...inspiration.snapshot}
      onClose={() => setInspiration(null)} onToggle={() => removeSelected(inspiration)} />}
    {idea && <OptionDetail value={idea.value} added={!!addedIdea} onClose={() => setIdea(null)}
      onToggle={() => {
        dialog.current?.close();
        if (addedIdea) removeSelected(addedIdea);
        else place(idea);
      }} />}
    {detail && <OptionDetail key={detail.id} endpoint={chapel?.endpoint} location={detail}
      added={locationIds.includes(detail.id)} onClose={() => setDetail(null)}
      onToggle={() => {
        const inCatalog = !!chapel && dialog.current?.open && (sheet === '主选项' || sheet === '灵感');
        if (!inCatalog || detail.id === sceneId) dialog.current?.close();
        const venue = selected.find(item => item.id === 'venue:' + detail.id);
        if (venue) removeSelected(venue);
        else selectVenue(detail);
        if (!inCatalog) requestAnimationFrame(() => folder.current?.scrollIntoView({ block: 'nearest' }));
      }} />}
    <dialog ref={dialog} onClose={event => { if (event.target === event.currentTarget && !event.currentTarget.open) { setBrowserOpen(false); setSheet('主选项'); } }} aria-label={sheet === '灵感' ? '推荐灵感' : sheet} className={'fixed inset-x-0 bottom-0 top-auto mx-auto w-full rounded-t-3xl bg-[#f7f7fb] px-4 text-[#202330] backdrop:bg-slate-900/35 lg:inset-0 lg:m-auto lg:w-[calc(100%-64px)] lg:rounded-3xl lg:px-8 ' +
        (sheet === '主选项' ? 'h-[75dvh] max-h-none max-w-[640px] overflow-hidden open:flex open:flex-col lg:h-[min(800px,calc(100dvh-64px))] lg:max-h-[calc(100dvh-64px)] lg:max-w-[1000px]' : 'max-h-[86dvh] max-w-none pb-8 lg:max-h-[calc(100dvh-64px)] lg:max-w-[820px]')}
      onClick={event => { if (event.target === dialog.current && event.clientY < event.currentTarget.getBoundingClientRect().top) dialog.current?.close(); }}>
      <div className="sticky top-0 flex items-center justify-between bg-[#f7f7fb] py-4">
        <h2 className="text-lg font-semibold">{sheet === '灵感' ? '推荐灵感' : sheet === '主选项' ? '全部主选项' : sheet}</h2>
        <button aria-label="关闭" className="size-9 text-xl" onClick={() => dialog.current?.close()}>×</button>
      </div>
      {sheet === '全部设计要素' ? <ol className="grid gap-2">
        {selected.map((item, index) => <li key={item.id} className="flex items-center gap-3 rounded-xl bg-white p-2">
          {item.snapshot ? <button type="button" aria-haspopup="dialog" onClick={() => setInspiration(item)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <img src={item.image} alt="" className="size-14 rounded-lg object-cover"/>
            <span className="break-words">{item.value}</span>
          </button> : <>
          {item.value.startsWith(videoPrefix) ? <LocalVideo controls source={key + item.value} className="w-1/3 rounded-lg bg-black" /> :
            <img src={item.image} alt="" className="size-14 rounded-lg object-cover"/>}
          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{item.value}</span>
          </>}
          {isVenue && item.id === 'venue:' + sceneId && <button className="py-2 text-xs text-teal-800" onClick={()=>{
            scene.select(sceneId);
            dialog.current?.close();
          }}>预览此场地</button>}
          {index > 0 && <button className="p-2 text-xs text-teal-800" onClick={() => {
            promote(item.id);
            dialog.current?.close();
          }}>置顶</button>}
          <button aria-label={'移除' + item.value} className="size-9 text-lg text-slate-500" onClick={() => removeSelected(item)}>×</button>
        </li>)}
      </ol> : sheet === '主选项' ? (
        browserOpen && <OptionBrowser chapel={chapel && { endpoint: chapel.endpoint, style: chapel.style, countries: chapel.countries, features: chapel.features, ids: locationIds, show: setDetail }} meadow={venueMode} selected={meadow ? locations.map(place => place.name) : all}
          show={i => meadow ? setDetail(meadows[i]) : setIdea({ value: groups[i].name, group: i })} />
      ) : isVenue ? <SceneIdeas scene={scene} count={locations.length} drag={drag} close={()=>dialog.current?.close()} /> : suggestions.length ? <div className="grid grid-cols-2 gap-3 pb-6">
        {suggestions.map(item => <button key={item.id} onClick={() => setDetail(item)}
          aria-pressed={locationIds.includes(item.id)} className="overflow-hidden rounded-xl bg-white text-left aria-pressed:ring-2 aria-pressed:ring-teal-700">
          <img loading="lazy" src={item.image} alt="" className="h-32 w-full object-cover"/>
          <span className="block p-3">{item.name}</span>
        </button>)}
      </div> : groups.map(({ name, ideas }, i) => <div key={name} className="mb-4">
        <h3 className="mb-2 text-[13px] text-slate-600">{name}</h3>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">{ideas.map(value => {
            const group = active < 0 ? i : active;
            const added = all.includes(value);
            return <button key={value} aria-haspopup="dialog" aria-pressed={added} className="flex items-center justify-between rounded-xl bg-white p-2.5 text-left text-[13px] aria-pressed:bg-teal-50 aria-pressed:text-teal-800 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-teal-700"
              onClick={() => setIdea({ value, group })}>{value}<span>{added ? '✓' : '＋'}</span></button>;
          })}</div>
      </div>)}
    </dialog>
  </main>;
}
