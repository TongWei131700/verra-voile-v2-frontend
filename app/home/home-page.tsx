import HomeHero from './hero/home-hero';
import HomeFooter from './home-footer';
import styles from './home.module.css';

export default function HomePage() {
  return (
    <main id="home" className={styles.page}>
      <HomeHero />
      <HomeHero preview />
      <HomeFooter />
    </main>
  );
}
