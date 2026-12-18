import type { HomeStyleCard } from '../../../graphql/generated';

// 根据 https://europewedding.cn/{板块 ID} 的分类、标签和封面整理。
const selections: Record<string, [string, string, string][]> = {
  'wedding-team': [
    ['奢华婚礼', 'Luxury', 'sposiamovi/cover/AA_Wedding_1252-2.jpg'],
    ['私密婚礼', 'Intimate', 'silvia-carli-events/cover/cover.jpg'],
    ['庄园婚礼', 'Estate', 'silvia-carli/cover/cover.jpg'],
  ],
  flowers: [
    ['混合花束', 'Mixed Bouquet', 'florajet/products/coccinelle-1.jpg'],
    ['夏季花束', 'Summer', 'florajet/products/douceur-estivale.jpg'],
    ['玫瑰花束', 'Roses', 'florajet/products/40-roses-rouges.jpg'],
  ],
  dresses: [
    ['鱼尾裙', 'Mermaid', 'dresses/wona-aveline/images/00.jpg'],
    ['直筒裙', 'Sheath', 'dresses/wona-armin/images/00.jpg'],
    ['蓬蓬裙', 'Ball Gown', 'dresses/wona-carvel/images/00.jpg'],
  ],
  photography: [
    ['纪实叙事', 'Documentary', 'photographers/margaux-kanarek/00_fb3ae844bda31b8c.jpg'],
    ['自然光', 'Natural Light', 'photographers/alicia-nacenta-photography/00.jpg'],
    ['复古胶片', 'Vintage Film', 'photographers/amormio/00.jpg'],
  ],
  wine: [
    ['红葡萄酒', 'Red Wine', 'wine/bbr-rioja-amezola-2020.jpg'],
    ['白葡萄酒', 'White Wine', 'wine/bbr-puligny-montrachet-chavy-2023.jpg'],
    ['香槟', 'Champagne', 'wine/louis-roederer-rose-brut-2017.jpg'],
  ],
  'travel-photo': [
    ['湖畔', 'Lakeside', 'travel-attractions/hallstatt.jpg'],
    ['宫殿', 'Palace', 'travel-attractions/vienna-schonbrunn.jpg'],
    ['海岛', 'Island', 'travel-attractions/santorini-oia.jpg'],
  ],
};

export function sectionStyles(id: string): HomeStyleCard[] {
  return (selections[id] ?? []).map(([title, englishTitle, path], index) => ({
    id: path, title, englishTitle, position: index + 1, targetStyleSlug: null,
    image: { url: `https://europewedding.cn/uploads/crawled/${path}`, alt: '' },
  }));
}
