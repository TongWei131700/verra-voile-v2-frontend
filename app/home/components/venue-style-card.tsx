import Image from 'next/image';
import Link from 'next/link';
import type { HomeStyleCard } from '../../../graphql/generated';
import styles from '@generated/styles/hero.module.css';

export default function VenueStyleCard({ venue }: { venue: HomeStyleCard }) {
  return (
    <li className={styles.card}>
      <Link href={venue.targetStyleSlug ? { pathname: "/listing", query: { style: venue.targetStyleSlug } } : "/listing"} className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
        <div className={`${styles.cardPhoto} relative`}>
          <Image src={venue.image.url} alt={venue.image.alt} unoptimized={venue.image.url.startsWith("https://")} fill sizes="(min-width: 900px) 170px, 128px" className="object-cover" />
        </div>
        <div className={`${styles.caption} flex justify-between`}>
          <div className="font-serif">
            <p className={styles.cardName}>{venue.title}</p>
            <p className={styles.cardEnglish} lang="en">{venue.englishTitle}</p>
          </div>
          <span className={styles.cardNumber} aria-hidden="true">{String(venue.position).padStart(2, '0')}</span>
        </div>
      </Link>
    </li>
  );
}
