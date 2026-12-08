import type { Metadata } from 'next';
import HomePage from './home/home-page';

// Next.js 的首页路由入口，负责页面元数据。首页界面由 app/home/home-page.tsx 组装。
export const metadata: Metadata = {
  title: '欧婚纪 | The Wedding Atlas',
  description: '探索草原、教堂与城堡婚礼风格。',
};

export const dynamic = 'force-dynamic';

export default HomePage;
