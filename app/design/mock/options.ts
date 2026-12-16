import { publicAsset } from '../../../utils/public-asset';

const cover = (name: string) => publicAsset(`/home/hero/cover-${name}.jpg`);
export const groups = [
  { name: '迎宾签到', image: cover('team'), hint: '花艺 · 签到 · 合影', ideas: ['复古迎宾牌','用鲜花布置迎宾区','拍立得留言墙'] },
  { name: '婚礼仪式', image: cover('destination'), hint: '入场 · 誓言 · 戒指', ideas: ['草坪婚礼','和家人一起入场','交换戒指','宣读誓言'] },
  { name: '晚宴派对', image: cover('wine-dining'), hint: '餐酒 · 蛋糕 · 舞会', ideas: ['香槟塔','在星空下跳第一支舞','切婚礼蛋糕'] },
  { name: '自由创意', image: cover('wedding-dress'), hint: '留言 · 纪念 · 惊喜', ideas: ['花瓣雨退场','给宾客写一封信','布置烛光长桌'] },
];
export const photos = [cover('floral'), publicAsset('/ota/pascalette/clp-000.jpg')];
export function imageFor(value: string, group: number) {
  if (/鲜花|花瓣|花艺/.test(value)) return publicAsset('/ota/configuration/2.jpg');
  if (/迎宾牌|入场/.test(value)) return publicAsset('/ota/configuration/3.jpg');
  if (/拍立得|合影/.test(value)) return photos[1];
  return (groups.find(item => item.name === value || item.ideas.includes(value)) ?? groups[group]).image;
}
