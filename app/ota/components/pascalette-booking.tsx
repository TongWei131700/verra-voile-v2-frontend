'use client';

import { useRouter } from 'next/navigation';
import { type SubmitEvent, useState } from 'react';
import { configurationFormId, selectionStorageKey } from '../configuration-selection';

export default function PascaletteBooking({ website, venueSlug }: { website: string; venueSlug: string }) {
  const router = useRouter();
  const [message, setMessage] = useState('');

  function saveConfiguration(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!data.has('configurationReady')) {
      setMessage('请等场地配置加载完成后再保存');
      return;
    }

    try {
      localStorage.setItem(selectionStorageKey(venueSlug), JSON.stringify(data.getAll('option')));
    } catch {
      setMessage('浏览器暂时无法保存配置，请重试');
      return;
    }
    router.push('/order?' + new URLSearchParams({ venue: venueSlug }));
  }

  return (
    <div className="sticky bottom-0 z-[2] border-t border-[#e8e0d4] bg-[linear-gradient(#fcf9f4e0,#f8f3ecf5)] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] backdrop-blur">
      <p role="status" className={message ? 'mb-2 text-center text-xs text-[#7a6c5c]' : 'sr-only'}>{message}</p>
      <form id={configurationFormId} onSubmit={saveConfiguration} className="mx-auto grid max-w-md grid-cols-2 gap-2 text-center text-xs">
        <a href={website} className="rounded-full border border-[#c4a46940] bg-white/50 px-4 py-2.5 tracking-wide text-[#7a6c5c]">咨询</a>
        <button
          type="submit"
          className="cursor-pointer rounded-full border border-[#c4a4692e] bg-[linear-gradient(145deg,#3a3026,#252018,#1e1a14)] px-4 py-2.5 tracking-wide text-[#ddd0b8] shadow-sm"
        >
          保存配置
        </button>
      </form>
    </div>
  );
}
