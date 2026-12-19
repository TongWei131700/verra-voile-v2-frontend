import { publicAsset } from './public-asset';

export const sections = [
  { id: 'venues', category: 'venue', title: '设计场地', cover: 'cover-destination' },
  { id: 'wedding-team', category: 'wedding-team', title: '设计婚礼团队', cover: 'cover-team' },
  { id: 'flowers', category: 'flowers', title: '设计婚礼花艺', cover: 'cover-floral' },
  { id: 'dresses', category: 'dresses', title: '设计礼服', cover: 'cover-wedding-dress' },
  { id: 'photography', category: 'photography', title: '设计摄影', cover: 'cover-wedding-photography' },
  { id: 'wine', category: 'wine', title: '设计酒水宴席', cover: 'cover-wine-dining' },
  { id: 'travel-photo', category: 'travel-photo', title: '设计目的地旅拍', cover: 'cover-travel-photo' },
];

export function moduleCover(category: string) {
  const section = sections.find(item => item.category === category);
  return section && publicAsset(`/home/hero/${section.cover}.jpg`);
}
