import Link from 'next/link';
import { publicAsset } from '../../utils/public-asset';
import OrderDetailsTable from './components/order-details-table';
import { formatOrderAmount, order } from './mock/order';

export default function OrderPage({ otaPath }: { otaPath: string }) {
  const total = order.sections.reduce((amount, service) => amount + service.fee, 0);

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
            <p className="mt-1 text-sm leading-[22px] text-[#4c5563]">汇总本订单的场地、摄影及费用明细</p>
          </div>
        </header>

        <section aria-label="订单概览" className="mx-5 rounded-3xl bg-[#ecf2fc] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <dl className="min-w-0">
              <dt className="text-xs leading-[17px] text-[#4c5563]">订单编号</dt>
              <dd className="mt-[3px] font-[Roboto,Arial,sans-serif] leading-[23px] font-medium tracking-[0.3px] [overflow-wrap:anywhere]">{order.number}</dd>
            </dl>
            <span className="flex shrink-0 items-center gap-[5px] rounded-full bg-[#c4eed0] py-[5px] pr-2.5 pl-2 text-xs leading-[18px] font-medium text-[#0d5426]">
              <img src={publicAsset('/order/confirmed.svg')} alt="" width={15} height={15} />
              {order.status}
            </span>
          </div>
          <dl className="mt-[9px] flex justify-between gap-2 border-t border-[#d1dded] pt-[9px] text-xs leading-[18px]">
            <dt className="text-[#4c5563]">下单日期</dt>
            <dd className="font-[Roboto,Arial,sans-serif] font-medium"><time dateTime={order.date}>{order.date.replaceAll('-', '.')}</time></dd>
          </dl>
        </section>

        <div className="flex flex-col gap-[18px] px-5 py-5">
          {order.sections.map(service => <OrderDetailsTable key={service.id} service={service} otaPath={otaPath} />)}
        </div>

        <footer className="mt-auto border-t border-[#d3e0f4] bg-[#e7effc] px-5 pt-3.5 pb-[34px]">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div>
              <h2 className="leading-6 font-medium">订单合计</h2>
              <p className="mt-[3px] text-xs leading-[18px] text-[#4c5563]">含场地与摄影服务费用</p>
            </div>
            <p className="font-[Roboto,Arial,sans-serif] text-[31px] leading-[42px] font-medium tracking-[-0.5px] text-[#0b57d0]">
              {formatOrderAmount(total)}
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
