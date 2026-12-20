import { redirect } from 'next/navigation';

// 已分享的预览链接继续指向正式首页。
export default function AtlasRoute() {
  redirect('/');
}
