import type { Metadata } from 'next';
import { defaultOtaSlug } from '../ota/ota-route';
import OrderPage from './order-page';

export const metadata: Metadata = {
  title: '设计表汇总 | 欧婚纪',
  description: '汇总已保存的 OTA 配置。',
};

export default async function OrderRoute({ searchParams }: { searchParams: Promise<{ venue?: string | string[]; source?: string | string[] }> }) {
  const { venue, source } = await searchParams;
  const venueSlug = typeof venue === 'string' && /^(?=.{1,120}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(venue) ? venue : defaultOtaSlug;
  return <OrderPage key={source === 'design' ? 'design:local' : venueSlug} fromDesign={source === 'design'} venueSlug={venueSlug} />;
}
