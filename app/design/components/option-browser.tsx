import ChapelGrid from './chapel-grid';
import type { Venue } from '../plan-storage';
import { useEffect, useRef, useState } from 'react';
import { meadows } from '../mock/meadows';
import { groups } from '../mock/options';

const countries = [...new Set(meadows.map(place => place.country))];
const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '');

export default function OptionBrowser({ meadow, selected, show, chapel }: {
  chapel?: { endpoint: `/${string}`; style:string; features: string[]; countries: string[]; ids: string[]; show: (place: Venue) => void };
  meadow: boolean;
  selected: string[];
  show: (index: number) => void;
}) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [onlySelected, setOnlySelected] = useState(false);
  const [sort, setSort] = useState('default');
  const [count, setCount] = useState<number | null>(null);
  const applied = filters.length + features.length + Number(onlySelected);
  const params = new URLSearchParams({sort});
  if (chapel?.style && chapel.style !== 'chapel') params.set('style', chapel.style);
  if (query.trim()) params.set('q', query.trim());
  features.forEach(feature => params.append('feature', feature));
  filters.forEach(country => params.append('country', country));
  if (onlySelected) params.set('only','1');
  if (onlySelected || sort === 'chosen') chapel?.ids.forEach(id => params.append('id', id));
  const items = (meadow ? meadows : groups).map((item, index) => ({
    ...item, index, chosen: selected.includes(item.name),
    country: 'country' in item ? item.country : '',
    keywords: 'local' in item ? [item.name, item.local, item.country, item.hint] : [item.name, item.hint, ...item.ideas],
  })).filter(item => (!onlySelected || item.chosen) &&
    (!filters.length || filters.includes(item.country)) &&
    item.keywords.some(word => normalize(word).includes(normalize(query))));
  if (sort === 'chosen') items.sort((a, b) => Number(b.chosen) - Number(a.chosen));
  if (sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  if (sort === 'country') items.sort((a, b) => a.country.localeCompare(b.country, 'zh-CN'));
  const chip = 'shrink-0 rounded-full bg-white px-4 py-2 text-[13px] aria-pressed:bg-black aria-pressed:text-white';
  function reset() {
    setQuery('');
    setFilters([]);
    setFeatures([]);
    setOnlySelected(false);
  }

  return <div className="flex min-h-0 flex-1 flex-col">
    <label className="flex h-11 shrink-0 items-center gap-2.5 rounded-2xl bg-white px-4 text-slate-400 focus-within:ring-1 focus-within:ring-slate-400">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6" strokeLinecap="round"/>
      </svg>
      <input type="search" aria-label="搜索主选项" placeholder={meadow ? '搜索名称、地区或特色' : '搜索婚礼环节或灵感'}
        className="min-w-0 flex-1 bg-transparent text-base text-neutral-900 outline-none placeholder:text-sm placeholder:text-slate-400"
        value={query} onChange={event => setQuery(event.target.value)} />
    </label>
    <div className="mt-3 flex shrink-0 items-center gap-2">
      {chapel && <button aria-haspopup="dialog" onClick={() => setFilterOpen(true)}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-medium ring-1 ring-inset ring-black/10">
        筛选
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
          <circle cx="10" cy="10" r="8.75"/><path d="M5.5 6.5h9L11 10.6v3.6l-2 .9v-4.5z"/>
        </svg>
        {applied > 0 && <span className="rounded-full bg-black px-1.5 text-xs leading-5 text-white">{applied}</span>}
      </button>}
      <div className="flex min-w-0 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button className={chip} aria-pressed={!applied} onClick={reset}>全部</button>
        {meadow && (chapel?.countries ?? countries).map(country => <button key={country} className={chip} aria-pressed={filters.includes(country)}
          onClick={() => setFilters(filters.includes(country) ? filters.filter(value => value !== country) : [...filters, country])}>{country}</button>)}
        <button className={chip} aria-pressed={onlySelected} onClick={() => setOnlySelected(!onlySelected)}>已选</button>
      </div>
    </div>
    {filterOpen && chapel && <VenueFilters countries={chapel.countries} features={chapel.features}
      initial={{ countries: filters, features, onlySelected }} close={() => setFilterOpen(false)}
      apply={draft => {
        setFilters(draft.countries);
        setFeatures(draft.features);
        setOnlySelected(draft.onlySelected);
        setFilterOpen(false);
      }} />}
    <div className="flex shrink-0 items-center justify-between text-[13px]">
      <span role="status" className="text-slate-500">共 {chapel ? count ?? '…' : items.length} {meadow && !chapel ? '处场地' : '个选项'}</span>
      <SortPicker meadow={meadow} sort={sort} change={setSort} />
    </div>
    {chapel ? <ChapelGrid endpoint={chapel.endpoint} key={params.toString()} query={params.toString()} chosen={chapel.ids} show={chapel.show} reset={reset} onTotal={setCount} /> :
    <div key={JSON.stringify([query, filters, onlySelected, sort])} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-[max(20px,env(safe-area-inset-bottom))]">
      {items.length ? <div className="grid grid-cols-2 gap-3 p-0.5 lg:grid-cols-4">
        {items.map(item => <button key={item.name} aria-haspopup="dialog" aria-pressed={item.chosen}
          onClick={() => show(item.index)} className="relative overflow-hidden rounded-2xl bg-white text-sm font-semibold border-2 border-transparent aria-pressed:border-teal-800">
          <img src={item.image} alt="" className="aspect-[1.65] w-full object-cover" />
          {item.chosen && <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-teal-800 text-white ring-2 ring-white">✓</span>}
          <span className="block py-3">{item.name}</span>
        </button>)}
      </div> : <div className="grid h-full place-content-center justify-items-center gap-4 text-sm text-slate-500">
        <p>{onlySelected && !query && !filters.length ? '暂无已选项' : '没有符合条件的选项'}</p>
        <button className="rounded-full bg-white px-5 py-2 text-neutral-900" onClick={reset}>清除筛选</button>
      </div>}
    </div>}
  </div>;
}

function SortPicker({ meadow, sort, change }: {
  meadow: boolean; sort: string; change: (value: string) => void;
}) {
  const options = [
    ['default', '默认排序'], ['chosen', '已选优先'], ['name', '名称拼音'],
    ...(meadow ? [['country', '国家排序']] : []),
  ];
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const current = options.find(([key]) => key === sort)?.[1];
  return <div ref={root} className="relative" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} aria-label={'排序，' + current} aria-expanded={open}
      className="flex h-11 items-center gap-1.5 font-medium" onClick={() => setOpen(!open)}>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16V4L3 7m3-3 3 3m5-3v12l-3-3m3 3 3-3"/></svg>
      {current}
      <svg width="14" height="14" viewBox="0 0 16 16" className={open ? 'rotate-180' : ''} aria-hidden="true">
        <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </button>
    {open && <div role="group" aria-label="排序方式"
      className="absolute right-0 top-full z-20 w-44 overflow-y-auto rounded-2xl bg-white p-1.5 shadow-[0_8px_32px_#10182826] ring-1 ring-black/5 [scrollbar-width:none]"
      style={{ maxHeight: 'max(96px, calc(75dvh - 220px))' }}>
      {options.map(([key, label]) => <button key={key} aria-pressed={sort === key}
        className="flex h-11 w-full items-center justify-between rounded-xl px-3 text-sm text-neutral-700 hover:bg-neutral-50 aria-pressed:bg-neutral-100 aria-pressed:font-semibold aria-pressed:text-black"
        onClick={() => { change(key); setOpen(false); trigger.current?.focus(); }}>
        {label}
        {sort === key && <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </button>)}
    </div>}
  </div>;
}

type FilterSelection = { countries: string[]; features: string[]; onlySelected: boolean };

function VenueFilters({ countries, features, initial, close, apply }: {
  countries: string[]; features: string[]; initial: FilterSelection;
  close: () => void; apply: (draft: FilterSelection) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(initial);
  useEffect(() => { ref.current?.showModal(); }, []);

  function section(key: 'countries' | 'features', title: string, values: string[]) {
    const current = draft[key];
    return <fieldset className="mb-6">
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      <div className="grid grid-cols-3 gap-2">
        {values.map(value => <button key={value} aria-pressed={current.includes(value)}
          className="min-h-10 rounded-xl bg-white px-1 py-2 text-[13px] aria-pressed:bg-black aria-pressed:text-white"
          onClick={() => setDraft({ ...draft, [key]: current.includes(value) ? current.filter(x => x !== value) : [...current, value] })}>
          {value}
        </button>)}
      </div>
    </fieldset>;
  }

  return <dialog ref={ref} aria-label="筛选选项" onClose={close}
    onClick={event => { if (event.target === ref.current && event.clientY < event.currentTarget.getBoundingClientRect().top) close(); }}
    className="fixed inset-x-0 top-auto bottom-0 mx-auto h-[75dvh] max-h-none w-full max-w-[640px] overflow-hidden rounded-t-3xl lg:inset-0 lg:m-auto lg:h-[min(600px,calc(100dvh-64px))] lg:max-h-[calc(100dvh-64px)] lg:w-[calc(100%-64px)] lg:max-w-[720px] lg:rounded-3xl bg-[#f7f7fb] p-0 text-neutral-900 backdrop:bg-slate-950/30">
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between px-5 py-4">
        <h2 className="text-lg font-semibold">筛选选项</h2>
        <button aria-label="关闭筛选" className="size-9 rounded-full bg-white text-xl" onClick={close}>×</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <label className="mb-5 flex h-11 items-center justify-between rounded-xl bg-white px-4 text-sm">
          仅看已选
          <input type="checkbox" className="size-4 accent-black" checked={draft.onlySelected}
            onChange={e => setDraft({ ...draft, onlySelected: e.target.checked })} />
        </label>
        {countries.length > 0 && section('countries', '国家与地区', countries)}
        {section('features', '特色与分类', features)}
      </div>
      <footer className="flex gap-3 px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
        <button className="h-12 flex-1 rounded-full bg-white font-semibold" onClick={() => setDraft({ countries: [], features: [], onlySelected: false })}>重置</button>
        <button className="h-12 flex-[1.6] rounded-full bg-black font-semibold text-white" onClick={() => apply(draft)}>查看结果</button>
      </footer>
    </div>
  </dialog>;
}
