import HomeHero from './components/home-hero';
import HomeFooter from './components/home-footer';
import styles from '@generated/styles/home.module.css';

// 首页组装入口。首屏、第二屏和页脚的组件放在同目录的 components/ 下。
export default function HomePage() {
  return (
    <main id="home" className={styles.page}>
      <HomeHero />
      <HomeHero preview />
      <HomeFooter />
    </main>
  );
}
