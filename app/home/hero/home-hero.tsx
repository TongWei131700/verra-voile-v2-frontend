import { publicAsset } from '../../public-asset';
import Image from 'next/image';
import Link from 'next/link';
import home from '../home.module.css';
import BrandHeader from './brand-header';
import VenueStyleList from './venue-style-list';
import styles from './hero.module.css';

export default function HomeHero({ preview = false }: { preview?: boolean }) {
  const Heading = preview ? 'h2' : 'h1';
  const headingId = preview ? 'venue-preview-title' : 'home-title';
  return (
    <section id={preview ? 'venue-preview' : undefined} className={`${styles.hero} relative isolate flex flex-col justify-between`} aria-labelledby={headingId}>
      <div className={styles.backdrop} aria-hidden="true">
        <Image src={publicAsset('/home/hero/rome.jpg')} alt="" fill preload={!preview} sizes="max(100vw, 150svh)" className={styles.heroPhoto} />
      </div>
      <BrandHeader />
      <div className={home.container}>
        <div className={styles.explore}>
          <div className={`${styles.heading} flex items-center justify-between gap-2`}>
            <Heading id={headingId} className={`${styles.title} font-serif`}>设计婚礼场地</Heading>
            <Link href="/styles" className={`${styles.more} shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2`}>查看更多</Link>
          </div>
          <VenueStyleList />
          <a href={preview ? '#home' : '#venue-preview'} className={`${styles.destinationLink} flex items-center justify-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2`}>
            {preview ? '返回首页顶部' : '探索更多婚礼场地'} <span aria-hidden="true">{preview ? '↑' : '↓'}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
