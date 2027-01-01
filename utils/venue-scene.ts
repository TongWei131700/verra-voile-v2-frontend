import { publicAsset } from './public-asset';

export const sceneId = 'design-deep-sea-10034811';
export const sceneVersion = 'v1';
export const viewNames = ['全厅正面', '通道花艺', '仰望天幕'];
export const actionRows = [['粉色花路','蓝白花路'],['紫色天幕','蓝色天幕']];

// 第一位代表粉色花路，第二位代表紫色天幕。近景与仰视各只依赖一项。
export const scenes = [
  ['a','b','c'],
  ['a-pink','b-pink','c'],
  ['a-violet','b','c-violet'],
  ['a-mix','b-pink','c-violet'],
] as const;
export type AisleView = typeof scenes[number][0 | 1];
export function sceneImages(preset: number) {
  return scenes[preset].map(file => publicAsset(`/design/deep-sea/${sceneVersion}/${file}.webp`));
}

type Change = {kind:'venue'|'unknown'} | {kind:'live'|'preset'; preset:number; flowers:boolean; canopy:boolean};
const unknown = {kind:'unknown'} as const;
const flowers = /^(?:通道|过道|走道|走廊|花路|路引|走道旁|过道旁|通道旁|两侧)(?:的)?(?:两侧|两边|旁边)?(?:的)?(?:路引|花朵|花艺|鲜花|花路|花丛|花)?/;
const canopy = /^(?:天幕|穹顶|顶屏|天花板)(?:的)?(?:灯光|颜色|色调)?/;
const edit = /^(?:请|我想|想要|帮我|把|将|让)*/;
const verb = /^(?:都)?(?:的)?(?:颜色|色调)?(?:改|换|变|调|调整|更换|设置)?(?:为|成|一下)?/;
const keepStart = /^(?:保留|保持|不要改动|不要改|别动|不改)(?:原来的)?/;
const keepEnd = /(?:保持不变|别动|不要动|不要改|不动|不变|不改|保留)$/;
const accents = /^(?:每隔?[一二三两123]盏球灯)?(?:点缀|加上?|增添|增加|添加|插入)(?:一点|一些|少量|一小簇|一簇|几朵|一束)?(?:金黄|黄|淡黄|橙|香槟|粉|白|红|紫|淡紫|蓝|橘|珊瑚|浅粉)(?:色)?(?:小)?(?:鲜花|花朵|花|玫瑰|小?雏菊|郁金香|绣球|百合|满天星|向日葵|洋桔梗)$/;
const colours = /^(?:香槟|金黄|黄|淡黄|橙|白|红|紫|淡紫|蓝|橘|珊瑚|浅粉|奶油白|酒红|玫瑰红|金|鹅黄|橙红|米白|桃粉|淡粉|马卡龙|绿)(?:色)?(?:的)?(?:小花|花|玫瑰|小?雏菊|郁金香|绣球|百合|满天星|向日葵|洋桔梗)?$/;

// 整句匹配，禁止把未理解的限定、否定或别的场地转发给图像模型。
export function parseScene(input: string, current: number): Change {
  const text = input.replace(/\s/g,'').replace(/[。！!]+$/,'')
    .replace(/(?:原来的)?(粉|蓝白)色?花(?:路)?和(紫|蓝)色天幕(?:都)?保留/g,'保留$1色花路，保留$2色天幕');
  if (!text || input.length > 160) return unknown;
  if (/教堂|酒店|场地|礼堂|宴会厅|城堡|庄园|草坪|草原|海滩|沙滩|古堡|花园|婚礼堂|换个地方/.test(text)) return {kind:'venue'};
  let preset = current;
  let changed = 0, locked = 0, live = false, adding = false;
  for (const part of text.split(/[，,、。；;]|同时|并且/)) {
    let target = part.replace(edit,'');
    const keep = keepStart.test(target) || keepEnd.test(target);
    if (keep) {
      target = target.replace(keepStart,'').replace(keepEnd,'');
      if (/^(?:桌花|桌位|吊饰|鲸鱼|球灯|其他|其它|其余)$/.test(target)) continue;
    }
    target = target.replace(/^沿(?:着)?/,'').replace(/^(粉色|蓝白色?)(花路)/,'$2$1').replace(/^(紫色|蓝色)(天幕)/,'$2$1');
    const bit = flowers.test(target) ? 1 : canopy.test(target) ? 2 : 0;
    if (!bit) return unknown;
    let value = target.replace(bit === 1 ? flowers : canopy,'').replace(verb,'');
    if (bit === 1 && accents.test(value.replace(/^(粉色|蓝白色?)/,''))) {
      if (value.startsWith('粉色') && !(current & 1) || value.startsWith('蓝白') && (current & 1)) return unknown;
      value = value.replace(/^(粉色|蓝白色?)/,'');
    }
    const on = bit === 1 ? /^粉色?$/.test(value) : /^紫色?$/.test(value);
    const off = bit === 1 ? /^蓝白色?$/.test(value) : /^蓝色?$/.test(value);
    if (keep) {
      if (changed & bit && !(adding && bit === 1 && value)) return unknown;
      if (value && ((!on && !off) || on !== !!(current & bit))) return unknown;
      locked |= bit;
      continue;
    }
    if ((changed | locked) & bit) return unknown;
    changed |= bit;
    if (on || off) preset = on ? preset | bit : preset & ~bit;
    else if (bit === 1 && (accents.test(value) || colours.test(value))) {
      live = true;
      adding = accents.test(value);
    }
    else return unknown;
  }
  if (!changed || (live && changed !== 1)) return unknown;
  return {kind:live ? 'live' : 'preset', preset, flowers:!!(changed & 1), canopy:!!(changed & 2)};
}
