import { useState } from 'react';

const offers: Record<string, [string, string, string]> = {
  venue: ['云畔庄园', '28,000', '仪式场地租用、基础桌椅及清场'],
  'wedding-team': ['拾光婚礼策划', '12,800', '婚礼策划、流程设计及现场统筹'],
  flowers: ['花序工作室', '6,800', '新娘手捧花、仪式花艺及现场布置'],
  dresses: ['月白婚纱', '4,800', '主婚纱租赁、试纱及尺寸调整'],
  photography: ['光屿影像', '8,800', '婚礼当日跟拍及照片精修'],
  wine: ['长桌宴会', '16,000', '婚宴餐食及基础酒水服务'],
  'travel-photo': ['远岸旅拍', '9,800', '旅拍路线设计、外景拍摄及精修'],
};

export default function SampleQuote({ category }: { category: string }) {
  const [open, setOpen] = useState(false);
  const [name, price, scope] = offers[category] ?? offers.venue;
  return <div className="mt-3 rounded-2xl bg-[#f7f5f1] text-neutral-900">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-20 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="mb-1 flex items-center gap-2 text-xs text-neutral-600">报价商家
          <span className="rounded bg-[#ebe5da] px-1.5 py-0.5 text-[11px] text-[#665338]">模拟报价</span>
        </span>
        <span className="text-[15px] font-medium">{name}</span>
      </span>
      <span className="text-lg font-semibold tabular-nums">¥{price}</span>
      <svg aria-hidden="true" viewBox="0 0 20 20" className={open ? 'size-4 rotate-180' : 'size-4'} fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="m4 7 6 6 6-6" />
      </svg>
    </button>
    {open && <div className="mx-4 border-t border-black/10 py-3 text-sm leading-6">
      <p>{scope}</p>
      <p className="text-xs text-neutral-500">仅为示例，不计入账单。</p>
    </div>}
  </div>;
}
