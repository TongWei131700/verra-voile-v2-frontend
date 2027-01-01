'use client';

import { useLayoutEffect, useRef } from 'react';
import type { Category } from '../../../server/design/categories';
import { ChapelInfo, DetailSkeleton, Gallery, useChapel } from './chapel-info';

type Props = {
  category: Category;
  slug: string;
  onClose: (design: boolean) => void;
};

export default function CatalogDetail({ category, slug, onClose }: Props) {
  const { data, error, reload } = useChapel(slug, `/api/design/catalog/${category}`);
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const panel = ref.current!;
    panel.showModal();
    panel.scrollTop = 0;
  }, []);

  const name = data?.name || '详情';
  const cover = data?.image || data?.photos[0];
  const description = data?.description || (data?.hint !== name ? data?.hint : undefined);
  const label = [data?.country, data?.local, data?.city, data?.feature].filter(Boolean).join(' · ');

  return (
    <dialog ref={ref} aria-labelledby="detail-name"
      onClose={event => {
        if (event.target === event.currentTarget) onClose(event.currentTarget.returnValue === 'design');
      }}
      onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        if (event.target === event.currentTarget &&
          (event.clientY < box.top || event.clientY > box.bottom || event.clientX < box.left || event.clientX > box.right)) ref.current?.close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 font-sans text-slate-900 backdrop:bg-slate-950/45 lg:inset-0 lg:m-auto lg:w-[calc(100%-64px)] lg:max-w-[1100px] lg:max-h-[84dvh] lg:rounded-3xl">
      <div className="min-h-[calc(100%-88px)] lg:grid lg:min-h-[84dvh] lg:grid-cols-[55%_45%]">
        <div className="sticky top-0 z-10 h-0 lg:col-start-2 lg:row-start-1 lg:self-start">
          <button aria-label="关闭详情" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-white/95 text-2xl shadow-sm" onClick={() => ref.current?.close()}>×</button>
        </div>
        <div className="relative lg:sticky lg:top-0 lg:col-start-1 lg:row-start-1 lg:flex lg:h-[84dvh] lg:items-center lg:bg-[#171717] lg:[&_[data-carousel]]:w-full lg:[&_[data-carousel]_img]:h-[min(60dvh,560px)] lg:[&_[data-carousel]_img]:object-contain">
          {cover && <Gallery photos={data?.photos} cover={cover} name={name} contain={category === 'wine' || category === 'dresses'} />}
        </div>
        <div className="lg:col-start-2 lg:row-start-1 lg:min-w-0 lg:flex lg:flex-col">
          <div className="px-6 pt-5 lg:pr-16">
            <p id="detail-label" className="text-xs tracking-wide text-neutral-800">{label}</p>
          </div>
          <div className="px-[5%] text-[#3a3530] lg:flex-1">
            <section className="relative px-5 py-7 text-center">
              <h2 id="detail-name" className="text-[22px] font-normal tracking-[4px]">{name}</h2>
              <div className="mx-auto mt-3 mb-8 h-px w-20 bg-linear-to-r from-transparent via-[#d4b896] to-transparent" />
              {description && <p className="text-justify indent-[2em] text-[15px] leading-[2] tracking-[.5px] text-[#4a4038]">{description}</p>}
              <span aria-hidden className="absolute inset-x-0 bottom-0 text-xs text-[#d4b896]">◇</span>
            </section>
            {data && <ChapelInfo data={data} name={name} />}
            {!data && !error && <DetailSkeleton />}
            {error && <p role="status" className="mt-5 text-sm text-slate-500">
              {error === 404 ? '内容已下架' : <button type="button" onClick={reload}>加载失败，点击重试</button>}
            </p>}
          </div>
          <div className="sticky bottom-0 bg-white lg:border-t lg:border-neutral-100 lg:px-10 px-6 pt-5 pb-[max(20px,env(safe-area-inset-bottom))]">
            <button type="button" className="h-12 w-full rounded-full bg-black text-base font-semibold text-white focus-visible:outline-2 focus-visible:outline-slate-500 active:bg-neutral-800"
              onClick={() => ref.current?.close('design')}>
              开始设计
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
