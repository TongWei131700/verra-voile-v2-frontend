import Link from 'next/link';
import type { HomeStyleCard, ListingStyles } from '../../graphql/generated';
import { HOME_PAGE, LISTING_STYLES } from '../../graphql/operations';
import { readOperation } from '../../server/execute';
import { loadDirectory } from './directory';
import StyleCard from './components/style-card';
import css from '@generated/styles/directory.module.css';

export default async function StylesPage() {
  const cards = await loadDirectory(
    readOperation<{ listingStyles: ListingStyles }>(LISTING_STYLES),
    readOperation<{ homeStyleCards: HomeStyleCard[] }>(HOME_PAGE),
  );
  return (
    <main className={css.page}>
      <div className={css.container}>
        <header className={css.header}>
          <Link href="/#home" aria-label="返回首页"><span aria-hidden="true">‹</span>欧婚纪</Link>
          <span lang="en">THE WEDDING ATLAS</span>
        </header>
        <div className={css.heading}>
          <h1>婚礼场地风格</h1>
          <span lang="en">Wedding Styles</span>
        </div>
        {cards === null ? (
          <form method="get">
            <p role="status">风格暂时无法加载</p>
            <button className="min-h-11 underline">重试</button>
          </form>
        ) : cards.length ? (
          <ul className={css.grid}>
            {cards.map((card, index) => <StyleCard key={card.key} card={card} featured={index === 0} />)}
          </ul>
        ) : <p role="status">暂无可选风格</p>}
      </div>
    </main>
  );
}
