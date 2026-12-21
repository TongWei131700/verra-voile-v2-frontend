import { moduleCover } from '../../utils/design-sections';
import { categoryKeys, type Category } from '../design/categories';

// 七板块灵感的板块差异只落在本配置表：提示词领域、澄清问题、缺图示意与归一化同义词。
export type InspirationConfig = {
  label: string;
  focus: string;
  cardHint: string;
  question: string;
  image: string;
  synonyms: [string, string][];
};

const configs: Record<Category, Omit<InspirationConfig, 'image'>> = {
  venue: {
    label: '婚礼场地', focus: '场地类型、国家地区、景观与仪式形式',
    cardHint: '名称为场地类型与风格组合，不捏造具体商家、容量或价格。',
    question: '想在哪个国家或哪种场地办婚礼，比如城堡、湖畔或庄园？',
    synonyms: [['château|chateau|castle|schloss', '城堡'], ['villa|estate', '庄园'], ['meadow|lawn', '草原']],
  },
  'wedding-team': {
    label: '婚礼团队', focus: '服务风格、目的地与团队专长',
    cardHint: '名称为服务风格组合，不捏造具体工作室、档期或报价。',
    question: '想要哪种风格的婚礼团队，比如奢华、私密或目的地婚礼？',
    synonyms: [['luxury', '奢华'], ['intimate|elopement', '私密'], ['destination', '目的地']],
  },
  flowers: {
    label: '婚礼花艺', focus: '花材、颜色、风格和用途',
    cardHint: '名称仅花艺商品名，不捏造花店与价格。',
    question: '喜欢哪种花材、颜色或花艺形式？',
    synonyms: [['bouquet|捧花束', '手捧花'], ['roses?', '玫瑰'], ['violets?', '紫罗兰'], ['hydrangea', '绣球']],
  },
  dresses: {
    label: '婚礼礼服', focus: '廓形、面料、领口与拖尾',
    cardHint: '名称为廓形与面料组合，不捏造品牌系列与尺码库存。',
    question: '偏好哪种廓形或面料，比如鱼尾、蕾丝或长拖尾？',
    synonyms: [['mermaid', '鱼尾'], ['ball gown', '蓬蓬裙'], ['a-line', 'A字裙'], ['lace', '蕾丝']],
  },
  photography: {
    label: '婚礼摄影', focus: '拍摄风格、光线与叙事方式',
    cardHint: '名称为拍摄风格组合，不捏造摄影师、档期或套餐价格。',
    question: '喜欢哪种拍摄风格，比如纪实、自然光或复古胶片？',
    synonyms: [['documentary', '纪实'], ['film', '胶片'], ['cinematic', '电影感']],
  },
  wine: {
    label: '婚礼酒水', focus: '酒款类型、产区与年份偏好',
    cardHint: '名称为酒款类型与产区组合，不捏造酒庄、年份评分或价格。',
    question: '想为婚宴挑哪类酒，比如香槟、红葡萄酒或桃红？',
    synonyms: [['champagne', '香槟'], ['rosé|rose wine', '桃红葡萄酒'], ['red wine', '红葡萄酒']],
  },
  'travel-photo': {
    label: '目的地旅拍', focus: '取景地主题、景观与季节',
    cardHint: '名称为取景地主题组合，不捏造具体机位、许可或费用。',
    question: '想去哪种地方旅拍，比如湖畔、宫殿、海岛或极光？',
    synonyms: [['aurora', '极光'], ['palace', '宫殿'], ['island', '海岛'], ['lakeside', '湖畔']],
  },
};

export function inspirationConfig(category: Category): InspirationConfig {
  return { ...configs[category], image: moduleCover(category)! };
}

// 灰度名单仅服务端裁决；未配置或配置为空时默认七板块全开，非法板块名忽略。
export function enabledCategories(env: Record<string, string | undefined> = process.env): Category[] {
  const raw = env.INSPIRATION_CATEGORIES;
  if (!raw || !raw.trim()) return [...categoryKeys];
  const picked = raw.split(',').map(value => value.trim()).filter((value): value is Category =>
    (categoryKeys as readonly string[]).includes(value));
  return [...new Set(picked)];
}

// 灵感服务按服务端配置开放：未配置的环境（含 CI 冒烟构建）保持关闭，不读库不调模型。
export function inspirationAvailable(env: Record<string, string | undefined> = process.env): boolean {
  if (!env.ADMIN_DATABASE_URL || !['rules', 'mock', 'qwen'].includes(env.INSPIRATION_MODE ?? '')) return false;
  if (env.INSPIRATION_MODE !== 'qwen') return true;
  return !!env.DASHSCOPE_API_KEY && !env.DASHSCOPE_API_KEY.startsWith('sk-sp-')
    && env.QWEN_BASE_URL === 'https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1';
}