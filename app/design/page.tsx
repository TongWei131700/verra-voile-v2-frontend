import { chapelOptions } from '../../server/design/chapels';
import DesignPage from './chapel-page';
import DefaultDesign from './design-page';

export const metadata = { title: '我的婚礼编排 | 欧婚纪' };
export default async function DesignRoute({ searchParams }: {
  searchParams: Promise<{ category?: string; style?: string }>;
}) {
  const { category, style } = await searchParams;
  if (category === 'venue' && style === 'chapel') {
    const options = await chapelOptions().catch(() => null);
    if (!options?.preview.length) return <main className="p-8">教堂场地暂时无法加载，请稍后刷新重试。</main>;
    return <DesignPage key="chapel" meadow={false} chapel={options} />;
  }
  return <DefaultDesign />;
}
