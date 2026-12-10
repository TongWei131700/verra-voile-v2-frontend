'use client';

import { useState } from 'react';

export default function PascaletteBooking({ website }: { website: string }) {
  const [message, setMessage] = useState('');

  return (
    <div className="sticky bottom-0 z-[2] border-t border-[#e8e0d4] bg-[linear-gradient(#fcf9f4e0,#f8f3ecf5)] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] backdrop-blur">
      <p role="status" className={message ? 'mb-2 text-center text-xs text-[#7a6c5c]' : 'sr-only'}>{message}</p>
      <div className="grid grid-cols-2 gap-2 text-center text-xs">
        <a href={website} className="rounded-full border border-[#c4a46940] bg-white/50 px-4 py-2.5 tracking-wide text-[#7a6c5c]">咨询</a>
        <button
          type="button"
          onClick={() => setMessage('暂无可保存的配置')}
          className="cursor-pointer rounded-full border border-[#c4a4692e] bg-[linear-gradient(145deg,#3a3026,#252018,#1e1a14)] px-4 py-2.5 tracking-wide text-[#ddd0b8] shadow-sm"
        >
          保存配置
        </button>
      </div>
    </div>
  );
}
