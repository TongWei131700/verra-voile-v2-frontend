'use client';

import { useLinkStatus } from 'next/link';
import { createPortal } from 'react-dom';
import DesignSkeleton from './design-skeleton';

export default function DesignPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] touch-none bg-white" onClick={event => event.stopPropagation()}>
      <DesignSkeleton />
    </div>,
    document.body,
  );
}
