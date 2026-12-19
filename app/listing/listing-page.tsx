import SectionListing from './section-listing';
import { categoryDirectory } from '../../server/design/catalog';
import { sectionCatalogs, type Category } from '../../server/design/categories';
import { moduleCover } from '../../utils/design-sections';

export default async function ListingPage({ category }: { category: Category }) {
  const section = sectionCatalogs[category];
  const cover = moduleCover(category) ?? '';
  let listing: Awaited<ReturnType<typeof categoryDirectory>> | null = null;
  try {
    listing = await categoryDirectory(category);
  } catch {
    listing = null;
  }
  return <SectionListing category={category} listing={listing} cover={cover} anchor={section.anchor} heading={section.heading} />;
}
