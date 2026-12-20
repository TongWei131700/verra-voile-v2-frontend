'use client';

import { useState, type ReactNode } from 'react';
import PhotoViewer from '../../components/photo-viewer';

export default function OtaGallery({photos, children}: {photos: string[]; children: ReactNode}) {
  const [index, setIndex] = useState<number | null>(null);
  return <>
    <div className="columns-1 gap-2 sm:columns-2 md:columns-3 md:gap-4" onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest('a[data-index]');
      if (!link) return;
      event.preventDefault();
      setIndex(Number(link.getAttribute('data-index')));
    }}>{children}</div>
    {index !== null && <PhotoViewer photos={photos} initial={index} name="场地" onClose={() => setIndex(null)} />}
  </>;
}
