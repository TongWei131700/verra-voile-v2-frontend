import { publicAsset } from './public-asset';

export const sections = [
  { id: 'venues', title: '设计场地', cover: 'cover-destination' },
  { id: 'wedding-team', title: '设计婚礼团队', cover: 'cover-team' },
  { id: 'flowers', title: '设计婚礼花艺', cover: 'cover-floral' },
  { id: 'dresses', title: '设计礼服', cover: 'cover-wedding-dress' },
  { id: 'photography', title: '设计摄影', cover: 'cover-wedding-photography' },
  { id: 'wine', title: '设计酒水宴席', cover: 'cover-wine-dining' },
  { id: 'travel-photo', title: '设计目的地旅拍', cover: 'cover-travel-photo' },
];

export function moduleCover(category: string) {
  const section = sections.find(item => item.id === (category === 'venue' ? 'venues' : category));
  return section && publicAsset(`/home/hero/${section.cover}.jpg`);
}
