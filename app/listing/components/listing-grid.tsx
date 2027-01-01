'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { publicAsset } from '../../../utils/public-asset';
import type { Category } from '../../../server/design/categories';
import type { ListingCard } from '../../../server/design/listings';
import type { ListingFilterGroup } from '../section-config';

const PAGE_SIZE = 20;
const GAP_Y = 28;
const TEXT_BLOCK = 32;
const OVERSCAN_ROWS = 1;

type Mode = 'destinations' | 'catalog';
type Payload = {
  items: ListingCard[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  facets?: ListingFilterGroup[] | { countries: { value: string; count: number }[]; venueTypes: { value: string; count: number }[] };
};

type Props = {
  label: string;
  mode: Mode;
  category: Category;
  query: string;
  filters: Record<string, string[]>;
  errorText: string;
  emptyText: string;
  onDesign: (href: string) => void;
  onFacets?: (groups: ListingFilterGroup[]) => void;
  onTotal?: (total: number) => void;
};

function normalizeFacets(mode: Mode, facets: Payload['facets']): ListingFilterGroup[] {
  if (!facets) return [];
  // 筛选不提供国家维度：目录接口过滤国家分组，场地仅保留场地类型。
  if (mode === 'catalog') return (facets as ListingFilterGroup[]).filter(group => group.key !== 'country');
  const source = facets as { venueTypes?: { value: string; count: number }[] };
  return [
    {
      key: 'venueType', title: '场地类型', english: 'Venue Type',
      options: (source.venueTypes ?? []).map(option => ({ value: option.value, label: option.value, count: option.count })),
    },
  ];
}

// 板块数据分组从接口分页读取，仅渲染当前视口附近的卡片行。
export default function ListingGrid({
  label, mode, category, query, filters, errorText, emptyText, onDesign, onFacets, onTotal,
}: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  const [items, setItems] = useState<ListingCard[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState(0);
  const [appliedKey, setAppliedKey] = useState('');
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [metrics, setMetrics] = useState({ top: 0, width: 0, scrollY: 0, height: 0, viewportWidth: 0 });

  const trimmed = query.trim();
  const [debounced, setDebounced] = useState(trimmed);
  useEffect(() => {
    if (trimmed === debounced) return;
    const timer = setTimeout(() => setDebounced(trimmed), 160);
    return () => clearTimeout(timer);
  }, [trimmed, debounced]);

  const queryKey = JSON.stringify([debounced, Object.keys(filters).sort().map(key => [key, [...filters[key]].sort()])]);

  useEffect(() => {
    const keyChanged = queryKey !== appliedKey;
    const pageToLoad = keyChanged ? 1 : page;
    if (!keyChanged && page <= loadedPage) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(pageToLoad), pageSize: String(PAGE_SIZE), q: debounced });
    for (const [key, values] of Object.entries(filters)) {
      for (const value of values) params.append(key, value);
    }
    const endpoint = mode === 'destinations' ? publicAsset('/api/design/destinations') : publicAsset(`/api/design/listing/${category}`);
    setFailed(false);
    fetch(endpoint + '?' + params.toString(), { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Listing unavailable');
        return response.json() as Promise<Payload>;
      })
      .then(payload => {
        if (controller.signal.aborted) return;
        setAppliedKey(queryKey);
        setPage(pageToLoad);
        setLoadedPage(pageToLoad);
        setTotal(payload.total);
        onFacets?.(normalizeFacets(mode, payload.facets));
        onTotal?.(payload.total);
        setItems(old => pageToLoad === 1
          ? payload.items
          : [...old, ...payload.items.filter(item => !old.some(prev => prev.slug === item.slug))]);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [queryKey, debounced, filters, page, retry, appliedKey, loadedPage, onFacets, onTotal, mode, category]);

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const rect = list.getBoundingClientRect();
    const next = {
      top: rect.top + window.scrollY,
      width: rect.width,
      scrollY: window.scrollY,
      height: window.innerHeight,
      viewportWidth: window.innerWidth,
    };
    setMetrics(prev => prev.top === next.top && prev.width === next.width
      && prev.scrollY === next.scrollY && prev.height === next.height && prev.viewportWidth === next.viewportWidth ? prev : next);
  }, []);

  useEffect(() => {
    measure();
  });

  const listVisible = !failed && total !== 0 && !(total === null);
  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    if (listRef.current) observer.observe(listRef.current);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [measure, listVisible]);

  const columns = metrics.viewportWidth >= 1024 ? 4 : metrics.viewportWidth >= 768 ? 3 : 2;
  const gapX = metrics.viewportWidth >= 768 ? 20 : 12;
  const colWidth = metrics.width > 0 ? (metrics.width - gapX * (columns - 1)) / columns : 0;
  const stride = colWidth > 0 ? colWidth + TEXT_BLOCK + GAP_Y : 0;
  const safeStride = stride > 0 ? stride : 1;
  const totalRows = total === null ? 0 : Math.ceil(total / columns);
  const loadedRows = Math.ceil(items.length / columns);
  const more = total !== null && items.length < total;
  const relTop = metrics.scrollY - metrics.top;
  const relBottom = relTop + metrics.height;
  const rawFirst = Math.max(0, Math.floor(relTop / safeStride) - OVERSCAN_ROWS);
  const first = Math.min(rawFirst, totalRows);
  const last = Math.min(totalRows, Math.max(first, Math.ceil(relBottom / safeStride) + OVERSCAN_ROWS));
  const renderEnd = Math.ceil(relBottom / safeStride) + OVERSCAN_ROWS;

  useEffect(() => {
    if (!more || failed || page !== loadedPage || loadedRows === 0) return;
    if (renderEnd >= loadedRows) setPage(loadedPage + 1);
  }, [more, failed, page, loadedPage, loadedRows, renderEnd]);

  if (failed) {
    return (
      <div className="mt-2 rounded-[24px] bg-[#1c1c1c] px-6 py-8 text-center">
        <p role="status" className="text-[15px] text-white">{errorText}</p>
        <button
          type="button"
          onClick={() => { setFailed(false); setRetry(value => value + 1); }}
          className="mt-4 min-h-11 rounded-full bg-white px-6 text-[14px] font-medium text-black"
        >
          重试
        </button>
      </div>
    );
  }

  if (total === 0) {
    return <p role="status" className="mt-2 rounded-[24px] bg-[#1c1c1c] px-6 py-10 text-center text-[14px] text-[#8e8e8e]">{emptyText}</p>;
  }

  if (total === null || colWidth <= 0) {
    return (
      <ul ref={listRef} aria-label={label} className="grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 md:gap-x-5 lg:grid-cols-4">
        {Array.from({ length: 6 }, (_, index) => (
          <li key={index} aria-hidden="true">
            <div className="aspect-square rounded-[22px] bg-[#1c1c1c] motion-safe:animate-pulse" />
            <div className="mt-2.5 h-4 w-3/5 rounded-full bg-[#1c1c1c]" />
            <div className="mt-2 h-3 w-2/5 rounded-full bg-[#1c1c1c]" />
          </li>
        ))}
      </ul>
    );
  }

  const rows = [];
  for (let rowIndex = first; rowIndex < last; rowIndex += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = rowIndex * columns + column;
      if (index >= total) break;
      const style = {
        top: rowIndex * stride,
        left: column * (colWidth + gapX),
        width: colWidth,
        height: colWidth + TEXT_BLOCK,
      };
      const item = items[index];
      rows.push(item ? (
        <li key={item.slug} style={style} className="absolute">
          <Link href={{ pathname: '/design', query: { category, venue: item.slug } }}
            onNavigate={() => onDesign('/design?' + new URLSearchParams({category, venue: item.slug}))}
            prefetch={false} className="group block w-full text-left">
            <div className="relative aspect-square overflow-hidden rounded-[22px] bg-[#1a1a1a]">
              <Image
                src={item.cover}
                alt=""
                fill
                unoptimized={item.cover.startsWith('https://')}
                sizes="(min-width: 1200px) 280px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 560px) 264px, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
            </div>
            <div className="mt-2.5 px-0.5">
              <h3 className="truncate text-[16px] leading-[1.35] font-medium text-white">{item.name}</h3>
            </div>
          </Link>
        </li>
      ) : (
        <li key={`placeholder-${index}`} aria-hidden="true" style={style} className="absolute motion-safe:animate-pulse">
          <div className="rounded-[22px] bg-[#161616]" style={{ width: colWidth, height: colWidth }} />
          <div className="mt-2.5 h-4 w-3/5 rounded-full bg-[#161616]" />
          <div className="mt-2 h-3 w-2/5 rounded-full bg-[#161616]" />
        </li>
      ));
    }
  }

  return (
    <ul ref={listRef} aria-label={label} className="relative m-0 list-none overflow-x-clip p-0" style={{ height: totalRows * stride - GAP_Y }}>
      {rows}
    </ul>
  );
}
