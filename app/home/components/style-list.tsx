import DesignPending from '../../design/design-pending';
import Link from 'next/link';
import StyleCard from './style-card';
import type { HomeStyleCard } from '../../../graphql/generated';
import styles from '@generated/styles/hero.module.css';

export default function StyleList({ cards, previewLabel, contain, category }: {
  cards: HomeStyleCard[];
  previewLabel?: string;
  contain?: boolean;
  category?: string;
}) {
  if (!cards.length) return null;
  const more = (
    <>
      <span aria-hidden="true">→</span>
      查看更多
      <span lang="en">All Styles</span>
    </>
  );
  return (
    <ul aria-label={previewLabel ?? '婚礼场地风格'} className={`${styles.track} flex`}>
      {cards.map(card => (
        <StyleCard key={card.id} card={card} category={category} contain={contain} />
      ))}
      <li className={styles.card}>
        <Link prefetch={false} href={category ? '/design?category=' + category : '/styles'} className={styles.allStyles}>{more}{category && <DesignPending />}</Link>
      </li>
    </ul>
  );
}
