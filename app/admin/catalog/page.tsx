import { cookies } from 'next/headers';
import Login from './components/login';
import { adminConfigured, adminCookie, validAdminSession } from '../../../server/admin-auth';
import CatalogEditor from './components/catalog-editor';

export const metadata = { title: '商品与风格管理', robots: { index: false, follow: false } };

export default async function CatalogAdminPage({ searchParams }: { searchParams: Promise<{ review?: string; tab?: string; focus?: string; batch?: string; product?: string; category?: string; origin?: string }> }) {
  if (!adminConfigured() || !validAdminSession((await cookies()).get(adminCookie)?.value)) return <Login />;
  const params = await searchParams;
  const enabled = process.env.NODE_ENV === 'development' && process.env.CARD_AGENT_ENABLED !== 'false';
  const generate = enabled && params.tab === 'generate';
  const discovery = process.env.NODE_ENV === 'development' && process.env.VENUE_DISCOVERY_ENABLED !== 'false' && params.tab === 'discovery';
  const review = generate || (process.env.NODE_ENV === 'development' && params.review === '1');
  return <CatalogEditor key={[generate,review,discovery,params.batch,params.focus,params.product,params.origin].join('-')} review={review}
    generate={generate} discovery={discovery} enabled={enabled} focus={params.focus} batch={params.batch} productId={params.product} initialCategory={params.category} initialOrigin={params.origin} />;
}
