import Image from 'next/image';
import Link from 'next/link';
import type { HomeStyleCard } from '../../../graphql/generated';
import styles from '@generated/styles/hero.module.css';

export default function StyleCard({ card, category = "venue", contain }: { card: HomeStyleCard; category?: string; contain?: boolean }) {
  const content = (
    <>
      <div className={`${styles.cardPhoto} relative`}>
        <Image src={card.image.url} alt={card.image.alt} unoptimized={card.image.url.startsWith("https://")} fill sizes="(min-width: 900px) 170px, 128px" className={contain ? 'object-contain bg-white' : 'object-cover'} />
      </div>
      <div className={`${styles.caption} flex justify-between`}>
        <div className="font-serif">
          <p className={styles.cardName}>{card.title}</p>
          <p className={styles.cardEnglish} lang="en">{card.englishTitle}</p>
        </div>
        <span className={styles.cardNumber} aria-hidden="true">{String(card.position).padStart(2, '0')}</span>
      </div>
    </>
  );
  return (
    <li className={styles.card}>
      <Link prefetch={false} href={{ pathname: '/design', query: {category, style:card.englishTitle.toLowerCase().replaceAll(' ', '-')} }}
        className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
        {content}
      </Link>
    </li>
  );
}
