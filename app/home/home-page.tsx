import type { HomeStyleCard } from '../../graphql/generated';
import { HOME_PAGE } from '../../graphql/operations';
import { readOperation } from '../../server/execute';
import HomeHero from './components/home-hero';
import HomeFooter from './components/home-footer';
import styles from '@generated/styles/home.module.css';

const sections = [
  { id: 'venues', title: '欧洲城堡', cover: 'cover-destination' },
  { id: 'wedding-team', title: '婚礼团队', cover: 'cover-team' },
  { id: 'flowers', title: '花卉', cover: 'cover-floral' },
  { id: 'dresses', title: '礼服', cover: 'cover-wedding-dress' },
  { id: 'photography', title: '摄影', cover: 'cover-wedding-photography' },
  { id: 'wine', title: '酒水宴席', cover: 'cover-wine-dining' },
  { id: 'travel-photo', title: '欧洲旅拍', cover: 'cover-travel-photo' },
];

// 首页组装入口。分类屏和页脚的组件放在同目录的 components/ 下。
export default async function HomePage() {
  let cards: HomeStyleCard[] = [];
  let unavailable = false;
  try {
    ({ homeStyleCards: cards } = await readOperation<{ homeStyleCards: HomeStyleCard[] }>(HOME_PAGE));
  } catch {
    unavailable = true;
  }
  return (
    <main id="home" className={styles.page}>
      {sections.map((section, index) => (
        <HomeHero key={section.id} section={section} next={sections[index + 1]}
          cards={cards} unavailable={unavailable} />
      ))}
      <HomeFooter />
    </main>
  );
}
