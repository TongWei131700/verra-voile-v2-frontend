import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { adminConfigured, adminCookie, validAdminSession } from '../../../server/ota-admin-auth';
import OtaAdminEditor from './components/ota-admin-editor';

export const metadata: Metadata = { title: 'OTA 数据管理', robots: { index: false, follow: false } };

export default async function OtaAdminPage() {
  const session = (await cookies()).get(adminCookie)?.value;
  const configured = adminConfigured();
  const loggedIn = configured && validAdminSession(session);
  return <OtaAdminEditor configured={configured} loggedIn={loggedIn} />;
}
