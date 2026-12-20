import { useRef, useState } from 'react';

import { moduleCover } from '../../../utils/design-sections';
import { publicAsset } from '../../../utils/public-asset';
import { offersFor } from '../quote-status';

const sortOptions = ['默认排序', '价格从低到高', '价格从高到低'] as const;

const secondCover: Record<string, `/${string}`> = {
  venue: '/home/styles/meadow.jpg',
  'wedding-team': '/design/wedding-arch.jpg',
  flowers: '/design/flower-aisle.jpg',
  dresses: '/home/hero/cover-destination.jpg',
  photography: '/home/hero/cover-travel-photo.jpg',
  wine: '/design/inspiration.jpg',
  'travel-photo': '/home/hero/rome.jpg',
};

export default function SampleQuote({ category }: { category: string }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDialogElement>(null);
  const [showList, setShowList] = useState(false);
  const [index, setIndex] = useState(0);
  const offers = offersFor(category);
  const [sort, setSort] = useState<typeof sortOptions[number]>('默认排序');
  const rows = offers.map((offer, position) => ({
    offer, position, price: Number(offer[1].replaceAll(',', '')),
  }));
  if (sort !== '默认排序') {
    rows.sort((a, b) => sort === '价格从低到高' ? a.price - b.price : b.price - a.price);
  }
  const [name, price, scope, terms, introduction] = offers[index];
  function viewOffer(selected: number) {
    setIndex(selected);
    setOpen(true);
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  const covers = [moduleCover(category), publicAsset(secondCover[category] ?? '/design/inspiration.jpg'),
    publicAsset('/home/styles/castle.jpg'), publicAsset('/design/wedding-arch.jpg')];
  return <div className="mt-2 text-neutral-900">
    <div className="mb-2 flex h-10 items-center justify-between">
      <h3 className="text-[15px] font-semibold">商家报价</h3>
      {offers.length > 3 && <button type="button" aria-haspopup="dialog" onClick={() => { setShowList(true); list.current?.showModal(); }}
        className="flex h-full items-center gap-1.5 text-sm text-neutral-600">
        查看更多 <span aria-hidden="true">›</span>
      </button>}
    </div>
    <div className="grid grid-cols-3 gap-2">
      {offers.slice(0, 3).map(([merchant, amount], position) => (
        <button key={merchant} type="button" aria-haspopup="dialog" onClick={() => viewOffer(position)}
          className="relative min-w-0 overflow-hidden rounded-2xl bg-[#f7f5f1] text-left active:bg-[#eee9e1]">
          <img src={covers[position]} alt="" className="h-24 w-full object-cover" />
          <span className="absolute top-1.5 left-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] text-white">模拟报价</span>
          <span className="block h-16 px-2 py-2">
            <span className="sr-only">报价商家</span>
            <span className="block truncate text-sm font-medium leading-6">{merchant}</span>
            <span className="flex h-6 items-baseline whitespace-nowrap font-bold text-[#ff5733]">
              <span className="text-xs">¥</span><span className="text-[15px] leading-6 tracking-tight min-[400px]:text-lg min-[400px]:leading-6">{amount}</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" className="ml-1 size-3.5 shrink-0 self-center rounded-full bg-[#ffe1d8] max-[360px]:hidden">
                <path d="m6.5 4.5 3.5 3.5-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </span>
        </button>
      ))}
    </div>
    <dialog ref={list} aria-label="报价商家" onClose={() => setShowList(false)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto h-[70dvh] w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 text-neutral-900 backdrop:bg-slate-950/45 lg:inset-0 lg:m-auto lg:h-fit lg:max-h-[calc(100dvh-64px)] lg:rounded-3xl lg:max-w-[680px]">
      {showList && <div className="min-h-full p-5 lg:min-h-0 lg:p-8">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">报价商家</h2>
          <button type="button" aria-label="关闭" onClick={() => list.current?.close()}
            className="grid size-10 place-items-center rounded-full bg-neutral-100 text-2xl">×</button>
        </header>
        <div role="group" aria-label="报价排序" className="mb-4 grid grid-cols-3 rounded-full bg-neutral-100 p-1">
          {sortOptions.map(option => (
            <button key={option} type="button" aria-pressed={sort === option} onClick={() => setSort(option)}
              className="min-h-9 rounded-full text-xs text-neutral-600 min-[400px]:text-sm aria-pressed:bg-neutral-900 aria-pressed:font-medium aria-pressed:text-white">
              {option}
            </button>
          ))}
        </div>
        {rows.map(({ offer: [merchant, amount, service], position }) => (
          <button key={merchant} type="button" aria-haspopup="dialog" onClick={() => viewOffer(position)}
            className="mb-3 block w-full rounded-2xl bg-[#f7f5f1] p-4 text-left">
            <span className="flex items-center gap-2 font-semibold">
              <span className="flex-1">{merchant}</span>¥{amount}<span aria-hidden="true">›</span>
            </span>
            <span className="mt-2 block text-sm leading-6 text-neutral-600">{service}</span>
          </button>
        ))}
        <p className="text-center text-xs text-neutral-500">以上均为模拟报价，不计入账单。</p>
      </div>}
    </dialog>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label={name}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto h-[70dvh] max-h-[90dvh] w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 text-neutral-900 backdrop:bg-slate-950/45 lg:inset-0 lg:m-auto lg:h-fit lg:max-h-[calc(100dvh-64px)] lg:rounded-3xl lg:max-w-[900px]">
      {open && <article className="min-h-full lg:grid lg:min-h-[400px] lg:grid-cols-[42%_1fr]">
        <div className="relative h-[min(25dvh,220px)] lg:h-auto">
          <img src={covers[index]} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <button type="button" aria-label="关闭" onClick={() => dialog.current?.close()}
          className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/95 text-2xl">×</button>
        <div className="space-y-4 px-6 pt-5 lg:p-8 lg:pt-16 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xl font-semibold">
            <h2>{name}</h2><span>¥{price}</span>
          </div>
          <section className="border-t border-black/10 pt-4">
            <h3 className="font-semibold">报价说明 <span className="ml-1 rounded bg-[#ebe5da] px-1.5 py-1 align-middle text-[11px] font-medium text-[#665338]">模拟报价</span></h3>
            <p className="mt-2 text-sm leading-6 text-neutral-700">{scope}。{terms}</p>
            <p className="mt-1 text-xs text-neutral-500">仅为示例，不计入账单。</p>
          </section>
          <section className="border-t border-black/10 pt-4">
            <h3 className="font-semibold">商家介绍</h3>
            <p className="mt-2 text-sm leading-6 text-neutral-700">{introduction}</p>
          </section>
        </div>
      </article>}
    </dialog>
  </div>;
}
