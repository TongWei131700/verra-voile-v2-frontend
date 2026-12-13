export type Field = {
  label: string;
  kind: 'text' | 'paragraph' | 'integer' | 'url' | 'image' | 'group' | 'list';
  optional?: boolean;
  fields?: Record<string, Field>;
  item?: Field;
};

const text = (label: string, optional = false): Field => ({ label, kind: 'text', optional });
const list = (label: string, item: Field): Field => ({ label, kind: 'list', item });
const group = (label: string, fields: Record<string, Field>): Field => ({ label, kind: 'group', fields });
const photo = (label: string) => group(label, {
  url: { label: '图片地址', kind: 'image' }, alt: text('替代文字', true),
  width: { label: '宽度（像素）', kind: 'integer' }, height: { label: '高度（像素）', kind: 'integer' },
});

export const configurationFields = list('配置模块', group('模块', {
  id: text('模块 ID'), name: text('模块名称'),
  options: list('卡片', group('配置卡片', {
    id: { label: '卡片 ID', kind: 'integer' }, title: text('卡片名称'),
    question: { label: '咨询问题', kind: 'paragraph' }, imageUrl: { label: '卡片图片', kind: 'image' },
  })),
}));

export const venueFields = group('场地详情', {
  name: text('中文名称'), originalName: text('原文名称', true), countryCode: text('国家代码'),
  region: text('地区'), city: text('城市'), tagline: text('封面简介'),
  about: list('场地介绍', { label: '介绍段落', kind: 'paragraph' }),
  features: list('场地特色', group('特色分组', {
    name: text('名称'), english: text('英文名称'), items: list('特色条目', text('条目')),
  })),
  address: group('地址', { street: text('街道地址'), locality: text('地区与邮编') }),
  mapUrl: { label: '地图链接', kind: 'url' }, websiteUrl: { label: '官网链接', kind: 'url' },
  sourceUrl: { label: '来源链接', kind: 'url' },
  cover: photo('封面'), portrait: photo('头像'), gallery: list('图集', photo('图集照片')),
});

export type AdminValue = string | number | null | AdminValue[] | { [key: string]: AdminValue };
export type AdminDocument = { key: string; revision: string; data: AdminValue; history: { id: string; at: string }[] };

export function blankValue(field: Field): AdminValue {
  if (field.kind === 'group') {
    return Object.fromEntries(Object.entries(field.fields!).map(([key, child]) => [key, blankValue(child)]));
  }
  if (field.kind === 'list') return [blankValue(field.item!)];
  return field.kind === 'integer' ? 0 : '';
}
