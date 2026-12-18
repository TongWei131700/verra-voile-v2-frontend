import { isCategory } from '../../server/design/catalog';
import type { Metadata } from 'next';
import { defaultOtaSlug } from '../ota/ota-route';
import OrderPage from './order-page';

export const metadata: Metadata = {
  title: '设计表汇总 | 欧婚纪',
  description: '汇总已保存的 OTA 配置。',
};

export default async function OrderRoute({ searchParams }: { searchParams: Promise<{ venue?: string | string[]; style?: string; category?:string; source?: string | string[] }> }) {
  const { venue, source, style, category } = await searchParams;
  const venueSlug = typeof venue === 'string' && /^(?=.{1,120}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(venue) ? venue : defaultOtaSlug;
  const moduleId = isCategory(category) ? category : style === 'chapel' ? 'venue' : null;
  const designPath = moduleId ? '/design?category=' + moduleId + (style ? '&style=' + encodeURIComponent(style) : '')
    : style === 'meadow' ? '/design?category=venue&style=meadow' : '/design';
  return <OrderPage key={source === 'design' ? designPath : venueSlug} designPath={designPath}
    fromDesign={source === 'design'} venueSlug={venueSlug} />;
}
