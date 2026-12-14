import Link from "next/link";
import VenueStyleCard from './venue-style-card';
import type { HomeStyleCard } from '../../../graphql/generated';
import styles from '@generated/styles/hero.module.css';

export default function VenueStyleList({ cards }: { cards: HomeStyleCard[] }) {
  if (!cards.length) return null;
  return (
    <ul aria-label="婚礼场地风格" className={`${styles.track} flex`}>
      {cards.map(venue => <VenueStyleCard key={venue.id} venue={venue} />)}
      <li className={styles.card}>
        <Link href="/styles" className={styles.allStyles}>
          <span aria-hidden="true">→</span>
          查看更多
          <span lang="en">All Styles</span>
        </Link>
      </li>
    </ul>
  );
}
