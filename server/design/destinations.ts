import type { Row } from './original';

// 原站 destinations 目录的字段映射、搜索与分页规则；数据加载与缓存由 catalog.ts 负责。
const origin = 'https://europewedding.cn';

export type Destination = {
  slug: string;
  name: string;
  nameEn: string;
  country: string;
  countryEn: string;
  region: string;
  city: string;
  cityEn: string;
  tagline: string;
  cover: string;
  venueTypes: string[];
  capacity: string;
  price: number | null;
  priceUnit: string;
  source: string;
};

export type DestinationFacet = { value: string; count: number };
export type DestinationFacets = { countries: DestinationFacet[]; venueTypes: DestinationFacet[] };
export type DestinationQuery = { page: number; pageSize: number; q: string; countries: string[]; venueTypes: string[] };
export type DestinationPage = {
  items: Destination[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  facets: DestinationFacets;
};

const asRow = (value: unknown): Row => value && typeof value === 'object' ? value as Row : {};
const asList = (value: unknown): unknown[] => {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value : [];
};
const str = (...values: unknown[]) => {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value;
  return '';
};
const photo = (path: unknown) => {
  const url = new URL(str(path), origin);
  return url.origin === origin && url.pathname.startsWith('/uploads/') ? url.href : '';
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

export function parseDestinationQuery(params: URLSearchParams): DestinationQuery | null {
  const page = params.has('page') ? integer(params.get('page')) : 1;
  const pageSize = params.has('pageSize') ? integer(params.get('pageSize')) : 20;
  const q = (params.get('q') ?? '').trim();
  const countries = filterValues(params, 'country');
  const venueTypes = filterValues(params, 'venueType');
  if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) return null;
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 40) return null;
  if (q.length > 100) return null;
  if (!countries || !venueTypes) return null;
  return { page, pageSize, q, countries, venueTypes };
}

function toDestination(value: Row): Destination | null {
  const slug = str(value.slug);
  const name = str(value.name_cn, value.name);
  const cover = str(value.managedCover) || photo(value.cover_image);
  if (!slug || !name || !cover) return null;
  const nameEn = str(value.name);
  const country = str(value.country_cn, value.country);
  const countryEn = str(value.country);
  const city = str(value.city_cn, value.city);
  const cityEn = str(value.city);
  const price = Number(value.price);
  return {
    slug,
    name,
    nameEn: nameEn === name ? '' : nameEn,
    country,
    countryEn: countryEn === country ? '' : countryEn,
    region: str(value.region),
    city,
    cityEn: cityEn === city ? '' : cityEn,
    tagline: str(value.tagline_cn, value.tagline),
    cover,
    venueTypes: asList(value.venue_types).map(item => str(item, asRow(item).name_cn, asRow(item).name)).filter(Boolean),
    capacity: str(value.capacity),
    price: Number.isFinite(price) && price > 0 ? price : null,
    priceUnit: str(value.price_unit),
    source: origin + '/destinations/' + slug,
  };
}

function facets(counts: Map<string, number>): DestinationFacet[] {
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((left, right) => right.count - left.count);
}

export function destinationDirectory(rows: unknown[], query: DestinationQuery): DestinationPage {
  const keyword = normalize(query.q);
  const keywordMatched: Destination[] = [];
  for (const value of rows) {
    const item = toDestination(asRow(value));
    if (!item) continue;
    if (keyword) {
      const haystack = normalize([
        item.name, item.nameEn, item.country, item.countryEn, item.region,
        item.city, item.cityEn, item.tagline, ...item.venueTypes,
      ].join(' '));
      if (!haystack.includes(keyword)) continue;
    }
    keywordMatched.push(item);
  }

  const countryCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();
  for (const item of keywordMatched) {
    if (item.country) countryCounts.set(item.country, (countryCounts.get(item.country) ?? 0) + 1);
    for (const type of new Set(item.venueTypes)) {
      typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1);
    }
  }

  const countryFilter = new Set((query.countries ?? []).map(normalize));
  const venueTypeFilter = new Set((query.venueTypes ?? []).map(normalize));
  const matched = keywordMatched.filter(item => {
    if (countryFilter.size) {
      const names = [item.country, item.countryEn].filter(Boolean).map(normalize);
      if (!names.some(name => countryFilter.has(name))) return false;
    }
    if (venueTypeFilter.size && !item.venueTypes.some(type => venueTypeFilter.has(normalize(type)))) return false;
    return true;
  });

  const start = (query.page - 1) * query.pageSize;
  const items = matched.slice(start, start + query.pageSize);
  return {
    items,
    page: query.page,
    pageSize: query.pageSize,
    total: matched.length,
    hasMore: start + items.length < matched.length,
    facets: { countries: facets(countryCounts), venueTypes: facets(typeCounts) },
  };
}
