import DeferredPhoto from './deferred-photo';
import Link from "next/link";
import type { HomeStyleCard } from '../../../graphql/generated';
import { publicAsset } from '../../../utils/public-asset';
import Image from 'next/image';
import home from '@generated/styles/home.module.css';
import BrandHeader from './brand-header';
import { sectionStyles } from '../mock/section-styles';
import StyleList from './style-list';
import styles from '@generated/styles/hero.module.css';

type Section = { id: string; category: string; title: string; cover: string };

export default function HomeHero({ section, next, cards, unavailable }: {
  section: Section;
  next?: Section;
  cards: HomeStyleCard[];
  unavailable: boolean;
}) {
  const venues = section.id === 'venues';
  const photo = <Image src={publicAsset(`/home/hero/${section.cover}.jpg`)} alt="" fill preload={venues} sizes="(max-width: 768px) 100vw, max(100vw, 150svh)" className={styles.heroPhoto} />;
  const Heading = venues ? 'h1' : 'h2';
  const headingId = section.id + '-title';
  return (
    <section id={section.id} className={`${styles.hero} relative isolate flex flex-col justify-between`} aria-labelledby={headingId}>
      <div className={styles.backdrop} aria-hidden="true">
        {venues && <Image src="https://www.europewedding.cn/uploads/crawled/chateau-mcely/cm-001.jpg" alt="" fill unoptimized sizes="100vw" className={styles.heroDesktopPhoto} />}
        {venues ? photo : ['dresses', 'photography', 'wine'].includes(section.id) ? <div className={styles.dressPortrait}><DeferredPhoto>{photo}</DeferredPhoto></div> : <DeferredPhoto>{photo}</DeferredPhoto>}
      </div>
      <BrandHeader />
      <div id={venues ? 'venue-preview' : undefined} className={home.container}>
        <div className={styles.explore}>
          <div className={styles.heading}>
            <Heading id={headingId} className={`${styles.title} font-serif`}>{section.title}</Heading>
            <Link prefetch={false} className={styles.more} href={`/listing?category=${section.category}`}><span>查看更多</span></Link>
          </div>
          {!venues && (
            <StyleList category={section.category} cards={sectionStyles(section.id)} previewLabel={section.id === 'wedding-team' ? '婚礼团队风格' : section.title + '精选'} contain={section.id === 'wine'} />
          )}
          {venues && (unavailable ? (
            <div role="status" className="py-4">
              <p>场地暂时无法加载。</p>
              <form method="get"><button className="min-h-11 underline">重试</button></form>
            </div>
          ) : <StyleList category={section.category} cards={cards} />)}
          <a aria-label={next ? '探索' + next.title.replace(/^设计/, '') : '返回首页顶部'} href={next ? '#' + next.id : '#home'} className={`${styles.destinationLink} flex items-center justify-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2`}>
            {next ? '探索更多婚礼设计' : '返回首页顶部'} <span aria-hidden="true">{next ? '↓' : '↑'}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
