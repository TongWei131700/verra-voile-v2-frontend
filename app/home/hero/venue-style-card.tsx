import { publicAsset } from '../../public-asset';
import Image from 'next/image';
import Link from 'next/link';
import type { VenueStyle } from './venue-styles';
import styles from './hero.module.css';

export default function VenueStyleCard({ venue }: { venue: VenueStyle }) {
  return (
    <li className={styles.card}>
      <Link className="block focus-visible:outline-2 focus-visible:-outline-offset-2" href={venue.href}>
        <div className={`${styles.cardPhoto} relative`}>
          <Image src={publicAsset(`/home/styles/${venue.image}.jpg`)} alt="" fill sizes="(min-width: 900px) 170px, 128px" className="object-cover" />
        </div>
        <div className={`${styles.caption} flex justify-between`}>
          <div className="font-serif">
            <p className={styles.cardName}>{venue.name}</p>
            <p className={styles.cardEnglish} lang="en">{venue.english}</p>
          </div>
          <span className={styles.cardNumber} aria-hidden="true">{venue.number}</span>
        </div>
      </Link>
    </li>
  );
}
