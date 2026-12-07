import Link from 'next/link';
import styles from './wedding-cards.module.css';
import { weddingStylesHref, type weddingStyles } from './wedding-styles';

type WeddingStyleCardProps = Pick<(typeof weddingStyles)[number], 'name' | 'theme' | 'description'>;

export default function WeddingStyleCard({ name, theme, description }: WeddingStyleCardProps) {
  return (
    <article className={`wedding-card aspect-2/1 min-h-[190px] tablet:aspect-4/5 tablet:min-h-[260px] ${styles.interactive} ${styles[theme]}`}>
      <div className="wedding-caption">
        <h2 className="wedding-card-title">
          <Link className="after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:border-2 focus-visible:after:border-ivory" href={weddingStylesHref(theme)}>
            {name}
          </Link>
        </h2>
        <div className={styles.reveal}>
          <div className="min-h-0 overflow-hidden">
            <p className="wedding-description">{description}</p>
          </div>
        </div>
      </div>
    </article>
  );
}
