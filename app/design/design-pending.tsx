'use client';

import { useLinkStatus } from 'next/link';
import { createPortal } from 'react-dom';

export default function DesignPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <div role="status" aria-label="设计页加载中" className="fixed inset-0 z-[100] overflow-hidden touch-none bg-[#061326] text-white" onClick={event => event.stopPropagation()}>
      <span className="absolute inset-0 bg-cover bg-center bg-radial from-[#25415b] via-[#11243c] to-[#061326] motion-safe:animate-pulse" />
    </div>,
    document.body,
  );
}
