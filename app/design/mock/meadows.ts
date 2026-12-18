import { publicAsset } from '../../../utils/public-asset';

export const meadowKey = 'verra.design.meadow.v1';
export const meadowPath = '/design?category=venue&style=meadow';
export const meadows = [
  // https://unsplash.com/photos/green-meadow-with-mountains-and-blue-sky-q-AM2TksY9E
  ['siusi', '休斯高原', '意大利', 'Alpe di Siusi', '木屋与群峰之间的开阔草甸', '草甸沿着木屋缓缓铺开，远处是层叠的山峰。可以把仪式区布置在视野开阔的一侧，用低矮的白色花丛勾勒过道，让山峰留在誓言照里。'],
  // https://unsplash.com/photos/purple-flowers-bloom-on-rolling-hills-with-scattered-trees-bXoqVF4onik
  ['velika', '维利卡牧场', '斯洛文尼亚', 'Velika Planina', '春日番红花铺满牧场的缓坡', '春日的缓坡上散落着紫色番红花。可以用淡紫色手捧花呼应草地的色彩，沿现有小路安排双人入场，保留花丛自然的轮廓。'],
  // https://unsplash.com/photos/a-grassy-field-with-a-mountain-in-the-background-5njvlF2LyyI
  ['lauterbrunnen', '劳特布龙嫩', '瑞士', 'Lauterbrunnen', '峡谷峭壁下的河谷草地', '峡谷两侧的峭壁衬出谷底明亮的草地。可以顺着山谷的方向布置座椅，让新人从草地尽头走来，背后留出一整片山景。'],
  // https://unsplash.com/photos/a-mountain-with-a-grassy-field-below-it-pCuJuy7Ic5c
  ['seceda', '塞切达山', '意大利', 'Seceda', '沿山脊起伏的高山草坡', '草坡向山脊延伸，山峰的轮廓格外鲜明。可以选用简洁的弧形花艺，配一条轻盈的头纱，拍下风吹过草坡的瞬间。'],
].map(([id, name, country, local, hint, description]) => ({
  id, name, country, local, hint, description, image: publicAsset(`/design/meadows/${id}.jpg`),
}));
