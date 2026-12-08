import styles from '@generated/styles/home.module.css';

export default function HomeFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`${styles.container} ${styles.footerRow} flex items-center justify-between`}>
        <span className="font-serif">欧婚纪</span>
        <span className={styles.footerLabel} lang="en">THE WEDDING ATLAS</span>
      </div>
    </footer>
  );
}
