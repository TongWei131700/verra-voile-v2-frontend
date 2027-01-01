'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { designOrigin } from '../design-navigation';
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
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement>(null);
  const [detail, setDetail] = useState<DetailRequest | null>(null);

  useLayoutEffect(() => {
    const host = frame.current!;
    const origin = designOrigin();
    if (origin === 'listing') host.dataset.returnLabel = '返回列表';
    if (origin === 'home') host.dataset.returnLabel = '返回首页';
    function goBack(event: Event) {
      event.preventDefault();
      // 仅对本站发起的同标签页跳转使用浏览器后退。避免从分享链接退到站外。
      if (origin && history.length > 1) router.back();
      else window.location.replace(returnHref);
    }
    host.addEventListener('verra:return', goBack);
    // 仅接管同源场景发给自身 iframe 的详情请求。未选条目时沿用场景内置面板。
    function open(event: Event) {
      event.preventDefault();
      setDetail((event as CustomEvent<DetailRequest>).detail);
    }
    if (item) host.addEventListener('verra:open-detail', open);
    return () => {
      host.removeEventListener('verra:return', goBack);
      host.removeEventListener('verra:open-detail', open);
    };
  }, [item, returnHref, router]);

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
