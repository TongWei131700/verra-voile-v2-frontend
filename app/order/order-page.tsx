'use client';

import LocalVideo, { videoPrefix } from '../design/components/local-video';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { OTA_ORDER_SUMMARY } from '../../graphql/operations';
import { requestGraphQL } from '../../utils/graphql-client';
import { publicAsset } from '../../utils/public-asset';
import { readConfigurationSelection } from '../ota/configuration-selection';
import { chapelPath, readChapels, type Venue, readDesignPlan, readMeadowIds } from '../design/plan-storage';
import { meadows, meadowPath } from '../design/mock/meadows';
import { groups } from '../design/mock/options';
import OrderDetailsTable, { type SummaryModule } from './components/order-details-table';

type SummaryResponse = { otaOrderSummary: { venueName: string; modules: SummaryModule[] } | null };

type SummaryRequest =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; summary: SummaryResponse['otaOrderSummary'] };

export default function OrderPage({ chapel, venueSlug, fromDesign = false, meadow = false }: { chapel?: Venue[]; meadow?: boolean; venueSlug: string; fromDesign?: boolean }) {
  const [locationIds, setLocationIds] = useState<string[]>([]);
  const [chapels, setChapels] = useState<Venue[]>([]);
  const locations = chapel ? chapels : locationIds.flatMap(id => meadows.filter(place => place.id === id));
  const [request, setRequest] = useState<SummaryRequest>({ status: 'loading' });
  const [plan, setPlan] = useState<string[][] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const otaPath = '/ota/' + venueSlug;

  useEffect(() => {
    if (fromDesign) {
      try {
        setPlan(readDesignPlan());
        if (chapel) setChapels(readChapels(chapel));
        else setLocationIds(readMeadowIds());
      }
      catch { setRequest({ status: 'error' }); }
      return;
    }
    const controller = new AbortController();
    const optionIds = Array.from(readConfigurationSelection(venueSlug), Number)
      .filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647);
    Promise.resolve(optionIds.length
      ? requestGraphQL<SummaryResponse>(OTA_ORDER_SUMMARY, { venueSlug, optionIds }, controller.signal)
      : { otaOrderSummary: null })
      .then(({ otaOrderSummary }) => {
        if (!controller.signal.aborted) setRequest({ status: 'ready', summary: otaOrderSummary });
      })
      .catch(() => {
        if (!controller.signal.aborted) setRequest({ status: 'error' });
      });
    return () => controller.abort();
  }, [venueSlug, attempt, fromDesign, meadow, chapel]);

  const summary = request.status === 'ready' ? request.summary : null;

  return (
    <main className="min-h-dvh bg-[#f8fafd] font-[Noto_Sans_SC,PingFang_SC,Microsoft_YaHei,sans-serif] text-[#202124]">
      <div className="mx-auto flex min-h-dvh max-w-[640px] flex-col">
        <header>
          <div className="flex min-h-14 items-center justify-between gap-2 px-5">
            <Link href={chapel ? chapelPath : meadow ? meadowPath : fromDesign ? '/design' : '/'} aria-label={fromDesign ? '返回编排' : '返回首页'} className="flex min-h-11 items-center gap-3 text-[17px] leading-[26px] font-medium focus-visible:outline-2 focus-visible:outline-[#0b57d0]">
              <img src={publicAsset('/order/back.svg')} alt="" width={24} height={24} />
              {fromDesign ? '返回编排' : '服务订单'}
            </Link>
            <span lang="en" className="font-[Roboto,Arial,sans-serif] text-[10px] leading-[14px] font-medium tracking-[0.9px] text-[#4c5563]">DESIGN SUMMARY</span>
          </div>
          <div className="px-5 pt-1.5 pb-[18px]">
            <h1 className="text-[30px] leading-[42px] font-medium">{fromDesign ? '我的方案' : '设计表汇总'}</h1>
            <p className="mt-1 text-sm leading-[22px] text-[#4c5563]">{fromDesign ? '保存在当前浏览器的婚礼编排' : '查看和修改已保存的 OTA 配置'}</p>
          </div>
        </header>

        <div className="flex flex-col gap-3 px-5 pb-5">
          {fromDesign && locations.map(location => <section key={location.id} className="flex items-center gap-3 rounded-2xl bg-white p-4">
            <img src={location.image} alt="" className="size-16 rounded-xl object-cover" />
            <div><h2 className="font-medium">{location.name} · {location.country}</h2>
              <p className="text-sm text-slate-600">{location.local}</p></div>
          </section>)}
          {fromDesign ? (
            request.status === 'error' ? <p role="alert">无法读取本地方案</p> :
            !plan ? <p role="status">正在加载方案…</p> :
            !locations.length && !plan.some(items => items.length) ? <p>暂无已选环节</p> :
            groups.map(({ name }, i) => plan[i].length > 0 && (
              <section key={name} className="rounded-2xl bg-white p-4">
                <h2 className="mb-2 font-medium">{name}</h2>
                <p className="break-words text-sm text-slate-600">{plan[i].join(' → ')}</p>
                {plan[i].filter(value => value.startsWith(videoPrefix)).map(value =>
                  <LocalVideo key={value} controls source={value} className="mt-3 max-h-60 w-full rounded-lg bg-black" />)}
              </section>
            ))
          ) : <>
          {request.status === 'loading' && <p role="status">正在加载配置…</p>}
          {request.status === 'error' && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm">
              <p>暂时无法加载配置</p>
              <button type="button" className="min-h-8 text-[#0b57d0] underline" onClick={() => {
                setRequest({ status: 'loading' });
                setAttempt(current => current + 1);
              }}>重试</button>
            </div>
          )}
          {summary?.modules.length ? (
            <>
              <h2 id="order-venue" className="rounded-2xl bg-[#ecf2fc] px-4 py-3 font-medium">{summary.venueName}</h2>
              <OrderDetailsTable modules={summary.modules} otaPath={otaPath} />
            </>
          ) : request.status === 'ready' && <p>暂无已保存的配置</p>}
          <Link href={otaPath + '#configuration'} className="self-start py-2 text-sm text-[#0b57d0] underline">返回 OTA 配置</Link>
          </>}
        </div>
      </div>
    </main>
  );
}
