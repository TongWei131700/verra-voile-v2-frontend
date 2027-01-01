import { sceneId, sceneImages } from '../../utils/venue-scene';
import type { CatalogCard } from './categories';

export function trialVenue(): CatalogCard | undefined {
  if (process.env.WEDDING_SCENE_PREVIEW !== 'true') return;
  return {
    id:sceneId, name:'深海秘境', local:'', country:'', feature:'AI 概念示意',
    image:sceneImages(0)[0], hint:'深海秘境 · AI 概念示意', source:'design-preview',
    description:'以水晶鲸鱼、鱼群天幕和镜面通道为灵感的无人概念图。加入后从三个视角试搭花路和天幕。仅供设计测试，非场地实拍。',
    keywords:'深海秘境',
  };
}

export const weddingModel = 'wan2.7-image';

// 真实试验仅在本地开发服务显式开启。额度缺失、格式错误均关闭。
export function imageLimit() {
  if (!trialVenue() || process.env.NODE_ENV !== 'development' ||
      process.env.WEDDING_IMAGE_ENABLED !== 'true' || process.env.WEDDING_IMAGE_MODEL !== weddingModel ||
      !process.env.DASHSCOPE_API_KEY?.trim()) return 0;
  const limit = process.env.WEDDING_IMAGE_DAILY_LIMIT;
  if (limit === 'unlimited') return Infinity;
  return limit && /^[1-9]\d{0,6}$/.test(limit) ? Number(limit) : 0;
}
