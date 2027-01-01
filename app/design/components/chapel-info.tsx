import PhotoViewer from '../../components/photo-viewer';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { publicAsset } from '../../../utils/public-asset';

type Detail = {
  name?: string; local?: string; country?: string; image?: string; hint?: string;
  heading?: string; description: string | null;
  photos: string[]; groups: {title: string; subtitle: string; items: string[]}[];
  city: string | null; address: string | null; map: string | null;
  source: string; feature: string;
};

export function useChapel(slug?: string, endpoint: `/${string}` = '/api/design/chapels') {
  const [data, setData] = useState<Detail>();
  const [error, setError] = useState<number>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!slug) return;
    const abort = new AbortController();
    fetch(publicAsset(endpoint) + '/' + encodeURIComponent(slug), { signal: abort.signal })
      .then(async res => {
        if (!res.ok) throw res.status;
        const result = await res.json();
        if (!abort.signal.aborted) setData(result);
      }).catch(e => {
        if (!abort.signal.aborted) setError(e === 404 ? 404 : 500);
      });
    return () => abort.abort();
  }, [slug, attempt, endpoint]);
  return { data, error, reload: () => { setError(undefined); retry(n => n+1); } };
}

export function DetailSkeleton() {
  return <div role="status" aria-label="正在加载详情" aria-busy="true" className="mx-[5%] space-y-4 motion-safe:animate-pulse">
    <div className="ml-auto h-3 w-11/12 rounded-full bg-stone-100" />
    {Array.from({length: 5}, (_, i) => <div key={i} className="h-3 rounded-full bg-stone-100" />)}
    <div className="h-3 w-2/3 rounded-full bg-stone-100" />
    <div className="pt-10"><div className="h-5 w-28 rounded bg-stone-200" /></div>
    <div className="space-y-4 rounded-xl border border-stone-100 p-6">
      <div className="h-4 w-1/3 rounded bg-stone-100" />
      <div className="h-3 w-4/5 rounded-full bg-stone-100" />
      <div className="h-3 w-3/5 rounded-full bg-stone-100" />
    </div>
  </div>;
}

function GallerySlide({url, cover, alt, clone, eager, contain}: {
  url: string; cover: string; alt: string; clone: boolean; eager: boolean; contain?: boolean;
}) {
  const [src, setSrc] = useState(url);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  return <div className="relative w-full shrink-0" aria-hidden={clone}>
    <img src={src} draggable={false} aria-hidden={clone} alt={alt}
      loading={eager ? 'eager' : 'lazy'} referrerPolicy="no-referrer"
      onLoad={() => setState('ready')}
      onError={() => {
        if (cover && src !== cover) setSrc(cover);
        else setState('failed');
      }}
      className={'h-[min(36dvh,300px)] w-full ' + (contain ? 'object-contain' : 'object-cover')} />
    {state === 'loading' && <div data-photo-loading aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center bg-stone-100">
      <div className="size-full bg-linear-to-r from-stone-200/60 via-white/50 to-stone-200/60 motion-safe:animate-pulse" />
    </div>}
    {state === 'failed' && <div className="absolute inset-0 grid place-items-center bg-stone-100 text-sm text-stone-500">图片暂时无法显示</div>}
  </div>;
}

export function Gallery({photos, cover, name, contain}: {contain?: boolean; photos?: string[]; cover:string; name:string}) {
  const track = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<{ photos: string[]; index: number } | null>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const images = photos?.length ? photos.slice(0, 3) : [cover];
  const count = images.length;
  const step = useRef<(direction: number) => void>(() => {});
  const slides = count > 1 ? [images[count - 1], ...images, images[0]] : images;

  function enlarge(clientX?: number) {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    // 轮播首尾有复制帧，按点击位置映射回完整图集。
    const x = clientX === undefined ? el.clientWidth / 2 : clientX - el.getBoundingClientRect().left;
    const slide = Math.floor((el.scrollLeft + x) / el.clientWidth);
    const index = count === 1 ? 0 : (slide + count - 1) % count;
    setPreview({ photos: photos?.length ? photos : images, index });
  }

  useLayoutEffect(() => {
    const el = track.current;
    if (!el || count < 2) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    let frame = 0;
    let wheelEnd = 0;
    let visible = false;
    let position = 1;
    let drag: { id: number; x: number; start: number } | undefined;

    // Keep fractional positions during motion. Only wrap at identical end slides.
    function paint(value: number) {
      position = value;
      let shown = value;
      while (shown <= 0) shown += count;
      while (shown >= count + 1) shown -= count;
      el!.scrollLeft = shown * el!.clientWidth;
    }
    function settle(target: number) {
      cancelAnimationFrame(frame);
      const start = position;
      const time = performance.now();
      const duration = motion.matches ? 0 : Math.min(360, 140 + 220 * Math.abs(target - start));
      function tick(now: number) {
        const t = duration ? Math.min(1, Math.max(0, (now - time) / duration)) : 1;
        if (t < 1) {
          paint(start + (target - start) * (1 - (1 - t) ** 3));
          frame = requestAnimationFrame(tick);
        } else {
          paint(((target - 1) % count + count) % count + 1);
        }
      }
      tick(time);
    }
    function schedule(delay = 4000) {
      clearTimeout(timer);
      if (!visible || document.hidden || motion.matches || drag) return;
      timer = window.setTimeout(() => {
        if (!el!.closest('dialog')?.querySelector('dialog[open]')) settle(Math.round(position) + 1);
        schedule();
      }, delay);
    }
    step.current = direction => {
      if (drag) return;
      clearTimeout(wheelEnd);
      settle(Math.round(position) + direction);
      schedule(5000);
    };
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || drag) return;
      clearTimeout(timer);
      clearTimeout(wheelEnd);
      cancelAnimationFrame(frame);
      drag = { id: event.pointerId, x: event.clientX, start: position };
      el.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const delta = (drag.x - event.clientX) / el.clientWidth;
      paint(drag.start + Math.max(-1, Math.min(1, delta)));
    };
    const release = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const delta = position - drag.start;
      const threshold = Math.min(0.15, 50 / el.clientWidth);
      const target = event.type === 'pointerup' && Math.abs(delta) >= threshold
        ? (delta > 0 ? Math.floor(drag.start) + 1 : Math.ceil(drag.start) - 1)
        : Math.round(position);
      drag = undefined;
      settle(target);
      schedule(5000);
    };
    const wheel = (event: WheelEvent) => {
      if (drag || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      clearTimeout(wheelEnd);
      cancelAnimationFrame(frame);
      paint(position + event.deltaX / el.clientWidth);
      wheelEnd = window.setTimeout(() => settle(Math.round(position)), 120);
      schedule(5000);
    };
    const refresh = () => schedule();
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    const resize = new ResizeObserver(() => paint(position));
    paint(1);
    resize.observe(el);
    observer.observe(el);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('wheel', wheel, { passive: false });
    document.addEventListener('visibilitychange', refresh);
    motion.addEventListener('change', refresh);
    return () => {
      clearTimeout(timer);
      clearTimeout(wheelEnd);
      cancelAnimationFrame(frame);
      step.current = () => {};
      resize.disconnect();
      observer.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', release);
      el.removeEventListener('pointercancel', release);
      el.removeEventListener('lostpointercapture', release);
      el.removeEventListener('wheel', wheel);
      document.removeEventListener('visibilitychange', refresh);
      motion.removeEventListener('change', refresh);
    };
  }, [count]);

  return <>
    {preview && <PhotoViewer photos={preview.photos} initial={preview.index} name={name} onClose={() => setPreview(null)} />}
    <div ref={track} data-carousel role="button" tabIndex={0} aria-label="放大当前照片" aria-haspopup="dialog"
      className="flex overflow-hidden cursor-zoom-in select-none active:cursor-grabbing [touch-action:pan-y_pinch-zoom]"
      onPointerDown={e => { press.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; }}
      onPointerMove={e => {
        const start = press.current;
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) press.current = null;
      }}
      onPointerCancel={() => { press.current = null; }}
      onClick={e => {
        if (!e.detail || press.current) enlarge(e.detail ? e.clientX : undefined);
        press.current = null;
      }}
      onKeyDown={e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) enlarge();
      }}>
      {slides.map((url,i) => <GallerySlide key={i + ':' + url} url={url} cover={cover} contain={contain}
        clone={count > 1 && (i === 0 || i === count + 1)} alt={name + ' · ' + (count > 1 ? i : 1)}
        eager={i === (count > 1 ? 1 : 0)} />)}
    </div>
    {count > 1 && [-1, 1].map(direction => (
      <button key={direction} type="button" aria-label={direction < 0 ? '上一张' : '下一张'}
        onClick={() => step.current(direction)}
        className={'absolute top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/30 text-white backdrop-blur-sm hover:bg-black/45 active:bg-black/60 ' +
          (direction < 0 ? 'left-3' : 'right-3')}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={direction < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
        </svg>
      </button>
    ))}
  </>;
}

const heading = 'mb-6 border-b border-[#e8e0d4] pb-2.5 text-lg font-medium tracking-[3px]';
export function ChapelInfo({data, name}: {data: Detail; name: string}) {
  const [index, setIndex] = useState<number | null>(null);
  const photos = data.photos;
  const map = data.map?.startsWith('https://www.google.com/maps/') ? data.map : undefined;
  return <>
    {data.groups.length > 0 && <section className="mt-12 px-[5%]">
      <h3 className={heading}>{data.heading || '场地特色'}</h3>
      <div className="grid gap-6">
        {data.groups.map((group,i) => <div key={group.title + i} className="rounded-xl bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,.04)]">
          <h4 className="font-semibold text-[#2c2c2c]">{group.title}</h4>
          {group.subtitle && <p className="mt-0.5 text-[11px] tracking-[1px] text-[#91877e]">{group.subtitle}</p>}
          <ul className="mt-4 divide-y divide-black/4">
            {group.items.map(item => <li key={item} className="flex gap-2.5 py-2 text-sm font-medium text-[#333]">
              <svg aria-hidden className="mt-0.5 size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="#b8860b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17 4 12"/></svg>
              {item}
            </li>)}
          </ul>
        </div>)}
      </div>
    </section>}
    {(data.address || data.city || map) && <section className="py-10">
      <h3 className={heading}>地点</h3>
      <a className="flex gap-3 text-[#b76e79]" href={map} target="_blank" rel="noreferrer">
        <svg aria-hidden className="mt-0.5 size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
        <div><p className="text-[15px] font-medium text-[#2a2723]">{data.address}</p>
          <p className="mt-1 text-[13px] text-[#888]">{data.city}</p>
          {map && <span className="mt-1.5 inline-block text-xs">在 Google Maps 中搜索 →</span>}
        </div>
      </a>
    </section>}
    {photos.length > 0 && <section className="pt-10 pb-6">
      <h3 className={heading}>图集</h3>
      <PhotoList photos={photos} name={name} open={setIndex} />
      {index !== null && <PhotoViewer photos={photos} initial={index} name={name} onClose={() => setIndex(null)} />}
    </section>}
  </>;
}

const batchSize = 6;

function PhotoList({ photos, name, open }: {
  photos: string[]; name: string; open: (index: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(batchSize);
  const [visible, setVisible] = useState<Set<number>>(new Set());
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 640px)');
    const update = () => setWide(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (wide) return;
    const container = list.current!;
    const observer = new IntersectionObserver(entries => {
      setVisible(previous => {
        const next = new Set(previous);
        for (const entry of entries) {
          const i = Number(entry.target.getAttribute('data-photo'));
          if (entry.isIntersecting) next.add(i);
          else next.delete(i);
        }
        return next;
      });
      if (limit < photos.length && entries.some(entry =>
        entry.isIntersecting && entry.target === container.lastElementChild)) {
        setLimit(limit + batchSize);
      }
    }, { root: container.closest('dialog'), rootMargin: '360px 0px' });
    for (const slot of container.children) observer.observe(slot);
    return () => observer.disconnect();
  }, [limit, photos.length, wide]);

  return <div ref={list} className="gap-2.5 sm:columns-2">
    {photos.slice(0, wide ? photos.length : limit).map((url, i) =>
      <div key={url} data-photo={i} className="mb-2.5 break-inside-avoid overflow-hidden rounded-lg bg-neutral-100 max-sm:aspect-[var(--photo-ratio,3/2)]">
        {(wide || visible.has(i)) && <button aria-label={'查看第 ' + (i+1) + ' 张照片'}
          className="block w-full cursor-zoom-in" onClick={() => open(i)}>
          <img src={url} alt={name + ' ' + (i+1)} referrerPolicy="no-referrer" loading="lazy" className="block w-full"
            onLoad={event => {
              // Retain the measured ratio when the image leaves the scroll window.
              const img = event.currentTarget;
              img.closest<HTMLElement>('[data-photo]')?.style.setProperty('--photo-ratio', img.naturalWidth + '/' + img.naturalHeight);
            }} />
        </button>}
      </div>)}
  </div>;
}
