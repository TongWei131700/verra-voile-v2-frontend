import DesignPending from '../../design/design-pending';
import Image from 'next/image';
import Link from 'next/link';
import type { DirectoryCard } from '../directory';
import css from '@generated/styles/directory.module.css';

export default function StyleCard({ card, featured }: { card: DirectoryCard; featured: boolean }) {
  const style = card.english?.toLowerCase();
  const href = card.slug ? { pathname: '/listing', query: { style: card.slug } }
    : style === 'chapel' || style === 'meadow' ? { pathname: '/design', query: { category: 'venue', style } } : null;
  const body = <>
    <div className={css.photo}>
      <Image src={card.image} alt="" fill preload={featured} unoptimized={card.image.startsWith('https://')}
        sizes={featured ? '(min-width: 1440px) 1200px, 100vw' : '(min-width: 900px) 22vw, 50vw'} />
    </div>
    <div className={css.caption}>
      <div>
        <h2>{card.name}{card.english && <span lang="en">{card.english}</span>}</h2>
        {featured && <p>{card.summary}</p>}
      </div>
      {href ? <span aria-hidden="true" className={css.arrow}>→</span> : <span>筹备中</span>}
    </div>
  </>;
  return (
    <li className={featured ? css.featured : css.card}>
      {href ? <Link prefetch={false} href={href}>{body}{href.pathname === '/design' && <DesignPending />}</Link> : body}
    </li>
  );
}
