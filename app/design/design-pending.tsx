'use client';

import { useLinkStatus } from 'next/link';
import { createPortal } from 'react-dom';
import { publicAsset } from '../../utils/public-asset';

export default function DesignPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <div role="status" aria-label="设计页加载中" className="fixed inset-0 z-[100] overflow-hidden touch-none bg-[#061326] text-white" onClick={event => event.stopPropagation()}>
      <span className="absolute -inset-4 bg-cover bg-center blur-xl motion-safe:animate-pulse"
        style={{ backgroundImage: 'url(' + publicAsset('/design/3d/deep-sea.webp') + ')' }} />
    </div>,
    document.body,
  );
}
