import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { publicAsset } from '../../../utils/public-asset';
import type { Venue } from '../plan-storage';

function OptionSkeleton({ rows, columns }: { rows: number; columns: number }) {
  return <div role="status" aria-label="正在加载选项" className="grid gap-3 motion-safe:animate-pulse" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
    {Array.from({ length: rows * columns }, (_, index) => (
      <div key={index} aria-hidden="true" className="h-[172px] overflow-hidden rounded-2xl bg-white">
        <div className="h-28 bg-slate-200" />
        <div className="flex h-[60px] flex-col items-center justify-center gap-2">
          <div className="h-3.5 w-2/5 rounded-full bg-slate-200" />
          <div className="h-3 w-3/5 rounded-full bg-slate-100" />
        </div>
      </div>
    ))}
  </div>;
}

export default function ChapelGrid({ endpoint, query, chosen, show, reset, onTotal }: {
  endpoint: `/${string}`; query: string; chosen: string[]; show: (venue: Venue) => void; reset: () => void;
  onTotal: (total: number | null) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Venue[]>([]);
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState(0);
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(0);
  const [columns, setColumns] = useState(2);
  const row = 184;
  useEffect(() => {
    const el = viewport.current!;
    const observer = new ResizeObserver(() => { setHeight(el.clientHeight); setColumns(el.clientWidth >= 800 ? 4 : el.clientWidth >= 600 ? 3 : 2); });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (page === 1) onTotal(null);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(publicAsset(endpoint) + '?' + query + '&page=' + page, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data: { items: Venue[]; total: number } = await response.json();
        if (controller.signal.aborted) return;
        setLoadedPage(page);
        setItems(old => [...old, ...data.items]);
        setTotal(data.total);
        onTotal(data.total);
      } catch { if (!controller.signal.aborted) setFailed(true); }
    }, page === 1 && query.includes('q=') ? 180 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [endpoint, query, page, retry, onTotal]);

  const contentHeight = Math.ceil(items.length / columns) * row;
  const more = total !== null && items.length < total;
  useEffect(() => {
    if (more && !failed && page === loadedPage && height && top + height >= contentHeight - row / 2) {
      setPage(page + 1);
    }
  }, [top, height, more, failed, page, loadedPage, contentHeight]);
  const first = Math.max(0, Math.floor(top / row) - 1);
  const last = Math.ceil((top + height) / row) + 1;
  return <div ref={viewport} onScroll={e => setTop(e.currentTarget.scrollTop)}
    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <div style={{ height: contentHeight, paddingTop: first * row }}>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {items.slice(first * columns, last * columns).map(place => <button key={place.id} aria-haspopup="dialog"
          aria-pressed={chosen.includes(place.id)} onClick={() => show(place)}
          className="relative h-[172px] overflow-hidden rounded-2xl bg-white text-sm font-semibold border-2 border-transparent aria-pressed:border-teal-800">
          <Image unoptimized src={place.image} alt="" width={480} height={260} sizes="(max-width: 640px) 48vw, 300px" className={'h-[108px] w-full ' + (endpoint.endsWith('/wine') ? 'object-contain' : 'object-cover')} />
          {chosen.includes(place.id) && <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-teal-800 text-white ring-2 ring-white">✓</span>}
          <span className="flex h-[60px] flex-col justify-center gap-0.5 px-2">
            <span className="truncate">{place.name}</span>
            <span className="truncate text-xs font-normal text-slate-500">{place.feature}</span>
          </span>
        </button>)}
      </div>
    </div>
    {failed ? <button className="w-full py-4" onClick={() => {setFailed(false); setRetry(retry + 1);}}>加载失败，点击重试</button> :
      total === 0 ? <div className="grid h-full place-content-center gap-3 text-sm text-slate-500">
        没有符合条件的选项<button className="rounded-full bg-white py-2" onClick={reset}>清除筛选</button>
      </div> : total === null ? <div className="h-full overflow-hidden"><OptionSkeleton rows={Math.ceil(height / row) || 3} columns={columns} /></div> :
      more ? (page > loadedPage && <OptionSkeleton rows={1} columns={columns} />) :
      <p className="pb-5 text-center text-xs text-slate-500">已显示全部选项</p>}
  </div>;
}
