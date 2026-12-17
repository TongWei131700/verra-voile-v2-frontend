import { chapelOptions } from '../../server/design/chapels';
import type { Metadata } from 'next';
import { defaultOtaSlug } from '../ota/ota-route';
import OrderPage from './order-page';

export const metadata: Metadata = {
  title: '设计表汇总 | 欧婚纪',
  description: '汇总已保存的 OTA 配置。',
};

export default async function OrderRoute({ searchParams }: { searchParams: Promise<{ venue?: string | string[]; style?: string; source?: string | string[] }> }) {
  const { venue, source, style } = await searchParams;
  const venueSlug = typeof venue === 'string' && /^(?=.{1,120}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(venue) ? venue : defaultOtaSlug;
  const chapel = source === 'design' && style === 'chapel';
  const options = chapel ? await chapelOptions().catch(() => null) : null;
  if (chapel && !options?.venues.length) return <main className="p-8">教堂场地暂时无法加载，请稍后刷新重试。</main>;
  return <OrderPage chapel={options?.venues} meadow={source === 'design' && style === 'meadow'} key={source === 'design' ? 'design:local' : venueSlug} fromDesign={source === 'design'} venueSlug={venueSlug} />;
}
