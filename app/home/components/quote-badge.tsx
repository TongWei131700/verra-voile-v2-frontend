'use client';

import { useEffect, useState } from 'react';
import { quoteEvent, unreadMerchants } from '../../order/quote-status';

export default function QuoteBadge({ viewingPlans }: { viewingPlans: boolean }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (viewingPlans) {
      unreadMerchants(true);
      setCount(0);
      return;
    }
    const update = () => setCount(unreadMerchants());
    update();
    const events = [quoteEvent, 'storage', 'pageshow', 'focus'];
    events.forEach(event => window.addEventListener(event, update));
    return () => events.forEach(event => window.removeEventListener(event, update));
  }, [viewingPlans]);
  if (viewingPlans || !count) return null;
  return <span data-quote-count role="status" aria-label={count + ' 家商家有新报价'}
    className="absolute -top-1 left-[70%] min-w-[18px] rounded-full bg-[#cd3845] px-1 text-center text-[11px] leading-[18px] font-semibold text-white ring-1 ring-white/80">
    {count > 99 ? '99+' : count}
  </span>;
}
