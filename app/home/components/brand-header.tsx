import home from '@generated/styles/home.module.css';
import styles from '@generated/styles/hero.module.css';

export default function BrandHeader() {
  return (
    <header className={`${home.container} flex items-center justify-between`}>
      <span className={`${styles.brand} font-serif`}>欧婚纪</span>
      <span className={`${styles.englishBrand} text-right`} lang="en">THE WEDDING ATLAS</span>
    </header>
  );
}
