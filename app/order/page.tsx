import type { Metadata } from 'next';
import OrderPage from './order-page';

export const metadata: Metadata = {
  title: '设计表汇总 | 欧婚纪',
  description: '汇总本订单的场地、摄影及费用明细。',
};

export default async function OrderRoute({ searchParams }: { searchParams: Promise<{ venue?: string | string[] }> }) {
  const { venue } = await searchParams;
  const otaPath = typeof venue === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(venue) ? '/ota/' + venue : '/ota';
  return <OrderPage otaPath={otaPath} />;
}
