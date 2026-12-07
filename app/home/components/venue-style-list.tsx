import VenueStyleCard from './venue-style-card';
import { venueStyles } from '../mock/venue-styles';
import styles from '@generated/styles/hero.module.css';

export default function VenueStyleList() {
  return (
    <ul aria-label="婚礼场地风格" className={`${styles.track} flex`}>
      {venueStyles.map(venue => <VenueStyleCard key={venue.image} venue={venue} />)}
    </ul>
  );
}
