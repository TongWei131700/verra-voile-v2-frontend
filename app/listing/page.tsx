import type { ListingStyles, VenueConnection } from '../../graphql/generated';
import { LISTING_STYLES, LISTING_VENUES } from '../../graphql/operations';
import { readOperation } from '../../server/execute';
import type { Metadata } from 'next';
import ListingPage from './listing-page';

export const metadata: Metadata = {
  title: '风格精选 | 欧婚纪',
  description: '浏览城堡、森林和海岸风格的婚礼场地。',
};

// Route entry for the standalone style catalog.
export const dynamic = 'force-dynamic';

export default async function ListingRoute({ searchParams }: { searchParams: Promise<{ style?: string | string[] }> }) {
  const { style } = await searchParams;
  try {
    const { listingStyles } = await readOperation<{ listingStyles: ListingStyles }>(LISTING_STYLES);
    const selected = listingStyles.styles.find(item => item.slug === style)?.slug ?? listingStyles.defaultStyleSlug;
    const input = { styleSlug: selected, sort: 'FEATURED', first: 8 };
    const { listingVenues } = await readOperation<{ listingVenues: VenueConnection }>(LISTING_VENUES, { input });
    return <ListingPage styles={listingStyles.styles} initialStyle={selected} initialVenues={listingVenues} />;
  } catch {
    return (
      <main className="mx-auto min-h-dvh max-w-[640px] px-5 py-12">
        <h1 className="text-2xl font-bold">商品列表暂时无法加载</h1>
        <form method="get" className="mt-4"><button className="min-h-11 underline">重试</button></form>
      </main>
    );
  }
}
