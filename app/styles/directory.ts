import type { HomeStyleCard, ListingStyles } from '../../graphql/generated';

export type DirectoryCard = {
  key: string;
  slug: string | null;
  name: string;
  english?: string;
  image: string;
  summary?: string;
};

const names = new Map([['castle', 'Castle'], ['forest', 'Forest'], ['coast', 'Coast']]);

export async function loadDirectory(
  catalog: Promise<{ listingStyles: ListingStyles }>,
  home: Promise<{ homeStyleCards: HomeStyleCard[] }>,
): Promise<DirectoryCard[] | null> {
  const [listing, source] = await Promise.allSettled([catalog, home]);
  if (listing.status === 'rejected') return null;
  const { styles, defaultStyleSlug } = listing.value.listingStyles;
  if (!styles.length) return [];

  const cards = source.status === 'fulfilled' ? source.value.homeStyleCards : [];
  const published = new Map(styles.map(style => [style.slug, style]));
  const result: DirectoryCard[] = [];
  for (const style of published.values()) {
    const homeCard = cards.find(card => card.targetStyleSlug === style.slug);
    const item = {
      key: style.slug, slug: style.slug, name: style.name, summary: style.summary,
      english: homeCard?.englishTitle || names.get(style.slug),
      image: homeCard?.image.url || style.heroImage.url,
    };
    if (style.slug === defaultStyleSlug) result.unshift(item);
    else result.push(item);
  }
  for (const card of cards.filter(c => !c.targetStyleSlug).sort((a, b) => a.position - b.position)) {
    result.push({
      key: 'home:' + card.id, slug: null, name: card.title,
      english: card.englishTitle, image: card.image.url,
    });
  }
  return result;
}
