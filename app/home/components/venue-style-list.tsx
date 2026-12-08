import VenueStyleCard from './venue-style-card';
import type { HomeStyleCard } from '../../../graphql/generated';
import styles from '@generated/styles/hero.module.css';

export default function VenueStyleList({ cards }: { cards: HomeStyleCard[] }) {
  return (
    <ul aria-label="婚礼场地风格" className={`${styles.track} flex`}>
      {cards.map(venue => <VenueStyleCard key={venue.id} venue={venue} />)}
    </ul>
  );
}
