import { database } from './database';
import { sections } from '../utils/design-sections';
import { publicAsset } from '../utils/public-asset';
import { homeStyleCards } from './catalog';
import { findStyle, type Category, type CatalogEdits } from './design/categories';

// 主题文案与首推顺序由服务端维护，风格名称和标识复用分类目录。
const stories: Record<Category, [string, string, string, string[]]> = {
  venue: ['婚礼场地', '您只管设计梦中的婚礼', '剩下的，交给我们来实现。', []],
  'wedding-team': ['婚礼团队', '和谁一起筹备？', '让熟悉当地的团队，陪你们把想法变成婚礼。', ['luxury','intimate','estate']],
  flowers: ['婚礼花艺', '捧一束什么花？', '从手捧花开始，定下婚礼的颜色。', ['mixed-bouquet','summer','roses']],
  dresses: ['婚纱礼服', '穿哪一袭白纱？', '缎面的光，或是风吹过薄纱的样子。', ['mermaid','sheath','ball-gown']],
  photography: ['婚礼摄影', '想留住哪一刻？', '交换戒指之前，也有值得珍藏的眼神。', ['documentary','natural-light','vintage-film']],
  wine: ['酒水宴席', '为相聚举杯吧。', '与远道而来的人，分享一桌当地风味。', ['red-wine','white-wine','champagne']],
  'travel-photo': ['目的地旅拍', '下一站，去哪儿？', '把婚礼后的旅行，也收进你们的相册。', ['lakeside','palace','island']],
};

export async function readHome() {
  const [venues, edits] = await Promise.all([
    homeStyleCards(),
    database().query<{category: Category; styles: CatalogEdits['styles']}>(
      "SELECT category, data->'styles' AS styles FROM catalog_edits"
    ),
  ]);
  const changes = new Map(edits.rows.map(row => [row.category, row.styles]));
  const chapters = sections.map(({ id, category, cover }) => {
    const key = category as Category;
    const overrides = changes.get(key) ?? {};
    const [name, title, caption, styles] = stories[key];
    const design = '/design?category=' + category;
    const listing = '/listing?category=' + category;
    const cards = key === 'venue' ? venues.flatMap(card => {
      const style = card.targetStyleSlug || card.englishTitle.toLowerCase().replaceAll(' ', '-');
      const edit = overrides[style];
      if (edit === null) return [];
      return { title: edit?.name ?? String(card.title), englishTitle: edit?.english ?? String(card.englishTitle), image: String(card.image.url),
        href: design + '&style=' + encodeURIComponent(style) };
    }) : styles.flatMap(style => {
      if (overrides[style] === null) return [];
      const item = overrides[style] ?? findStyle(key, style);
      if (!item) throw new Error('Unknown homepage style ' + style);
      return { title: item.name, englishTitle: item.english ?? '', image: publicAsset(`/home/styles/${style}.jpg`),
        href: design + '&style=' + style };
    });
    return { id, category, cover: publicAsset(`/home/hero/${cover}.jpg`), name, title, caption, design, listing, cards };
  });
  return { chapters, brand: '欧婚纪', englishBrand: 'THE WEDDING ATLAS', intro: '设计您自己的',
    more: '查看更多', englishMore: 'All Styles', scroll: '滚动探索', swipe: '上滑探索' };
}

export type HomeData = Awaited<ReturnType<typeof readHome>>;
