import Link from "next/link";
import type { HomeStyleCard } from '../../../graphql/generated';
import { publicAsset } from '../../../utils/public-asset';
import Image from 'next/image';
import home from '@generated/styles/home.module.css';
import BrandHeader from './brand-header';
import VenueStyleList from './venue-style-list';
import styles from '@generated/styles/hero.module.css';

export default function HomeHero({ preview = false, cards, unavailable }: { preview?: boolean; cards: HomeStyleCard[]; unavailable: boolean }) {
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
          <div className={styles.heading}>
            <Heading id={headingId} className={`${styles.title} font-serif`}>设计婚礼场地</Heading>
            <Link className={styles.more} href="/styles"><span>查看更多</span></Link>
          </div>
          {unavailable ? (
            <div role="status" className="py-4">
              <p>场地暂时无法加载。</p>
              <form method="get"><button className="min-h-11 underline">重试</button></form>
            </div>
          ) : <VenueStyleList cards={cards} />}
          <a href={preview ? '#home' : '#venue-preview'} className={`${styles.destinationLink} flex items-center justify-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2`}>
            {preview ? '返回首页顶部' : '探索更多婚礼场地'} <span aria-hidden="true">{preview ? '↑' : '↓'}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
