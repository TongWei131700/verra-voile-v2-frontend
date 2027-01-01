import { cookies } from 'next/headers';
import Login from '../catalog/components/login';
import { adminConfigured, adminCookie, validAdminSession } from '../../../server/admin-auth';
import SceneEditor from './components/scene-editor';
import { scope } from '../../../server/scenes/schema';

export const metadata = {title:'三维场景管理 · 欧婚纪',robots:{index:false,follow:false}};

export default async function ScenesPage({searchParams}:{searchParams:Promise<{venue?:string}>}) {
  if (!adminConfigured() || !validAdminSession((await cookies()).get(adminCookie)?.value)) return <Login />;
  const target = scope.safeParse((await searchParams).venue ?? '');
  return <SceneEditor initial={target.success ? target.data : ''}/>;
}
