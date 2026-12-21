import { cookies } from 'next/headers';
import Login from './components/login';
import { adminConfigured, adminCookie, validAdminSession } from '../../../server/admin-auth';
import CatalogEditor from './components/catalog-editor';

export const metadata = { title: '商品与风格管理', robots: { index: false, follow: false } };

export default async function CatalogAdminPage({ searchParams }: { searchParams: Promise<{ review?: string }> }) {
  if (!adminConfigured() || !validAdminSession((await cookies()).get(adminCookie)?.value)) return <Login />;
  const review = process.env.NODE_ENV === 'development' && (await searchParams).review === '1';
  return <CatalogEditor key={String(review)} review={review} />;
}
