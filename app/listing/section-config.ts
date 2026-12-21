import { publicAsset } from '../../utils/public-asset';
import type { Category } from '../../server/design/categories';

// 七个板块列表页共用场地模式的文案、空态与灵感推荐配置。
export type SectionRecommendation = { label: string; caption?: string; image: string };
export type ListingFilterOption = { value: string; label?: string; count: number };
export type ListingFilterGroup = { key: string; title: string; english: string; options: ListingFilterOption[] };
export type SectionConfig = {
  eyebrow: string;
  banner: string;
  sheetTitle: string;
  prompt: string;
  placeholder: string;
  closeLabel: string;
  gridError: string;
  gridEmpty: string;
  filterView: (total: number | null) => string;
  hintExamples: [string, string];
  recommendations: SectionRecommendation[];
};

const viewResults = (total: number | null) => total === null ? '查看结果' : `查看 ${total} 项结果`;

export const sectionConfigs: Record<Category, SectionConfig> = {
  venue: {
    eyebrow: 'The venue edit',
    banner: '您最想去哪办婚礼',
    sheetTitle: '您的场地灵感',
    prompt: '您最想去哪儿办梦中婚礼',
    placeholder: '您最想去哪儿办梦中婚礼',
    closeLabel: '关闭场地灵感',
    gridError: '场地暂时无法加载',
    gridEmpty: '没有匹配的场地',
    filterView: total => total === null ? '查看场地' : `查看 ${total} 处场地`,
    hintExamples: ['城堡', '湖畔'],
    recommendations: [
      { label: '法国', caption: 'France', image: publicAsset('/design/chapels/chateau-de-veves.jpg') },
      { label: '意大利', caption: 'Italy', image: publicAsset('/design/chapels/villa-di-maiano.jpg') },
      { label: '西班牙', caption: 'Spain', image: publicAsset('/design/chapels/castell-de-peralada.jpg') },
      { label: '希腊', caption: 'Greece', image: publicAsset('/design/chapels/alsos-nimfon.jpg') },
      { label: '云南', caption: '中国', image: publicAsset('/design/meadows/siusi.jpg') },
      { label: '三亚', caption: '中国', image: publicAsset('/design/wedding-arch.jpg') },
    ],
  },
  'wedding-team': {
    eyebrow: 'The team edit',
    banner: '您最想请怎样的婚礼团队',
    sheetTitle: '您的团队灵感',
    prompt: '您最想请怎样的婚礼团队',
    placeholder: '您最想请怎样的婚礼团队',
    closeLabel: '关闭团队灵感',
    gridError: '团队暂时无法加载',
    gridEmpty: '没有匹配的团队',
    filterView: viewResults,
    hintExamples: ['奢华婚礼', '目的地婚礼'],
    recommendations: [
      { label: '奢华婚礼', caption: 'Luxury', image: publicAsset('/home/hero/cover-team.jpg') },
      { label: '私密婚礼', caption: 'Intimate', image: publicAsset('/home/styles/castle.jpg') },
      { label: '目的地婚礼', caption: 'Destination', image: publicAsset('/design/chapels/villa-di-maiano.jpg') },
      { label: '极光婚礼', caption: 'Aurora', image: publicAsset('/design/meadows/lauterbrunnen.jpg') },
      { label: '托斯卡纳婚礼', caption: 'Tuscany', image: publicAsset('/design/chapels/villa-medicea-di-lilliano.jpg') },
      { label: '城堡婚礼', caption: 'Castle', image: publicAsset('/design/chapels/chateau-de-veves.jpg') },
    ],
  },
  flowers: {
    eyebrow: 'The floral edit',
    banner: '您最想要怎样的婚礼花艺',
    sheetTitle: '您的花艺灵感',
    prompt: '您最想要怎样的婚礼花艺',
    placeholder: '您最想要怎样的婚礼花艺',
    closeLabel: '关闭花艺灵感',
    gridError: '花艺暂时无法加载',
    gridEmpty: '没有匹配的花艺',
    filterView: viewResults,
    hintExamples: ['手捧花', '桌花'],
    recommendations: [
      { label: '混合花束', caption: 'Mixed Bouquet', image: publicAsset('/home/hero/cover-floral.jpg') },
      { label: '夏季花束', caption: 'Summer', image: publicAsset('/design/flower-aisle.jpg') },
      { label: '花艺摆件', caption: 'Arrangement', image: publicAsset('/design/inspiration.jpg') },
      { label: '绿植', caption: 'Plants', image: publicAsset('/catalog/configuration/2.jpg') },
      { label: '白色鲜花', caption: 'White Florals', image: publicAsset('/design/wedding-arch.jpg') },
      { label: '鲜花拱门', caption: 'Arch', image: publicAsset('/catalog/configuration/3.jpg') },
    ],
  },
  dresses: {
    eyebrow: 'The dress edit',
    banner: '您最想要怎样的婚礼礼服',
    sheetTitle: '您的礼服灵感',
    prompt: '您最想要怎样的婚礼礼服',
    placeholder: '您最想要怎样的婚礼礼服',
    closeLabel: '关闭礼服灵感',
    gridError: '礼服暂时无法加载',
    gridEmpty: '没有匹配的礼服',
    filterView: viewResults,
    hintExamples: ['蕾丝', '长拖尾'],
    recommendations: [
      { label: '鱼尾裙', caption: 'Mermaid', image: publicAsset('/home/hero/cover-wedding-dress.jpg') },
      { label: '直筒裙', caption: 'Sheath', image: publicAsset('/catalog/configuration/3.jpg') },
      { label: '蓬蓬裙', caption: 'Ball Gown', image: publicAsset('/catalog/configuration/4.jpg') },
      { label: 'A 字裙', caption: 'A-line', image: publicAsset('/catalog/pascalette/clp-001.jpg') },
      { label: '蕾丝', caption: 'Lace', image: publicAsset('/catalog/pascalette/clp-002.jpg') },
      { label: '长拖尾', caption: 'Long Train', image: publicAsset('/catalog/pascalette/clp-003.jpg') },
    ],
  },
  photography: {
    eyebrow: 'The photo edit',
    banner: '您最想留住怎样的婚礼瞬间',
    sheetTitle: '您的摄影灵感',
    prompt: '您最想留住怎样的婚礼瞬间',
    placeholder: '您最想留住怎样的婚礼瞬间',
    closeLabel: '关闭摄影灵感',
    gridError: '摄影暂时无法加载',
    gridEmpty: '没有匹配的摄影',
    filterView: viewResults,
    hintExamples: ['纪实', '自然光'],
    recommendations: [
      { label: '纪实叙事', caption: 'Documentary', image: publicAsset('/home/hero/cover-wedding-photography.jpg') },
      { label: '自然光', caption: 'Natural Light', image: publicAsset('/home/styles/meadow.jpg') },
      { label: '复古胶片', caption: 'Vintage Film', image: publicAsset('/design/chapels/orchardleigh-estate.jpg') },
      { label: '私密婚礼', caption: 'Elopement', image: publicAsset('/design/meadows/seceda.jpg') },
      { label: '目的地婚礼', caption: 'Destination', image: publicAsset('/design/chapels/la-masia-alt-penedes.jpg') },
      { label: '电影感', caption: 'Cinematic', image: publicAsset('/catalog/pascalette/clp-000.jpg') },
    ],
  },
  wine: {
    eyebrow: 'The wine edit',
    banner: '您最想为婚宴挑选什么酒',
    sheetTitle: '您的酒水灵感',
    prompt: '您最想为婚宴挑选什么酒',
    placeholder: '您最想为婚宴挑选什么酒',
    closeLabel: '关闭酒水灵感',
    gridError: '酒水暂时无法加载',
    gridEmpty: '没有匹配的酒水',
    filterView: viewResults,
    hintExamples: ['香槟', '红葡萄酒'],
    recommendations: [
      { label: '红葡萄酒', caption: 'Red Wine', image: publicAsset('/home/hero/cover-wine-dining.jpg') },
      { label: '白葡萄酒', caption: 'White Wine', image: publicAsset('/catalog/pascalette/clp-002.jpg') },
      { label: '香槟', caption: 'Champagne', image: publicAsset('/catalog/configuration/1.jpg') },
      { label: '甜葡萄酒', caption: 'Sweet Wine', image: publicAsset('/catalog/configuration/4.jpg') },
      { label: '桃红葡萄酒', caption: 'Rosé Wine', image: publicAsset('/catalog/pascalette/clp-003.jpg') },
      { label: '香槟塔', caption: 'Champagne Tower', image: publicAsset('/catalog/pascalette/clp-001.jpg') },
    ],
  },
  'travel-photo': {
    eyebrow: 'The travel edit',
    banner: '您最想去哪里拍婚礼旅拍',
    sheetTitle: '您的旅拍灵感',
    prompt: '您最想去哪里拍婚礼旅拍',
    placeholder: '您最想去哪里拍婚礼旅拍',
    closeLabel: '关闭旅拍灵感',
    gridError: '旅拍暂时无法加载',
    gridEmpty: '没有匹配的旅拍',
    filterView: viewResults,
    hintExamples: ['极光', '海岛'],
    recommendations: [
      { label: '湖畔婚礼', caption: 'Lakeside', image: publicAsset('/home/hero/cover-travel-photo.jpg') },
      { label: '宫殿', caption: 'Palace', image: publicAsset('/design/chapels/castell-de-peralada.jpg') },
      { label: '海岛', caption: 'Island', image: publicAsset('/design/chapels/alsos-nimfon.jpg') },
      { label: '城堡婚礼', caption: 'Castle', image: publicAsset('/design/chapels/chateau-de-veves.jpg') },
      { label: '极光', caption: 'Aurora', image: publicAsset('/design/meadows/lauterbrunnen.jpg') },
      { label: '自然奇观', caption: 'Nature', image: publicAsset('/design/chapels/schloss-spiez.jpg') },
    ],
  },
};
