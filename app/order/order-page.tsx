'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { OTA_ORDER_SUMMARY } from '../../graphql/operations';
import { requestGraphQL } from '../../utils/graphql-client';
import { publicAsset } from '../../utils/public-asset';
import { readConfigurationSelection } from '../ota/configuration-selection';
import OrderDetailsTable, { type SummaryModule } from './components/order-details-table';

type SummaryResponse = { otaOrderSummary: { venueName: string; modules: SummaryModule[] } | null };

type SummaryRequest =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; summary: SummaryResponse['otaOrderSummary'] };

export default function OrderPage({ venueSlug }: { venueSlug: string }) {
  const [request, setRequest] = useState<SummaryRequest>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const otaPath = '/ota/' + venueSlug;

  useEffect(() => {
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
  }, [venueSlug, attempt]);

  const summary = request.status === 'ready' ? request.summary : null;

  return (
    <main className="min-h-dvh bg-[#f8fafd] font-[Noto_Sans_SC,PingFang_SC,Microsoft_YaHei,sans-serif] text-[#202124]">
      <div className="mx-auto flex min-h-dvh max-w-[640px] flex-col">
        <header>
          <div className="flex min-h-14 items-center justify-between gap-2 px-5">
            <Link href="/" aria-label="返回首页" className="flex min-h-11 items-center gap-3 text-[17px] leading-[26px] font-medium focus-visible:outline-2 focus-visible:outline-[#0b57d0]">
              <img src={publicAsset('/order/back.svg')} alt="" width={24} height={24} />
              服务订单
            </Link>
            <span lang="en" className="font-[Roboto,Arial,sans-serif] text-[10px] leading-[14px] font-medium tracking-[0.9px] text-[#4c5563]">DESIGN SUMMARY</span>
          </div>
          <div className="px-5 pt-1.5 pb-[18px]">
            <h1 className="text-[30px] leading-[42px] font-medium">设计表汇总</h1>
            <p className="mt-1 text-sm leading-[22px] text-[#4c5563]">查看和修改已保存的 OTA 配置</p>
          </div>
        </header>

        <div className="flex flex-col gap-3 px-5 pb-5">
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
        </div>
      </div>
    </main>
  );
}
