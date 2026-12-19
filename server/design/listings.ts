import type { CatalogEntry, CategoryGroup } from './categories';

// 原站板块目录的字段映射、搜索、多组筛选与分页规则；数据加载与缓存由 catalog.ts 负责。
export type ListingItem = {
  slug: string;
  name: string;
  nameEn: string;
  country: string;
  feature: string;
  tagline: string;
  cover: string;
};
export type ListingCard = Pick<ListingItem, 'slug' | 'name' | 'nameEn' | 'country' | 'tagline' | 'cover'>;
export type ListingFacetOption = { value: string; label: string; count: number };
export type ListingFacetGroup = { key: string; title: string; english: string; options: ListingFacetOption[] };
export type ListingQuery = { page: number; pageSize: number; q: string; filters: Record<string, string[]> };
export type ListingPage = {
  items: ListingItem[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  facets: ListingFacetGroup[];
};

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase()
  .replaceAll('ø', 'o').replaceAll('æ', 'ae').replaceAll('ß', 'ss').replaceAll('ł', 'l');

function integer(value: string | null) {
  return value !== null && /^\d+$/.test(value) ? Number(value) : NaN;
}

function filterValues(params: URLSearchParams, name: string): string[] | null {
  const values = [...new Set(params.getAll(name).map(value => value.trim()).filter(Boolean))];
  if (values.length > 30 || values.some(value => value.length > 60)) return null;
  return values;
}

export function parseListingQuery(groups: CategoryGroup[], params: URLSearchParams): ListingQuery | null {
  const page = params.has('page') ? integer(params.get('page')) : 1;
  const pageSize = params.has('pageSize') ? integer(params.get('pageSize')) : 20;
  const q = (params.get('q') ?? '').trim();
  if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) return null;
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 40) return null;
  if (q.length > 100) return null;
  const filters: Record<string, string[]> = {};
  for (const group of groups) {
    if (!group.items.length) continue;
    const values = filterValues(params, group.key);
    if (!values) return null;
    if (values.length) filters[group.key] = values;
  }
  return { page, pageSize, q, filters };
}

function toItem(entry: CatalogEntry): ListingItem | null {
  const { card } = entry;
  if (!card.id || !card.name || !card.image) return null;
  return {
    slug: card.id,
    name: card.name,
    nameEn: card.local,
    country: card.country,
    feature: card.feature,
    tagline: card.hint === card.name ? '' : card.hint,
    cover: card.image,
  };
}

export function listingDirectory(groups: CategoryGroup[], entries: CatalogEntry[], query: ListingQuery): ListingPage {
  const keyword = normalize(query.q);
  const staticGroups = groups.filter(group => group.items.length > 0);
  const keywordMatched: { item: ListingItem; styles: Map<string, Set<string>> }[] = [];
  for (const entry of entries) {
    const item = toItem(entry);
    if (!item) continue;
    if (keyword) {
      const haystack = normalize([
        item.name, item.nameEn, item.country, item.feature, item.tagline, entry.card.keywords,
      ].join(' '));
      if (!haystack.includes(keyword)) continue;
    }
    const styles = new Map<string, Set<string>>();
    for (const group of staticGroups) {
      const matched = new Set<string>();
      for (const style of group.items) {
        if (style.match(entry.row, entry.card)) matched.add(style.slug);
      }
      styles.set(group.key, matched);
    }
    keywordMatched.push({ item, styles });
  }

  const facets: ListingFacetGroup[] = staticGroups.map(group => {
    const counts = new Map<string, number>();
    for (const { styles } of keywordMatched) {
      for (const slug of styles.get(group.key) ?? []) counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
    const options = group.items
      .map((style, index) => ({ style, index, count: counts.get(style.slug) ?? 0 }))
      .filter(option => option.count > 0)
      .sort((left, right) => right.count - left.count || left.index - right.index)
      .map(({ style, count }) => ({ value: style.slug, label: style.name, count }));
    return { key: group.key, title: group.title, english: group.english, options };
  });

  const activeFilters = staticGroups
    .map(group => [group.key, query.filters[group.key] ?? []] as const)
    .filter(([, values]) => values.length > 0);
  const matched = keywordMatched.filter(({ styles }) => activeFilters.every(([key, values]) => {
    const matchedStyles = styles.get(key);
    return !!matchedStyles && values.some(value => matchedStyles.has(value));
  }));

  const start = (query.page - 1) * query.pageSize;
  const items = matched.slice(start, start + query.pageSize).map(({ item }) => item);
  return {
    items,
    page: query.page,
    pageSize: query.pageSize,
    total: matched.length,
    hasMore: start + items.length < matched.length,
    facets,
  };
}
