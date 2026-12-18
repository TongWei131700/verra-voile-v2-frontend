import type { Metadata } from 'next';
import AccountPage from './home/components/account-page';
import HomeTabs from './home/components/home-tabs';
import OrderPage from './order/order-page';
import HomePage from './home/home-page';

// Next.js 的首页路由入口，负责页面元数据。首页界面由 app/home/home-page.tsx 组装。
export const metadata: Metadata = {
  title: '欧婚纪 | The Wedding Atlas',
  description: '探索草原、教堂与城堡婚礼风格。',
};

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  if (tab !== 'plans' && tab !== 'mine') return <HomePage />;
  return (
    <div className="min-h-dvh bg-white pb-[calc(var(--tab-height)+max(16px,env(safe-area-inset-bottom)))] text-neutral-900 [--tab-height:66px]">
      {tab === 'plans' ? <OrderPage homeTab fromDesign designPath="/" venueSlug="" /> : <AccountPage />}
      <HomeTabs active={tab} />
    </div>
  );
}
