import Link from 'next/link';
import { notFound } from 'next/navigation';
import styles from '../wedding-cards.module.css';
import { weddingStyles, weddingStylesHref } from '../wedding-styles';
import VenueDetail from './venue-detail';

type WeddingStylesPageProps = {
  searchParams: Promise<{ theme?: string | string[]; venue?: string | string[] }>;
};

export default async function WeddingStylesPage({ searchParams }: WeddingStylesPageProps) {
  const { theme = weddingStyles[0].theme, venue } = await searchParams;
  const weddingStyle = weddingStyles.find((style) => style.theme === theme);
  if (!weddingStyle) {
    notFound();
  }

  if (venue !== undefined) {
    const venueDetails = weddingStyle.venues.find((item) => item.slug === venue);
    if (!venueDetails) {
      notFound();
    }
    return <VenueDetail weddingStyle={weddingStyle} venueDetails={venueDetails} />;
  }

  return (
    <main className="wedding-page">
      <Link className="mb-[18px] inline-block underline underline-offset-4" href="/#home">
        ← 返回首页
      </Link>
      <h1 className="wedding-heading">{weddingStyle.name}婚礼推荐地点</h1>
      <nav aria-label="婚礼风格" className="mb-8 flex flex-wrap gap-4">
        {weddingStyles.map((style) => (
          <Link
            key={style.theme}
            className="underline underline-offset-4 aria-[current=page]:font-semibold"
            href={weddingStylesHref(style.theme)}
            aria-current={style.theme === weddingStyle.theme ? 'page' : undefined}
          >
            {style.name}
          </Link>
        ))}
      </nav>
      <ul className="grid list-none gap-[clamp(12px,2vw,24px)] tablet:grid-cols-2">
        {weddingStyle.venues.map(({ slug, name, description }) => (
          <li key={slug}>
            <Link
              href={weddingStylesHref(weddingStyle.theme, slug)}
              className={`wedding-card aspect-2/1 min-h-[190px] focus-visible:outline-2 focus-visible:outline-offset-4 tablet:min-h-[210px] motion-safe:transition-transform motion-safe:hover:-translate-y-1 ${styles[weddingStyle.theme]}`}
            >
              <div className="wedding-caption">
                <h2 className="wedding-card-title">{name}</h2>
                <p className="wedding-description">{description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
