import { savedInspiration } from '../../design/components/inspiration-cards';
import SampleQuote from './sample-quote';
import Link from 'next/link';
import { useId, useState } from 'react';
import type { Venue } from '../../design/plan-storage';
import DesignDetail, { OptionDetail } from '../../design/components/design-detail';
import LocalVideo, { videoPrefix } from '../../design/components/local-video';
import { groups } from '../../design/mock/options';

export type PlanItem = { snapshot?: ReturnType<typeof savedInspiration>; title: string; subtitle: string; image: string; video?: string; location?: Venue; group?: number };

const dottedRule = 'bg-[linear-gradient(to_right,#59616b_1px,transparent_1px)] bg-[length:8px_1px] bg-bottom-left bg-repeat-x';

export default function PlanModule({ quoteCategory, defaultImage, mediaKey = '', designPath, heading, endpoint, remove, locations, suggestionIds, plan }: {
  designPath: string; heading: string; endpoint?: `/${string}`; remove: (item: PlanItem) => void;
  quoteCategory?: string; defaultImage?: string; mediaKey?: string; locations: Venue[]; suggestionIds: string[]; plan: string[][];
}) {
  const headingId = useId();
  const contentId = useId();
  const [expanded, setExpanded] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);
  const [active, setActive] = useState<PlanItem | null>(null);
  const sections: Record<'主选项' | '灵感选项' | '您的选项', PlanItem[]> = {
    主选项: [], 灵感选项: [], 您的选项: [],
  };
  const pathCategory = designPath.match(/category=([\w-]+)/)?.[1] ?? '';
  for (const location of locations) {
    const kind = suggestionIds.includes(location.id) ? '灵感选项' : '主选项';
    sections[kind].push({
      title: [location.name, location.country].filter(Boolean).join(' · '),
      location, subtitle: location.local, image: location.image,
    });
  }
  plan.forEach((values, index) => {
    for (const value of values) {
      const snapshot = pathCategory ? savedInspiration(pathCategory, value) : undefined;
      const main = groups.find(group => group.name === value);
      const idea = groups.find(group => group.ideas.includes(value));
      const group = main ?? idea ?? groups[index];
      const video = value.startsWith(videoPrefix) ? value : undefined;
      const kind = main ? '主选项' : idea ? '灵感选项' : '您的选项';
      sections[kind].push({
        group: index, title: value, snapshot, image: snapshot?.image || (defaultImage ?? group.image), video,
        subtitle: main ? main.hint : video ? '本地视频' : group.name,
      });
    }
  });
  return <section aria-labelledby={headingId} className="[section+&]:mt-6">
    <div className={dottedRule + ' flex items-center justify-between pb-3'}>
      <h2 className={quoteCategory ? undefined : 'w-full'}>
        <Link href={designPath} aria-label={heading + "，继续设计"} title="继续设计" className={'flex min-h-11 items-center focus-visible:outline-neutral-800' + (quoteCategory ? '' : ' justify-between gap-3')}>
          <span id={headingId} className="text-lg font-semibold">{heading}</span>
          <span className="grid size-11 place-items-center rounded-full text-neutral-800 hover:bg-neutral-100">
            <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5 19 9M3 21l4.5-1L21 6.5a2.83 2.83 0 0 0-4-4L3.5 16z" />
            </svg>
          </span>
        </Link>
      </h2>
      {quoteCategory && (
        <button type="button" aria-label={(expanded ? '收起' : '展开') + heading}
          aria-expanded={expanded} aria-controls={contentId}
          onClick={() => { setExpanded(!expanded); setRemoving(null); }}
          className="grid size-11 place-items-center rounded-full hover:bg-neutral-100">
          <svg aria-hidden="true" viewBox="0 0 24 24" className={expanded ? 'size-5 rotate-180' : 'size-5'}
            fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="m5 9 7 7 7-7" />
          </svg>
        </button>
      )}
    </div>
    <div id={contentId} hidden={!expanded}>
      {Object.entries(sections).filter(([, items]) => items.length > 0).map(([title, items]) => (
        <section key={title} className={dottedRule + ' pt-4 pb-1'}>
          <h3 className="flex items-center gap-2 pb-3 text-[15px] font-semibold text-neutral-700">
            {title}<span className="rounded-full bg-neutral-100 px-2 text-xs leading-5 font-medium">{items.length}</span>
          </h3>
          <ul className="-mt-2 empty:hidden">
            {items.map((item, index) => {
              const { title, subtitle, image, video } = item;
              const content = <>
                <img src={image} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{title}</span>
                  <span className="mt-1 block text-sm text-neutral-500">{subtitle}</span>
                </span>
              </>;
              const id = JSON.stringify([item.location?.id, item.group, title]);
              return <li key={id} className={index < items.length - 1 ? dottedRule : undefined}>
                <div className="flex items-center gap-3">
                {item.snapshot || item.location || groups.some(group => group.name === title || group.ideas.includes(title)) ?
                  <button type="button" aria-haspopup="dialog" onClick={() => setActive(item)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-3 text-left active:bg-neutral-50">{content}</button> :
                  <div className="flex min-w-0 flex-1 items-center gap-3 py-3">{content}</div>}
                  <button type="button" aria-expanded={removing === id} onClick={() => setRemoving(removing === id ? null : id)}
                    aria-label="取消选择" title="取消选择"
                    className="grid size-11 shrink-0 place-items-center rounded-full text-neutral-600 hover:bg-neutral-100 focus-visible:outline-neutral-800">
                    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                      <path d="M5 5l14 14M19 5 5 19" />
                    </svg>
                  </button>
                </div>
                {removing === id && <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-neutral-50 px-3 text-sm"
                  onKeyDown={event => { if (event.key === 'Escape') setRemoving(null); }}>
                  <span className="mr-auto">从方案中移除？</span>
                  <button type="button" className="min-h-11 px-2" onClick={() => setRemoving(null)}>保留</button>
                  <button type="button" className="min-h-11 font-medium text-neutral-900"
                    onClick={() => { setRemoving(null); remove(item); }}>确认移除</button>
                </div>}
                {video && <LocalVideo controls source={mediaKey + video} className="mb-3 max-h-60 w-full rounded-lg bg-black" />}
              </li>;
            })}
          </ul>
        </section>
      ))}
      {quoteCategory && <SampleQuote category={quoteCategory} />}
    </div>
    {active?.snapshot ? <DesignDetail inspiration {...active.snapshot} added
      onClose={() => setActive(null)} onToggle={() => { setActive(null); remove(active); }} /> :
      active && <OptionDetail {...(active.location ? { location: active.location, endpoint } : { value: active.title })}
      added onClose={() => setActive(null)} onToggle={() => { setActive(null); remove(active); }} />}
  </section>;
}
