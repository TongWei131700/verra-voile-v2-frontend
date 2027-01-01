import { Suspense } from 'react';
import DesignSkeleton from '../design/design-skeleton';
import { designOptions, isCategory } from '../../server/design/catalog';
import Link from 'next/link';
import { imageLimit } from '../../server/design/scene-config';
import DesignPage from '../design/design-page';
import DefaultDesign from '../design/default-design-page';

export const metadata = { title: 'Old Design · 我的婚礼编排 | 欧婚纪' };
export default async function DesignRoute({ searchParams }: {
  searchParams: Promise<{ category?: string; style?: string; from?: string; orderQuery?: string; venue?: string }>;
}) {
  const { category, style, from, orderQuery, venue } = await searchParams;
  const returnPath = from === 'plans' ? '/?tab=plans' : from === 'order'
    ? '/order?' + (typeof orderQuery === 'string' && orderQuery ? new URLSearchParams(orderQuery).toString() : 'source=design')
    : undefined;
  if (!isCategory(category)) return <DefaultDesign returnPath={returnPath} backHome={from === 'order-back'} />;
  return (
    <Suspense key={category + ':' + style} fallback={<DesignSkeleton />}>
      <CatalogDesign category={category} style={style} returnPath={returnPath} venue={venue} />
    </Suspense>
  );
}

async function CatalogDesign({ category, style, returnPath, venue }: {
  category: Parameters<typeof designOptions>[0]; style?: string; returnPath?: string; venue?: string;
}) {
  const options = await designOptions(category,style).catch(() => null);
  if (!options?.preview.length) return <main className="mx-auto max-w-lg px-6 py-20 text-center">
    <p role="status">{options ? '该风格暂无匹配内容' : '原站内容暂时无法加载'}</p>
    <div className="mt-6 flex justify-center gap-6 text-teal-800">
      <a href={`?category=${category}&style=${encodeURIComponent(style || '')}`}>重试</a>
      {style && <Link href={'/design?category=' + category}>查看整个板块</Link>}
      <Link href={returnPath ?? (category === 'venue' ? '/' : '/#' + category)}>{returnPath ? '返回我的方案' : '返回首页'}</Link>
    </div>
  </main>;
  return <DesignPage liveScene={category === 'venue' && imageLimit() > 0} returnPath={returnPath} key={category + ':' + style} meadow={false} chapel={options} pickedVenue={venue} />;
}
