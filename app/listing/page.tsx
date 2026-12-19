import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isCategory } from '../../server/design/catalog';
import { sectionCatalogs, type Category } from '../../server/design/categories';
import ListingPage from './listing-page';

// 独立板块列表目录，类别卡片进入 /design；缺省或非法板块回到场地。
export const dynamic = 'force-dynamic';

const defaultCategory: Category = 'venue';

function resolveCategory(value: string | string[] | undefined): Category | null {
  return typeof value === 'string' && isCategory(value) ? value : null;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }): Promise<Metadata> {
  const category = resolveCategory((await searchParams).category) ?? defaultCategory;
  const catalog = sectionCatalogs[category];
  const name = catalog.heading.replace(/分类$/, '');
  return {
    title: `${catalog.heading} | 欧婚纪`,
    description: `按类别探索${name}，挑选心仪的婚礼设计。`,
  };
}

export default async function ListingRoute({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const category = resolveCategory((await searchParams).category);
  if (!category) redirect('/listing?category=' + defaultCategory);
  return <ListingPage category={category} />;
}
