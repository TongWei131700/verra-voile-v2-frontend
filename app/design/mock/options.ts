import { publicAsset } from '../../../utils/public-asset';

const cover = (name: string) => publicAsset(`/home/hero/cover-${name}.jpg`);
export const groups = [
  { name: '迎宾签到', image: cover('team'), hint: '花艺 · 签到 · 合影', ideas: ['复古迎宾牌','用鲜花布置迎宾区','拍立得留言墙'] },
  { name: '婚礼仪式', image: cover('destination'), hint: '入场 · 誓言 · 戒指', ideas: ['草坪婚礼','和家人一起入场','交换戒指','宣读誓言'] },
  { name: '晚宴派对', image: cover('wine-dining'), hint: '餐酒 · 蛋糕 · 舞会', ideas: ['香槟塔','在星空下跳第一支舞','切婚礼蛋糕'] },
  { name: '自由创意', image: cover('wedding-dress'), hint: '留言 · 纪念 · 惊喜', ideas: ['花瓣雨退场','给宾客写一封信','布置烛光长桌'] },
];
export const photos = [cover('floral'), publicAsset('/catalog/pascalette/clp-000.jpg')];
// Soulseeker · https://unsplash.com/photos/aRQrz0fclB8
export const ideaImage = publicAsset('/design/wedding-arch.jpg');
export const descriptions: Record<string, string> = {
  '复古迎宾牌': '用旧木框装裱一张手写欢迎信，写上两个人的名字和婚礼日期。把它放在宾客下车后第一眼就能看到的地方。',
  '用鲜花布置迎宾区': '从手捧花里挑两种主花，分插在高低不同的玻璃瓶里。让花枝沿签到桌的一侧铺开，另一侧留给宾客写下祝福。',
  '拍立得留言墙': '在迎宾桌放一台拍立得、几支笔和一篮小木夹。请宾客拍下合影，在相纸下方写一句祝福，再把照片夹到留言墙上。',
  '草坪婚礼': '把座椅沿草坪排成浅弧，中央留一条自然的入场小径。仪式区用低矮花丛围出轮廓，让远处的风景也留在画面里。',
  '和家人一起入场': '选一段对家人有特别意义的音乐，一起走过仪式通道。在交接前留一点时间，给彼此一个拥抱。',
  '交换戒指': '请一位亲友把戒指送到你们面前。为对方戴上戒指时，说一句只属于你们的承诺。',
  '宣读誓言': '从一段共同的回忆写起，再说说未来想一起度过的日常。把誓言写在两张相配的卡片上，婚礼后留作纪念。',
  '香槟塔': '在晚宴开场时一起向杯塔顶端注入香槟。等酒液沿杯沿流下，再邀请亲友共同举杯。',
  '在星空下跳第一支舞': '晚宴后把灯光调暗，在露天舞池中央跳第一支舞。最后一段邀请亲友加入，让舞池慢慢热闹起来。',
  '切婚礼蛋糕': '把蛋糕放在宾客能围拢的桌边。一起切下第一块，再把它分享给想特别感谢的人。',
  '花瓣雨退场': '在通道两侧的座位上放好小纸筒，装入场地允许使用的花瓣。两人牵手经过时，请宾客轻轻抛起花瓣。',
  '给宾客写一封信': '为每位宾客写下一件你们共同经历的小事。把信封当作席位卡，让大家入座时收到一份专属的感谢。',
  '布置烛光长桌': '沿长桌交错摆放暖光电子蜡烛和小束鲜花。把装饰控制在视线以下，方便对坐的亲友聊天。',
};

export function imageFor(value: string, group: number) {
  if (Object.hasOwn(descriptions, value)) return ideaImage;
  if (/鲜花|花瓣|花艺/.test(value)) return publicAsset('/catalog/configuration/2.jpg');
  if (/迎宾牌|入场/.test(value)) return publicAsset('/catalog/configuration/3.jpg');
  if (/拍立得|合影/.test(value)) return photos[1];
  return (groups.find(item => item.name === value || item.ideas.includes(value)) ?? groups[group]).image;
}
