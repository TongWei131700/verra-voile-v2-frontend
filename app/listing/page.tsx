import type { Metadata } from 'next';
import ListingPage from './listing-page';

export const metadata: Metadata = {
  title: '风格精选 | 欧婚纪',
  description: '浏览草原、森林和海岸风格商品。',
};

// Route entry for the standalone style catalog.
export default function ListingRoute() {
  return <ListingPage />;
}
