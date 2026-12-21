import { isCategory } from '../../server/design/catalog';
import type { Metadata } from 'next';
import OrderPage from './order-page';

export const metadata: Metadata = {
  title: '设计表汇总 | 欧婚纪',
  description: '查看已保存的婚礼方案。',
};

export default async function OrderRoute({ searchParams }: { searchParams: Promise<{ venue?: string | string[]; style?: string; category?:string; source?: string | string[] }> }) {
  const params = await searchParams;
  const { style, category } = params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') query.set(key, value);
    else if (Array.isArray(value)) value.forEach(item => query.append(key, item));
  }
  const moduleId = isCategory(category) ? category : style === 'chapel' ? 'venue' : null;
  const designPath = moduleId ? '/design?category=' + moduleId + (style ? '&style=' + encodeURIComponent(style) : '')
    : style === 'meadow' ? '/design?category=venue&style=meadow' : '/design';
  return <OrderPage orderQuery={query.toString()} key={designPath} designPath={designPath} />;
}
