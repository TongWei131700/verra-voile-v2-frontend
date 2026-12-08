'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { publicAsset } from '../../utils/public-asset';
import StyleHero from './components/style-hero';
import StylePicker from './components/style-picker';
import type { DesignDraft, Venue, VenueConnection, VenueSort, VenueStyle } from '../../graphql/generated';
import { DESIGN_DRAFT, LISTING_VENUES, SAVE_DESIGN_DRAFT } from '../../graphql/operations';
import { requestGraphQL } from './lib/graphql-client';

type DesignState = {
  venue: Venue;
  notes: string;
  status: 'loading' | 'ready' | 'saving' | 'load-error' | 'save-error';
};

export default function ListingPage({ styles, initialStyle, initialVenues }: {
  styles: VenueStyle[];
  initialStyle: string;
  initialVenues: VenueConnection;
}) {
  const [selected, setSelected] = useState(initialStyle);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<VenueSort>('FEATURED');
  const [country, setCountry] = useState('');
  const [draft, setDraft] = useState<DesignState | null>(null);
  const draftRequest = useRef<AbortController | null>(null);
  const pageRequest = useRef<AbortController | null>(null);
  const [listing, setListing] = useState(initialVenues);
  const [pending, setPending] = useState(false);
  const [listingError, setListingError] = useState('');
  const [retry, setRetry] = useState(0);
  const design = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLDialogElement>(null);
  const assistant = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const style = styles.find(option => option.slug === selected)!;
  const products = listing.nodes;
  const listingKey = JSON.stringify({ styleSlug: selected, search: query, countryCode: country || null, sort, first: 8 });

  useEffect(() => {
    pageRequest.current?.abort();
    if (selected === initialStyle && !query && !country && sort === 'FEATURED' && retry === 0) {
      setListing(initialVenues);
      setPending(false);
      setListingError('');
      return;
    }
    const controller = new AbortController();
    pageRequest.current = controller;
    setPending(true);
    setListingError('');
    const timer = setTimeout(() => {
      requestGraphQL<{ listingVenues: VenueConnection }>(LISTING_VENUES, { input: JSON.parse(listingKey) }, controller.signal)
        .then(result => { if (!controller.signal.aborted) setListing(result.listingVenues); })
        .catch(() => { if (!controller.signal.aborted) setListingError('场地暂时无法加载。'); })
        .finally(() => { if (!controller.signal.aborted) setPending(false); });
    }, 180);
    return () => {
      clearTimeout(timer);
      pageRequest.current?.abort();
    };
  }, [listingKey, selected, initialStyle, initialVenues, query, country, sort, retry]);

  async function loadMore() {
    const controller = new AbortController();
    pageRequest.current = controller;
    setPending(true);
    setListingError('');
    try {
      const { listingVenues } = await requestGraphQL<{ listingVenues: VenueConnection }>(
        LISTING_VENUES, { input: { ...JSON.parse(listingKey), after: listing.pageInfo.endCursor } }, controller.signal,
      );
      if (!controller.signal.aborted) setListing(previous => ({
        ...listingVenues,
        nodes: [...previous.nodes, ...listingVenues.nodes.filter(venue => !previous.nodes.some(item => item.id === venue.id))],
      }));
    } catch {
      if (!controller.signal.aborted) setListingError('无法加载更多场地。');
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  async function openDesign(venue: Venue) {
    draftRequest.current?.abort();
    const controller = new AbortController();
    draftRequest.current = controller;
    setDraft({ venue, notes: '', status: 'loading' });
    if (design.current && !design.current.open) design.current.showModal();
    try {
      const result = await requestGraphQL<{ designDraft: DesignDraft | null }>(DESIGN_DRAFT, { venueId: venue.id }, controller.signal);
      if (!controller.signal.aborted) setDraft({ venue, notes: result.designDraft?.notes ?? '', status: 'ready' });
    } catch {
      if (!controller.signal.aborted) setDraft({ venue, notes: '', status: 'load-error' });
    }
  }

  async function saveDraft() {
    if (!draft || (draft.status !== 'ready' && draft.status !== 'save-error')) return;
    const controller = new AbortController();
    draftRequest.current = controller;
    setDraft({ ...draft, status: 'saving' });
    try {
      await requestGraphQL(SAVE_DESIGN_DRAFT, { input: { venueId: draft.venue.id, notes: draft.notes } }, controller.signal);
      if (!controller.signal.aborted) design.current?.close();
    } catch {
      if (!controller.signal.aborted) setDraft({ ...draft, status: 'save-error' });
    }
  }

  return (
    <main className="min-h-dvh [overflow-anchor:none] bg-[#f5f7fc] text-[#1b2028]">
      <div className="mx-auto max-w-[1440px] px-5 pb-28 lg:px-[clamp(64px,6.67vw,96px)]">
        <section aria-labelledby="products-title">
          <StyleHero style={style} onOpenPicker={() => picker.current?.showModal()}>
            <label className="mt-4 flex h-14 max-w-[480px] items-center gap-3 rounded-full bg-[#eaeef6] px-4 focus-within:ring-2 focus-within:ring-blue-500 lg:mt-6">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-[23px] shrink-0"><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></svg>
              <input ref={search} type="search" aria-label={`搜索${style.name}风商品`} placeholder={`搜索${style.name}风商品`} value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#454f61]" />
            </label>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-2 pb-3 lg:mt-6 lg:pb-[18px]">
              <div>
                <h2 id="products-title" className="text-[22px] leading-tight font-bold lg:text-[28px]">商品列表</h2>
                <p aria-live="polite" className="mt-1 text-xs text-[#454f61]">共 {listing.totalCount} 件商品</p>
              </div>
              <div className="flex gap-2">
                <div className="relative">
                  <select aria-label="商品排序" value={sort} onChange={event => setSort(event.target.value as VenueSort)} className="h-11 rounded-xl border border-[#b8c2d5] w-full appearance-none bg-transparent pl-3 pr-8 text-xs">
                    <option value="FEATURED">默认排序</option>
                    <option value="NAME_ASC">名称正序</option>
                    <option value="NAME_DESC">名称倒序</option>
                  </select>
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-[#454f61]">
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </div>
                <select aria-label="按国家筛选" value={country} onChange={event => setCountry(event.target.value)} className="h-11 rounded-xl bg-[#dbe5fc] px-2 text-xs text-[#0b2854]">
                  <option value="">筛选</option>
                  {style.countries.map(option => <option key={option.code} value={option.code}>{option.name}</option>)}
                </select>
              </div>
            </div>
          </StyleHero>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            {products.map(venue => (
              <article key={venue.id} className="flex flex-col overflow-hidden rounded-[18px] border border-[#d9e0ee] bg-white/80">
                <div className="relative h-[130px] shrink-0 bg-[#eaeef6] lg:h-[172px]">
                  <Image src={venue.coverImage.url} alt={venue.coverImage.alt} fill unoptimized className="object-cover" />
                </div>
                <div className="flex flex-1 items-center gap-1.5 py-3 pr-2 pl-3 lg:gap-3 lg:px-4 lg:py-3.5">
                  <h3 className="min-w-0 flex-1 text-left text-sm leading-[22px] font-semibold">{venue.name}</h3>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-controls="listing-design"
                    aria-label={`设计${venue.name}`}
                    onClick={() => void openDesign(venue)}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-[#c6d4ed] bg-[#dbe5fc] px-2 text-[13px] font-semibold text-[#244775] hover:bg-[#d2dffa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 lg:px-3"
                  >
                    设计
                    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="hidden size-3.5 lg:block">
                      <path d="M3 8h9m-4-4 4 4-4 4" />
                    </svg>
                  </button>
                </div>
              </article>
            ))}
          </div>
          {pending && <p role="status" className="py-4 text-center text-sm">正在加载场地…</p>}
          {listingError && <p role="alert" className="py-4 text-center text-sm">{listingError} <button className="min-h-11 underline" onClick={() => setRetry(value => value + 1)}>重试</button></p>}
          {!pending && !listingError && products.length === 0 && <p className="py-12 text-center text-sm text-[#454f61]">没有符合条件的商品。</p>}
          {!pending && !listingError && listing.pageInfo.hasNextPage && (
            <div className="mt-5 text-center"><button className="min-h-11 rounded-xl bg-[#dbe5fc] px-4 text-sm" onClick={() => void loadMore()}>加载更多</button></div>
          )}
        </section>
      </div>

      <button type="button" aria-label="问 AI" aria-haspopup="dialog" onClick={() => assistant.current?.showModal()} className="fixed right-5 bottom-[calc(6rem+env(safe-area-inset-bottom))] grid size-[52px] place-items-center rounded-full bg-[#dbe5fc] hover:bg-[#bed0fb] lg:right-8 lg:size-14">
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#5075bf] opacity-0 motion-safe:animate-ping motion-safe:opacity-65 motion-safe:[animation-fill-mode:forwards] motion-safe:[animation-iteration-count:2]" />
        <picture aria-hidden="true" className="motion-safe:animate-bounce motion-safe:[animation-iteration-count:2]">
          <source media="(prefers-reduced-motion: no-preference)" srcSet={publicAsset('/listing/ai-sparkle.gif')} />
          <Image src={publicAsset('/listing/ai-sparkle.png')} alt="" width={28} height={28} unoptimized />
        </picture>
      </button>

      <StylePicker
        dialog={picker}
        styles={styles}
        selected={selected}
        onSelect={slug => {
          if (slug !== selected) {
            setSelected(slug);
            setQuery('');
            setCountry('');
          }
          picker.current?.close();
        }}
      />

      <dialog id="listing-design" ref={design} onClose={() => { draftRequest.current?.abort(); setDraft(null); }} aria-labelledby="listing-design-title" className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-3xl bg-white p-5 backdrop:bg-[#101622]/20">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="listing-design-title" className="text-lg font-bold">{draft ? `设计${draft.venue.name}` : '设计'}</h2>
            <p className="mt-1 text-sm text-[#454f61]">{style.name}风格</p>
          </div>
          <button type="button" className="size-10 shrink-0 rounded-full bg-[#eaeef6]" onClick={() => design.current?.close()} aria-label="关闭设计">×</button>
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="listing-design-notes">设计想法</label>
        <textarea
          id="listing-design-notes"
          rows={4}
          value={draft?.notes ?? ''}
          maxLength={2000}
          disabled={!draft || (draft.status !== 'ready' && draft.status !== 'save-error')}
          onChange={event => { if (draft) setDraft({ ...draft, notes: event.target.value }); }}
          placeholder="记录你想用的颜色、材质或搭配"
          className="mt-2 w-full resize-y rounded-xl border border-[#b8c2d5] p-3 text-sm"
        />
        {draft?.status === 'loading' && <p role="status" className="mt-2 text-sm">正在读取草稿…</p>}
        {draft?.status === 'load-error' && <p role="alert" className="mt-2 text-sm">草稿无法读取。 <button className="underline" onClick={() => void openDesign(draft.venue)}>重试</button></p>}
        {draft?.status === 'save-error' && <p role="alert" className="mt-2 text-sm">保存失败，请重试。</p>}
        <button type="button" className="mt-3 min-h-11 rounded-xl bg-[#0b2854] px-4 text-sm font-medium text-white disabled:opacity-50" disabled={!draft || (draft.status !== 'ready' && draft.status !== 'save-error')} onClick={() => void saveDraft()}>{draft?.status === 'saving' ? '保存中…' : '完成'}</button>
      </dialog>

      <dialog ref={assistant} aria-labelledby="listing-assistant-title" className="m-auto w-[calc(100%-40px)] max-w-[360px] rounded-3xl bg-white p-5 backdrop:bg-black/20">
        <div className="flex items-start justify-between gap-3">
          <h2 id="listing-assistant-title" className="text-lg font-bold">问 AI</h2>
          <button type="button" className="size-8 rounded-full bg-[#eaeef6]" onClick={() => assistant.current?.close()} aria-label="关闭">×</button>
        </div>
        <p className="mt-2 text-sm text-[#454f61]">AI 选购助手暂未开放。你可以先搜索当前风格的商品。</p>
        <button type="button" className="mt-4 rounded-xl bg-[#dbe5fc] px-3 py-2 text-sm text-[#0b2854]" onClick={() => {
          assistant.current?.close();
          search.current?.focus();
        }}>搜索商品</button>
      </dialog>
    </main>
  );
}
