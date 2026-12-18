import HomeTabs from './components/home-tabs';
import type { HomeStyleCard } from '../../graphql/generated';
import { HOME_PAGE } from '../../graphql/operations';
import { readOperation } from '../../server/execute';
import HomeHero from './components/home-hero';
import HomeFooter from './components/home-footer';
import styles from '@generated/styles/home.module.css';

import { sections } from '../../utils/design-sections';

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
      <HomeTabs />
    </main>
  );
}
