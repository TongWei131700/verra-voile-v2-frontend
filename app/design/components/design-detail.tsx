import type { Venue } from '../plan-storage';
import { groups, descriptions, ideaImage } from '../mock/options';
import { ChapelInfo, DetailSkeleton, Gallery, useChapel } from './chapel-info';
import { useLayoutEffect, useRef } from 'react';
export default function DesignDetail({ readOnly, inspiration = false, pad, sources, landmark, endpoint, chapelSlug, name, image, hint, label, description, added, onToggle, onClose }: {
  readOnly?: boolean; inspiration?: boolean; endpoint?: `/${string}`; chapelSlug?: string;
  name: string;
  image: string;
  sources?: {url:string;title:string}[];
  landmark?: import('../../../server/inspiration/landmarks').Landmark;
  pad?: import('../../../server/inspiration/plan').InspirationPad;
  hint: string;
  label: string;
  description: string;
  added: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const { data, error, reload } = useChapel(chapelSlug, endpoint);
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const panel = ref.current!;
    panel.showModal();
    panel.scrollTop = 0;
  }, []);

  return (
    <dialog style={inspiration ? {height:'70dvh'} : chapelSlug ? {height:'85dvh'} : undefined} ref={ref} aria-labelledby={inspiration && label ? "detail-label" : "detail-name"}
      onClose={event => { event.stopPropagation(); onClose(); }}
      onCancel={event => event.stopPropagation()}
      onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        if (event.target === event.currentTarget &&
          (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right)) ref.current?.close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 text-slate-900 backdrop:bg-slate-950/45 lg:inset-0 lg:m-auto lg:w-[calc(100%-64px)] lg:max-w-[1050px] lg:has-[.text-only-pad]:max-w-[620px] lg:has-[.text-only-pad]:!h-auto lg:rounded-3xl lg:overflow-hidden lg:!h-[min(800px,calc(100dvh-64px))]">
      <div className={(chapelSlug || inspiration ? 'min-h-[calc(100%-88px)] ' : '') + (inspiration && !image ? 'text-only-pad max-h-[calc(90dvh-88px)] overflow-y-auto' : 'lg:grid lg:h-[calc(100%-88px)] lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:overflow-hidden')}>
      <div className="sticky top-0 z-10 h-0 lg:absolute lg:inset-x-0 lg:top-0">
        <button aria-label="关闭详情" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-white/95 text-2xl shadow-sm" onClick={() => ref.current?.close()}>×</button>
      </div>
      {(!inspiration || image) && <div className="relative lg:h-full lg:min-h-0 lg:bg-[#f5f7f6] lg:[&_[data-carousel]]:h-full lg:[&_[data-carousel]_img]:h-full lg:[&_[data-carousel]_img]:object-contain">
        <Gallery contain={endpoint?.endsWith('/wine') || endpoint?.endsWith('/dresses')} photos={data?.photos} cover={image} name={hint} />
      </div>}
      <div className="lg:min-h-0 lg:overflow-y-auto lg:pb-6">
      <div className="px-6 pt-5 lg:px-8 lg:pt-10">
        {label && <p id="detail-label" className="pr-10 text-xs tracking-wide text-neutral-800">{[label, data?.city, data?.feature].filter(Boolean).join(' · ')}</p>}
        {!chapelSlug && <h2 id="detail-name" className="mt-1 text-2xl font-semibold wrap-anywhere">{name}</h2>}
        {!chapelSlug && description && <p className="mt-3 text-[15px] leading-7 text-slate-600">{description}</p>}
        {sources?.map(source=><a key={source.url} href={source.url} target="_blank" rel="noreferrer"
          className="mt-3 block truncate text-xs text-neutral-500 underline">查看来源 · {source.title}</a>)}
        {landmark && <>
          {landmark.photoSource && <p className="mt-3 text-xs text-neutral-500">
            <a className="underline" href={landmark.photoSource} target="_blank" rel="noreferrer">{landmark.credit}</a>
            {landmark.license && <a className="ml-2 underline" href={landmark.license} target="_blank" rel="noreferrer">图片许可</a>}
          </p>}
          <ChapelInfo name={name} data={{
            heading:landmark.destination?'目的地婚礼建议':undefined,
            city:landmark.destination?null:landmark.city,address:landmark.destination?null:landmark.address,source:'',description,feature:'地标',
            photos:landmark.destination ? [] : image?[image]:[],map:landmark.destination?null:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([name,landmark.city,landmark.address].join(' ')),
            groups:pad?[
              {title:landmark.destination?'地区选择':'景观与视野',subtitle:'',items:[pad.fit]},
              {title:landmark.destination?'行程安排':'取景与布置',subtitle:'',items:[pad.suggestion]},
            ].filter(group => group.items[0]):[]
          }}/>
        </>}
        {inspiration && !landmark && pad && <dl className="mt-5 space-y-4 border-t border-neutral-200 pt-4">
          {Object.entries({'为什么适合你':pad.fit,'具体安排建议':pad.suggestion,'选择前确认':pad.check}).map(([title,text])=>
            <div key={title}><dt className="text-sm font-semibold">{title}</dt>
              <dd className="mt-1 text-sm leading-6 text-neutral-600 wrap-anywhere">{text}</dd></div>)}
        </dl>}
      </div>
      {chapelSlug && (
        <div className="px-[5%] text-[#3a3530]">
          <section className="relative px-5 py-7 text-center">
            <h2 id="detail-name" className="text-[22px] font-normal tracking-[4px]">{name}</h2>
            <div className="mx-auto mt-3 mb-8 h-px w-20 bg-linear-to-r from-transparent via-[#d4b896] to-transparent" />
            {data?.description && <p className="text-justify indent-[2em] text-[15px] leading-[2] tracking-[.5px] text-[#4a4038]">{data.description}</p>}
            <span aria-hidden className="absolute inset-x-0 bottom-0 text-xs text-[#d4b896]">◇</span>
          </section>
          {data && <ChapelInfo data={data} name={name} />}

        {!data && !error && <DetailSkeleton />}
          {error && <p role="status" className="mt-5 text-sm text-slate-500">
          {error === 404 ? '内容已下架' : <button onClick={reload}>加载失败，点击重试</button>}
        </p>}
        </div>
      )}
      </div>
      </div>
      <div className={'sticky bottom-0 bg-white lg:static lg:ml-auto lg:px-8 px-6 pt-5 pb-[max(20px,env(safe-area-inset-bottom))]' + (inspiration && !image ? '' : ' lg:w-1/2')}>
        <button disabled={error === 404 && !added} className={'disabled:opacity-40 h-12 w-full rounded-full text-base font-semibold focus-visible:outline-2 focus-visible:outline-slate-500 ' +
          (added ? 'bg-[#f5f6f8] text-[#181b21] active:bg-[#e9ebef]' : 'bg-black text-white active:bg-neutral-800')}
          onClick={() => { ref.current?.close(); if (!readOnly) onToggle(); }}>
          {readOnly ? '关闭' : added ? '取消' : '加入'}
        </button>
      </div>
    </dialog>
  );
}

type DetailActions = { added: boolean; onClose: () => void; onToggle: () => void };

export function OptionDetail({ location, endpoint, value, ...actions }: DetailActions & (
  | { location: Venue; endpoint?: `/${string}`; value?: never }
  | { location?: never; endpoint?: never; value: string }
)) {
  if (location) return <DesignDetail {...location} {...actions} endpoint={endpoint}
    chapelSlug={endpoint ? location.id : undefined}
    label={[location.country, location.local].filter(Boolean).join(' · ')} />;
  const main = groups.find(group => group.name === value);
  const idea = groups.find(group => group.ideas.includes(value));
  return <DesignDetail {...actions} name={value} image={main?.image ?? ideaImage}
    hint={main?.name ?? '白色花廊与户外婚礼仪式区'}
    label={main ? '主选项' : '推荐灵感 · ' + idea?.name}
    description={main?.hint ?? descriptions[value]} />;
}
