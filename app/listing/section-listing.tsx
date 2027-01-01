'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { enterDesign } from '../design/design-navigation';
import DesignPending from '../design/design-pending';
import TagSheet, { parseIdeas } from '../design/components/tag-sheet';
import { groups as ideaGroups } from '../design/mock/options';
import { modulePlanKey, readDesignPlan } from '../design/plan-storage';
import { moduleCover } from '../../utils/design-sections';
import ListingFilter from './components/listing-filter';
import ListingGrid from './components/listing-grid';
import { sectionConfigs, type ListingFilterGroup } from './section-config';
import type { Category, CategoryListing } from '../../server/design/categories';

type Props = {
  category: Category;
  listing: CategoryListing | null;
  cover: string;
  anchor: string;
  heading: string;
};

const TYPE_PREVIEW = 4;
const toggleValue = (values: string[], value: string) => values.includes(value)
  ? values.filter(item => item !== value)
  : [...values, value];

// 七个首页板块共用的深色市场列表页：静态分类折叠、目录接口虚拟滚动、筛选抽屉、灵感面板与设计页直达链接。
export default function SectionListing({ category, listing, cover, anchor, heading }: Props) {
  const router = useRouter();
  const config = sectionConfigs[category];
  const storageKey = 'verra.design.catalog.' + category;
  const headerRef = useRef<HTMLElement>(null);
  const pendingAnchor = useRef<string | null>(null);
  const [activeGroup, setActiveGroup] = useState('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [existingIdeas, setExistingIdeas] = useState<string[]>([]);
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [facets, setFacets] = useState<ListingFilterGroup[]>([]);
  const [resultTotal, setResultTotal] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const keyword = query.trim().toLowerCase();
  const tabs = listing ? [{ key: 'all', title: '全部', english: 'All' }, ...listing.groups] : [];
  const activeFilterCount = Object.values(filters).reduce((sum, values) => sum + values.length, 0);
  const dataGroup = listing?.groups.find(group => group.source === 'destinations' || group.source === 'catalog');
  const showFilter = !!dataGroup && (activeGroup === 'all' || activeGroup === dataGroup.key);
  // 每个列表历史条目单独保存浏览状态，搜索词与筛选条件不传给公开的设计链接。
  const restoreScroll = useRef<number | null>(null);
  function remember(href: string) {
    const snapshot = { category, activeGroup, expanded, filters, searching, query, top: window.scrollY };
    history.replaceState({ ...history.state, listingView: snapshot }, '');
    enterDesign('listing', href);
  }
  useLayoutEffect(() => {
    const saved = history.state?.listingView;
    if (saved?.category !== category) return;
    setActiveGroup(saved.activeGroup);
    setExpanded(saved.expanded);
    setSearching(saved.searching);
    setQuery(saved.query);
    setFilters(saved.filters);
    restoreScroll.current = saved.top;
  }, [category]);
  useEffect(() => {
    // 等虚拟网格按总数撑开页面，避免恢复深处的卡片时被骨架屏截断。
    if (restoreScroll.current === null || (showFilter && resultTotal === null)) return;
    const frame = requestAnimationFrame(() => {
      if (restoreScroll.current === null) return;
      window.scrollTo({ top: restoreScroll.current, behavior: 'instant' });
      restoreScroll.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [showFilter, resultTotal]);

  const closeFilter = useCallback(() => setFilterOpen(false), []);
  const toggleFilter = useCallback((key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: toggleValue(prev[key] ?? [], value) }));
  }, []);
  const clearFilters = useCallback(() => setFilters({}), []);
  function openIdeas() {
    try { setExistingIdeas(readDesignPlan(modulePlanKey(storageKey)).flat()); }
    catch { setExistingIdeas([]); }
    setIdeasOpen(true);
  }

  useEffect(() => {
    const key = pendingAnchor.current;
    if (!key) return;
    pendingAnchor.current = null;
    const anchorHeading = document.getElementById(`listing-group-${key}`);
    if (!anchorHeading) return;
    const offset = (headerRef.current?.offsetHeight ?? 0) + 12;
    const top = window.scrollY + anchorHeading.getBoundingClientRect().top - offset;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
  });

  function toggleGroupExpanded(key: string) {
    if (expanded[key]) pendingAnchor.current = key;
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  }

  const groups = useMemo(() => {
    if (!listing) return [];
    return listing.groups
      .filter(group => activeGroup === 'all' || group.key === activeGroup)
      .map(group => group.source
        ? group
        : {
            ...group,
            items: keyword
              ? group.items.filter(item => [item.name, item.english ?? ''].some(text => text.toLowerCase().includes(keyword)))
              : group.items,
          })
      .filter(group => group.source || !keyword || group.items.length > 0);
  }, [listing, activeGroup, keyword]);

  return (
    <main className="min-h-svh bg-[#0a0a0a] font-sans text-white [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-white [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4 [&_button:focus-visible]:outline-white">
      <div className="mx-auto w-full max-w-[560px] px-4 pt-2 pb-16 md:max-w-[900px] md:px-6 lg:max-w-[1200px] lg:px-8 xl:max-w-[1360px] xl:px-12">
        <header ref={headerRef} className="sticky top-0 z-30 flex h-14 items-center justify-center bg-[#0a0a0a] xl:h-20 xl:justify-start xl:pl-16 xl:border-b xl:border-white/10">
          <Link prefetch={false} href={anchor} aria-label="返回首页" className="absolute left-0 flex h-11 w-11 items-center justify-center rounded-full text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 5.5 8 12l6.5 6.5" />
            </svg>
          </Link>
          <h1 className="text-[19px] leading-none font-semibold tracking-[0.01em] xl:text-[24px] xl:tracking-[0.06em]">{heading}</h1>
        </header>

        {listing && (
          <div className="mt-5 flex items-center gap-3 xl:mt-8 xl:gap-5">
            <button
              type="button"
              aria-label="搜索类别"
              aria-expanded={searching}
              onClick={() => { setSearching(open => !open); setQuery(''); }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#1c1c1c] text-white transition-colors hover:bg-[#262626]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-5 overflow-x-auto">
              {tabs.map(tab => {
                const active = activeGroup === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveGroup(tab.key)}
                    className={`relative flex h-11 shrink-0 items-center text-[15px] whitespace-nowrap transition-colors ${active ? 'text-white' : 'text-[#8c8c8c] hover:text-[#c9c9c9]'}`}
                  >
                    {tab.title}
                    {active && <span aria-hidden="true" className="absolute bottom-[3px] left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full bg-white" />}
                  </button>
                );
              })}
            </div>
            {showFilter && (
              <button
                type="button"
                aria-label="筛选"
                aria-haspopup="dialog"
                aria-expanded={filterOpen}
                onClick={() => setFilterOpen(true)}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-[#1c1c1c] px-3.5 text-[14px] font-medium text-white transition-colors hover:bg-[#262626]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
                  <circle cx="16" cy="7" r="2" />
                  <circle cx="8" cy="17" r="2" />
                </svg>
                <span>筛选</span>
                {activeFilterCount > 0 && (
                  <span data-filter-badge aria-hidden="true" className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[10px] leading-none font-semibold text-black">{activeFilterCount}</span>
                )}
              </button>
            )}
          </div>
        )}

        {searching && listing && (
          <input
            type="search"
            aria-label="搜索类别"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="搜索类别"
            className="mt-3 h-12 w-full rounded-[16px] bg-[#1c1c1c] px-4 text-[15px] text-white placeholder:text-[#7a7a7a] focus:outline-2 focus:outline-offset-2 focus:outline-white/60"
          />
        )}

        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={ideasOpen}
          onClick={openIdeas}
          className="mt-5 flex w-full items-center justify-between gap-4 rounded-[24px] bg-[#1c1c1c] px-5 py-5 text-left transition-colors hover:bg-[#232323]"
        >
          <span className="min-w-0">
            <span className="block text-[13px] leading-none tracking-[0.02em] text-[#c39b93]">{config.eyebrow}</span>
            <span className="mt-2 block text-[18px] leading-[1.35] text-white">{config.banner}</span>
          </span>
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-white text-black">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </button>

        {listing === null ? (
          <div className="mt-10 rounded-[24px] bg-[#1c1c1c] px-6 py-8 text-center">
            <p role="status" className="text-[15px] text-white">分类暂时无法加载</p>
            <form method="get" className="mt-4">
              <input type="hidden" name="category" value={category} />
              <button className="min-h-11 rounded-full bg-white px-6 text-[14px] font-medium text-black">重试</button>
            </form>
          </div>
        ) : groups.length === 0 ? (
          <p role="status" className="mt-10 text-center text-[14px] text-[#8e8e8e]">没有匹配的类别</p>
        ) : (
          <div>
            {groups.map(group => {
              const source = group.source;
              const open = !!expanded[group.key];
              const collapsible = !source && group.items.length > TYPE_PREVIEW;
              const collapsed = collapsible && !open;
              const visibleItems = collapsed ? group.items.slice(0, TYPE_PREVIEW) : group.items;
              return (
              <section key={group.key} aria-labelledby={`listing-group-${group.key}`} className="mt-7">
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 id={`listing-group-${group.key}`} className="text-[15px] leading-none font-medium text-white">{group.title}</h2>
                  <span lang="en" className="text-[11px] tracking-[0.14em] text-[#8e8e8e] uppercase">{group.english}</span>
                </div>
                {source ? (
                  <ListingGrid
                    label={group.title}
                    mode={source === 'destinations' ? 'destinations' : 'catalog'}
                    category={category}
                    query={query}
                    filters={filters}
                    errorText={config.gridError}
                    emptyText={config.gridEmpty}
                    onDesign={remember}
                    onFacets={setFacets}
                    onTotal={setResultTotal}
                  />
                ) : (
                  <>
                    <ul id={`listing-group-${group.key}-list`} aria-label={group.title} className="grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 md:gap-x-5 lg:grid-cols-4">
                      {visibleItems.map(item => {
                        const href = item.category && item.style
                          ? { pathname: '/design', query: { category: item.category, style: item.style } }
                          : null;
                        const src = item.image || cover;
                        const body = (
                          <>
                            <div className="relative aspect-square overflow-hidden rounded-[22px] bg-[#1a1a1a]">
                              <Image
                                src={src}
                                alt=""
                                fill
                                unoptimized={src.startsWith('https://')}
                                sizes="(min-width: 1200px) 280px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 560px) 264px, 50vw"
                                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10" />
                            </div>
                            <div className="mt-2.5 px-0.5">
                              <h3 className="text-[16px] leading-[1.35] font-medium break-words text-white">{item.name}</h3>
                              {href
                                ? item.english && <p lang="en" className="mt-1 text-[13px] leading-none text-[#8e8e8e]">{item.english}</p>
                                : <p className="mt-1 text-[13px] leading-none text-[#8e8e8e]">筹备中</p>}
                            </div>
                          </>
                        );
                        return (
                          <li key={item.key}>
                            {href ? (
                              <Link prefetch={false} href={href} onNavigate={() => remember('/design?' + new URLSearchParams(href.query))} className="group block">
                                {body}
                                <DesignPending />
                              </Link>
                            ) : (
                              <div className="group block">{body}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {collapsible && (
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`listing-group-${group.key}-list`}
                        onClick={() => toggleGroupExpanded(group.key)}
                        className="mt-5 flex h-12 w-full items-center justify-center gap-1.5 rounded-[16px] bg-[#1c1c1c] text-[14px] font-medium text-white transition-colors hover:bg-[#262626]"
                      >
                        {open ? '收起' : '展开更多'}
                        <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </button>
                    )}
                  </>
                )}
              </section>
              );
            })}
          </div>
        )}
      </div>
      {ideasOpen && (
        <TagSheet category={category}
          title={config.sheetTitle}
          prompt={config.prompt}
          placeholder={config.placeholder}
          defaultImage={moduleCover(category)}
          closeLabel={config.closeLabel}
          recommendations={config.recommendations}
          initial={parseIdeas('')}
          existing={existingIdeas}
          close={() => setIdeasOpen(false)}
          confirm={async values => {
            try {
              const key = modulePlanKey(storageKey);
              const plan = readDesignPlan(key);
              const next = plan.map(list => [...list]);
              const ids: string[] = [];
              let last = 3;
              for (const value of values) {
                if (plan.some(list => list.includes(value))) continue;
                const group = ideaGroups.findIndex(item => item.ideas.includes(value));
                last = group < 0 ? 3 : group;
                next[last].push(value);
                ids.unshift(last + ':' + value);
              }
              localStorage.setItem(key, JSON.stringify(next));
              localStorage.setItem(key + '.last', String(last));
              const stored: unknown = JSON.parse(localStorage.getItem(storageKey + '.order') ?? '[]');
              const order = Array.isArray(stored)
                ? stored.filter((id): id is string => typeof id === 'string' && !ids.includes(id))
                : [];
              localStorage.setItem(storageKey + '.order', JSON.stringify([...ids, ...order]));
            } catch {}
            setIdeasOpen(false);
            const href = '/design?category=' + category;
            remember(href);
            router.push(href);
          }}
        />
      )}
      {filterOpen && (
        <ListingFilter
          groups={facets}
          selected={filters}
          total={resultTotal}
          viewLabel={config.filterView(resultTotal)}
          onToggle={toggleFilter}
          onClear={clearFilters}
          onClose={closeFilter}
        />
      )}
    </main>
  );
}
