import type { Row } from './original';

// 七个板块的分类目录与匹配规则。沿用旧项目列表页的分类字段，既有首页风格标识和标题保持不变。
export const categoryKeys = ['venue', 'wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo'] as const;
export type Category = typeof categoryKeys[number];

export type CatalogCard = {
  id: string;
  name: string;
  local: string;
  image: string;
  country: string;
  feature: string;
  description: string;
  hint: string;
  source: string;
  keywords: string;
};

export type CatalogEntry = { row: Row; card: CatalogCard };
export type CategoryStyle = {
  slug: string;
  name: string;
  english?: string;
  match: (row: Row, card: CatalogCard) => boolean;
};
export type CategoryGroup = {
  key: string;
  title: string;
  english: string;
  items: CategoryStyle[];
  source?: 'destinations' | 'catalog';
};
export type SectionCatalog = { heading: string; english: string; anchor: string; groups: CategoryGroup[] };

export type CategoryListingItem = {
  key: string;
  slug: null;
  name: string;
  english?: string;
  image: string;
  category: Category;
  style?: string;
};
export type CategoryListing = {
  heading: string;
  english: string;
  anchor: string;
  groups: { key: string; title: string; english: string; source?: 'destinations' | 'catalog'; items: CategoryListingItem[] }[];
};

const asRow = (value: unknown): Row => value && typeof value === 'object' ? value as Row : {};
const asList = (value: unknown): unknown[] => {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value : [];
};
const str = (...values: unknown[]) => {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value;
  return '';
};

export function labels(value: unknown): string[] {
  return asList(value).map(item => {
    const object = asRow(item);
    return str(item, object.labelCn, object.label_cn, object.name_cn, object.title_cn, object.label, object.name, object.title, object.text);
  }).filter(Boolean);
}

// 原站标签夹带多余空白，匹配前统一去掉，避免“鱼 尾”“海滨度 假村”这类值漏判。
const compact = (value: string) => value.replace(/\s+/g, '');
const field = (key: string, pattern: RegExp) => (row: Row) => pattern.test(labels(row[key]).map(compact).join('|'));
const keywords = (pattern: RegExp) => (_row: Row, card: CatalogCard) => pattern.test(card.keywords);
const exact = (key: string, value: string) => (row: Row) => str(row[key]) === value;
const wineTag = (key: string, pattern: RegExp) => (row: Row) => pattern.test(str(asRow(row.tags)[key]));
const wineTagIs = (key: string, value: string) => (row: Row) => str(asRow(row.tags)[key]) === value;

type Rule = [slug: string, name: string, english: string, match: CategoryStyle['match']];
const group = (key: string, title: string, english: string, items: Rule[]): CategoryGroup => ({
  key, title, english,
  items: items.map(([slug, name, itemEnglish, match]) => ({
    slug, name, ...(itemEnglish ? { english: itemEnglish } : {}), match,
  })),
});

// 首页既有风格沿用原先的关键词正则，保证 /design?category=…&style=… 结果兼容。
const legacy = {
  meadow: keywords(/草原|草甸|草坪|草地|meadow|lawn/i),
  castle: keywords(/城堡|古堡|château|castle|schloss/i),
  luxury: keywords(/奢华|高端|luxury/i),
  intimate: keywords(/私密|小型|亲密|intimate/i),
  estate: keywords(/庄园|别墅|酒庄|estate|villa/i),
  'mixed-bouquet': keywords(/混合花束/),
  summer: keywords(/夏季花束/),
  roses: keywords(/玫瑰花束/),
  mermaid: keywords(/鱼尾|美人鱼|mermaid/i),
  sheath: keywords(/直筒|直身|sheath/i),
  'ball-gown': keywords(/蓬裙|公主裙|ball gown/i),
  documentary: keywords(/纪实|叙事|documentary/i),
  'natural-light': keywords(/自然光|natural light/i),
  'vintage-film': keywords(/复古|胶片|film/i),
  'red-wine': keywords(/红葡萄酒/),
  'white-wine': keywords(/白葡萄酒/),
  champagne: keywords(/香槟/),
  lakeside: keywords(/湖畔|湖泊|湖边|湖景/),
  palace: keywords(/宫殿|皇宫|王宫/),
  island: keywords(/海岛|岛屿|群岛/),
};
const category = (slug: string) => exact('category', slug);

const vintageYears = ['2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2014'];

export const sectionCatalogs: Record<Category, SectionCatalog> = {
  venue: {
    heading: '婚礼场地分类', english: 'Venue Categories', anchor: '/#venues',
    groups: [
      group('type', '类型', 'Venue Type', [
        ['meadow', '草原与草坪', 'Meadow', legacy.meadow],
        ['chapel', '教堂', 'Chapel', field('venue_types', /教堂|礼拜堂/)],
        ['castle', '城堡', 'Castle', legacy.castle],
        ['estate', '庄园', 'Estate', field('venue_types', /庄园|农舍|农场|谷仓|乡村/)],
        ['hotel', '酒店', 'Hotel', field('venue_types', /酒店|宴会厅|餐厅|民宿|接待|会议/)],
        ['garden', '花园', 'Garden', field('venue_types', /花园|公园|庭院/)],
        ['historic', '历史建筑', 'Historic', field('venue_types', /历史|古迹|遗产|修道院|宫殿|豪宅/)],
        ['seaside', '海滨', 'Seaside', field('venue_types', /海滨|海景|海岸|海滩|湖畔|湖景|悬崖/)],
        ['winery', '酒庄', 'Winery', field('venue_types', /酒庄|葡萄园|葡萄酒/)],
        ['resort', '度假村', 'Resort', field('venue_types', /度假村|度假屋|水疗度假|静修/)],
        ['villa', '别墅', 'Villa', field('venue_types', /别墅|私人|豪宅/)],
      ]),
      { key: 'destination', title: '场地', english: 'Venues', items: [], source: 'destinations' },
    ],
  },
  'wedding-team': {
    heading: '婚礼团队分类', english: 'Wedding Team Categories', anchor: '/#wedding-team',
    groups: [
      group('specialty', '专长', 'Specialty', [
        ['luxury', '奢华婚礼', 'Luxury', legacy.luxury],
        ['intimate', '私密婚礼', 'Intimate', legacy.intimate],
        ['estate', '庄园婚礼', 'Estate', legacy.estate],
        ['castle', '城堡婚礼', 'Castle', field('specialties', /城堡/)],
        ['seaside', '海滨婚礼', 'Seaside', field('specialties', /海滨|海岸|海岛|岛屿|湖畔|海景|圣托里尼|米科诺斯|科孚/)],
        ['destination', '目的地婚礼', 'Destination', field('specialties', /目的地|全球|海外|国际/)],
        ['aurora', '极光婚礼', 'Aurora', field('specialties', /极光/)],
        ['tuscany', '托斯卡纳婚礼', 'Tuscany', field('specialties', /托斯卡纳/)],
        ['amalfi', '阿马尔菲海岸', 'Amalfi Coast', field('specialties', /阿马尔菲/)],
      ]),
      { key: 'catalog', title: '团队', english: 'Teams', items: [], source: 'catalog' },
    ],
  },
  flowers: {
    heading: '婚礼花艺分类', english: 'Floral Categories', anchor: '/#flowers',
    groups: [
      group('bouquet', '花束与花礼', 'Bouquets & Gifts', [
        ['mixed-bouquet', '混合花束', 'Mixed Bouquet', legacy['mixed-bouquet']],
        ['summer', '夏季花束', 'Summer', legacy.summer],
        ['roses', '玫瑰花束', 'Roses', legacy.roses],
        ['curated', '花艺师精选', 'Curated', category('花艺师精选')],
        ['gifts', '花卉与礼物', 'Gifts', category('花卉与礼物')],
        ['arrangement', '花艺摆件', 'Arrangement', category('花艺摆件')],
        ['plants', '绿植', 'Plants', category('绿植')],
      ]),
      group('studio', '花艺工作室', 'Floral Studios', [
        ['luxury-floral', '奢华花艺', 'Luxury Floral', field('specialties', /奢华/)],
        ['sustainable', '可持续花艺', 'Sustainable', field('specialties', /可持续/)],
        ['planning', '婚礼策划', 'Planning', field('specialties', /婚礼策划|婚礼花艺|全方位花艺/)],
        ['installation', '定制花艺装置', 'Installation', field('specialties', /定制花艺装置/)],
        ['delivery', '当日配送', 'Same-day Delivery', field('specialties', /当日配送/)],
        ['daily', '日常花束', 'Daily Bouquet', field('specialties', /日常花束/)],
      ]),
      { key: 'catalog', title: '花艺', english: 'Florals', items: [], source: 'catalog' },
    ],
  },
  dresses: {
    heading: '婚礼礼服分类', english: 'Dress Categories', anchor: '/#dresses',
    groups: [
      group('series', '系列', 'Series', [
        ['atelier', 'Atelier 系列', 'Atelier', category('atelier')],
        ['white', 'White 系列', 'White', category('white')],
        ['couture', 'Couture 高定', 'Couture', category('couture')],
        ['bridal-alchemy', 'Bridal Alchemy', '', category('bridal-alchemy')],
        ['gemini', 'Gemini', '', category('gemini')],
        ['alma-de-oro', 'Alma de Oro', '', category('alma-de-oro')],
        ['amore-in-fiore', 'Amore in Fiore', '', category('amore-in-fiore')],
        ['endless-styles', 'Endless Styles', '', category('endless-styles')],
        ['miami-bliss', 'Miami Bliss', '', category('miami-bliss')],
        ['maison-blanche', 'Maison Blanche', '', category('maison-blanche')],
        ['veils', 'Veils 头纱', 'Veils', category('veils')],
      ]),
      group('silhouette', '廓形', 'Silhouette', [
        ['mermaid', '鱼尾裙', 'Mermaid', legacy.mermaid],
        ['sheath', '直筒裙', 'Sheath', legacy.sheath],
        ['ball-gown', '蓬蓬裙', 'Ball Gown', legacy['ball-gown']],
        ['a-line', 'A 字裙', 'A-line', field('highlights', /A字/i)],
      ]),
      { key: 'catalog', title: '礼服', english: 'Dresses', items: [], source: 'catalog' },
    ],
  },
  photography: {
    heading: '婚礼摄影分类', english: 'Photography Categories', anchor: '/#photography',
    groups: [
      group('style', '拍摄风格', 'Photography Style', [
        ['documentary', '纪实叙事', 'Documentary', legacy.documentary],
        ['natural-light', '自然光', 'Natural Light', legacy['natural-light']],
        ['vintage-film', '复古胶片', 'Vintage Film', legacy['vintage-film']],
        ['cinematic', '电影感', 'Cinematic', field('photo_styles', /电影感/)],
        ['emotional', '情感叙事', 'Emotional', field('photo_styles', /情感|真实/)],
        ['editorial', '编辑式美学', 'Editorial', field('photo_styles', /编辑/)],
        ['destination', '目的地婚礼', 'Destination', field('photo_styles', /目的地|旅拍|全球/)],
        ['elopement', '私密婚礼', 'Elopement', field('photo_styles', /私密|私奔|亲密/)],
      ]),
      { key: 'catalog', title: '摄影', english: 'Photography', items: [], source: 'catalog' },
    ],
  },
  wine: {
    heading: '婚礼酒水分类', english: 'Wine Categories', anchor: '/#wine',
    groups: [
      group('type', '酒款类型', 'Wine Type', [
        ['red-wine', '红葡萄酒', 'Red Wine', legacy['red-wine']],
        ['white-wine', '白葡萄酒', 'White Wine', legacy['white-wine']],
        ['champagne', '香槟', 'Champagne', legacy.champagne],
        ['sweet-wine', '甜葡萄酒', 'Sweet Wine', wineTagIs('type', '甜葡萄酒')],
        ['rose-wine', '桃红葡萄酒', 'Rosé Wine', wineTagIs('type', '桃红葡萄酒')],
      ]),
      group('region', '产区', 'Region', [
        ['france', '法国', 'France', wineTag('region', /法国|France|Provence|Médoc|Libournais|Touraine|Beaune|Méditerranée/i)],
        ['spain', '西班牙', 'Spain', wineTag('region', /西班牙|Spain/i)],
        ['italy', '意大利', 'Italy', wineTag('region', /意大利|Italy/i)],
        ['new-zealand', '新西兰', 'New Zealand', wineTag('region', /新西兰|New\s*Zealand/i)],
        ['australia', '澳大利亚', 'Australia', wineTag('region', /澳大利亚|Australia/i)],
        ['portugal', '葡萄牙', 'Portugal', wineTag('region', /葡萄牙|Portugal/i)],
        ['united-kingdom', '英国', 'United Kingdom', wineTag('region', /英国|United\s*Kingdom|UK/i)],
        ['united-states', '美国', 'United States', wineTag('region', /美国|United\s*States|USA/i)],
        ['argentina', '阿根廷', 'Argentina', wineTag('region', /阿根廷|Argentina/i)],
        ['germany', '德国', 'Germany', wineTag('region', /德国|Germany/i)],
        ['greece', '希腊', 'Greece', wineTag('region', /希腊|Greece/i)],
        ['hungary', '匈牙利', 'Hungary', wineTag('region', /匈牙利|Hungary/i)],
      ]),
      group('vintage', '年份', 'Vintage', [
        ...vintageYears.map((year): Rule => [year, year + ' 年份', 'Vintage', wineTagIs('vintage', year)]),
        ['nv', 'NV', 'Non-Vintage', wineTagIs('vintage', 'NV')],
      ]),
      { key: 'catalog', title: '酒水', english: 'Wines', items: [], source: 'catalog' },
    ],
  },
  'travel-photo': {
    heading: '目的地旅拍分类', english: 'Travel Photo Categories', anchor: '/#travel-photo',
    groups: [
      group('theme', '拍摄主题', 'Theme', [
        ['lakeside', '湖畔', 'Lakeside', legacy.lakeside],
        ['palace', '宫殿', 'Palace', legacy.palace],
        ['island', '海岛', 'Island', legacy.island],
        ['castle', '城堡', 'Castle', field('tags', /城堡|古堡/)],
        ['church', '教堂', 'Church', field('tags', /教堂|大教堂/)],
        ['heritage', '世界遗产', 'World Heritage', field('tags', /世界遗产/)],
        ['medieval', '中世纪', 'Medieval', field('tags', /中世纪|老城|古城/)],
        ['baroque', '巴洛克', 'Baroque', field('tags', /巴洛克/)],
        ['landmark', '城市地标', 'Landmark', field('tags', /城市地标|地标/)],
        ['nature', '自然奇观', 'Nature', field('tags', /自然奇观|国家公园|山脉|山岳|山峰|峡湾|冰川|瀑布|雪山|火山/)],
        ['alps', '阿尔卑斯', 'Alps', field('tags', /阿尔卑斯/)],
        ['aurora', '极光', 'Aurora', field('tags', /极光|北极圈|北极/)],
      ]),
      { key: 'catalog', title: '旅拍', english: 'Travel Photo', items: [], source: 'catalog' },
    ],
  },
};

export function findStyle(category: Category, style: string): CategoryStyle | null {
  const section = sectionCatalogs[category];
  if (!section) return null;
  for (const group of section.groups) {
    const item = group.items.find(item => item.slug === style);
    if (item) return item;
  }
  return null;
}

export function categoryListing(category: Category, entries: CatalogEntry[], section = sectionCatalogs[category]): CategoryListing {
  return {
    heading: section.heading,
    english: section.english,
    anchor: section.anchor,
    groups: section.groups.map(group => ({
      key: group.key, title: group.title, english: group.english,
      ...(group.source ? { source: group.source } : {}),
      items: group.items.map(item => {
        const matched = entries.find(entry => item.match(entry.row, entry.card));
        return {
          key: category + ':' + item.slug,
          slug: null,
          name: item.name,
          ...(item.english ? { english: item.english } : {}),
          image: matched?.card.image ?? '',
          category,
          ...(matched ? { style: item.slug } : {}),
        };
      }),
    })),
  };
}

export type ProductEdit = { name: string; image: string; local: string; country: string; description: string; styles: string[]; created?: boolean };
export type StyleEdit = { name: string; english: string; group: string };
export type CatalogEdits = {
  products: Record<string, ProductEdit | null>;
  styles: Record<string, StyleEdit | null>;
};

export function managedSection(category: Category, edits: CatalogEdits) {
  const section = sectionCatalogs[category];
  const defaults = new Map(section.groups.flatMap(group => group.items.map(item => [item.slug, item] as const)));
  const groups = section.groups.map(group => {
    const items: CategoryStyle[] = group.items.flatMap(item => {
      if (!Object.hasOwn(edits.styles, item.slug)) return [item];
      const style = edits.styles[item.slug];
      return style?.group === group.key ? [{ ...item, ...style }] : [];
    });
    const defaultsInGroup = new Set(group.items.map(item => item.slug));
    for (const [slug, style] of Object.entries(edits.styles)) {
      if (style?.group === group.key && !defaultsInGroup.has(slug)) items.push({ ...style, slug, match: defaults.get(slug)?.match ?? (() => false) });
    }
    return { ...group, items: items.map(item => ({
      ...item, match(value: Row, card: CatalogCard) {
        const edit = Object.hasOwn(edits.products, card.id) && edits.products[card.id];
        return edit ? edit.styles.includes(item.slug) : item.match(value, card);
      },
    })) };
  });
  return { ...section, groups };
}

export function managedRows(rows: Row[], edits: CatalogEdits): Row[] {
  const remaining = new Map(Object.entries(edits.products));
  const apply = (slug: string, edit: ProductEdit, base: Row): Row => ({
    ...base, slug, name_cn: edit.name, name: edit.local || edit.name, name_en: edit.local,
    country_cn: edit.country, country: edit.country, cover_image: edit.image,
    description_preview: edit.description, description_cn: edit.description,
    tagline_cn: edit.description || edit.name,
  });
  const result = rows.flatMap(value => {
    const id = String(value.slug || value.productId);
    if (!remaining.has(id)) return [value];
    const edit = remaining.get(id);
    remaining.delete(id);
    return edit ? [apply(id, edit, value)] : [];
  });
  for (const [id, edit] of remaining) if (edit) result.push(apply(id, edit, {}));
  return result;
}
