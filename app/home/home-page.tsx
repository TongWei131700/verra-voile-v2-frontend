import type { HomeStyleCard } from '../../graphql/generated';
import { HOME_PAGE } from '../../graphql/operations';
import { readOperation } from '../../server/execute';
import HomeHero from './components/home-hero';
import HomeFooter from './components/home-footer';
import styles from '@generated/styles/home.module.css';

// 首页组装入口。首屏、第二屏和页脚的组件放在同目录的 components/ 下。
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
      <HomeHero cards={cards} unavailable={unavailable} />
      <HomeHero preview cards={cards} unavailable={unavailable} />
      <HomeFooter />
    </main>
  );
}
