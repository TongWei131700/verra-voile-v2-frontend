import type { Metadata } from 'next';
import StylesPage from './styles-page';

// 独立风格目录，具体场地仍由 /listing 展示。
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: '婚礼场地风格 | 欧婚纪',
  description: '从城堡、森林到海岸，按婚礼风格探索欧洲场地。',
};

export default StylesPage;
