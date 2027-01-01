'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { Category } from '../../../server/design/categories';
import CatalogDetail from './catalog-detail';

type DetailRequest = { resume: (design: boolean) => void };

type Props = {
  title: string;
  src: string;
  returnHref: string;
  returnLabel: string;
  item?: { category: Category; slug: string };
};

export default function DesignScene({ title, src, returnHref, returnLabel, item }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [detail, setDetail] = useState<DetailRequest | null>(null);

  useLayoutEffect(() => {
    if (!item) return;
    const host = frame.current!;
    // 仅接管同源场景发给自身 iframe 的详情请求。未选条目时沿用场景内置面板。
    function open(event: Event) {
      event.preventDefault();
      setDetail((event as CustomEvent<DetailRequest>).detail);
    }
    host.addEventListener('verra:open-detail', open);
    return () => host.removeEventListener('verra:open-detail', open);
  }, [item]);

  return (
    <>
      <iframe ref={frame} title={title} src={src}
        data-return-href={returnHref} data-return-label={returnLabel}
        data-catalog-detail={item ? '' : undefined}
        className="block size-full border-0 [color-scheme:dark]" />
      {item && detail && (
        <CatalogDetail category={item.category} slug={item.slug} onClose={design => {
          setDetail(null);
          detail.resume(design);
        }} />
      )}
    </>
  );
}
