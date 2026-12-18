import { designOptions, isCategory } from '../../server/design/catalog';
import Link from 'next/link';
import DesignPage from './design-page';
import DefaultDesign from './default-design-page';

export const metadata = { title: '我的婚礼编排 | 欧婚纪' };
export default async function DesignRoute({ searchParams }: {
  searchParams: Promise<{ category?: string; style?: string }>;
}) {
  const { category, style } = await searchParams;
  if (isCategory(category)) {
    const options = await designOptions(category,style).catch(() => null);
    if (!options?.preview.length) return <main className="mx-auto max-w-lg px-6 py-20 text-center">
      <p role="status">{options ? '该风格暂无匹配内容' : '原站内容暂时无法加载'}</p>
      <div className="mt-6 flex justify-center gap-6 text-teal-800">
        <a href={`?category=${category}&style=${encodeURIComponent(style || '')}`}>重试</a>
        {style && <Link href={'/design?category=' + category}>查看整个板块</Link>}
        <Link href={category === 'venue' ? '/' : '/#' + category}>返回首页</Link>
      </div>
    </main>;
    return <DesignPage key={category + ':' + style} meadow={false} chapel={options} />;
  }
  return <DefaultDesign />;
}
