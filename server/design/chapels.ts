const origin = 'https://europewedding.cn';
const pageSize = 6;
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase();

// The original catalog has no chapel collection. Keep the design selection order only.
const collection: string[] = [
  "schloss-spiez",
  "orchardleigh-estate",
  "alsos-nimfon",
  "kasteel-de-haar",
  "buergenstock-resort",
  "villa-di-maiano",
  "zoetry-mallorca",
  "dragsholm-slot",
  "la-masia-alt-penedes",
  "schloss-fall-keila-joa",
  "castell-de-peralada",
  "quinta-do-boiro",
  "rosersbergs-slott",
  "masia-cabellut",
  "chateau-de-veves",
  "villa-medicea-di-lilliano",
  "casa-benigalip",
  "la-cartuja-de-cazalla"
];

type Row = Record<string, unknown>;
function text(...values: unknown[]): string {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value;
  return '';
}
function list(value: unknown): unknown[] {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value : [];
}
function row(value: unknown): Row {
  return value && typeof value === 'object' ? value as Row : {};
}
function photo(path: unknown) {
  const url = new URL(text(path), origin);
  return url.origin === origin && url.pathname.startsWith('/uploads/') ? url.href : '';
}
async function request(path: string) {
  for (const timeout of [4000, 8000]) {
    try {
      return await fetchVenue(path, timeout);
    } catch (error) {
      if (timeout === 8000) throw error;
    }
  }
}
async function fetchVenue(path: string, timeout: number) {
  const response = await fetch(origin + '/api/products/crawled-venues' + path, {
    cache: 'no-store', signal: AbortSignal.timeout(timeout),
  });
  if (response.status === 404 && path) return null;
  if (!response.ok) throw new Error('Venue service unavailable');
  const payload = await response.json();
  if (!payload.success || !payload.data) throw new Error('Invalid venue response');
  return payload.data as unknown;
}
function card(v: Row) {
  const id = text(v.slug);
  const name = text(v.name_cn, v.name);
  const types = list(v.venue_types).map(t => text(t, row(t).name_cn, row(t).name)).filter(Boolean);
  const feature = types.includes('城堡') && types.includes('教堂') ? '城堡教堂'
    : types.find(t => /教堂|礼拜堂/.test(t)) || types[0] || '';
  return { id, name, local: text(v.name), country: text(v.country_cn, v.country),
    feature, image: photo(v.cover_image), hint: text(v.tagline_cn, v.tagline, name),
    description: text(v.description_preview), source: origin + '/destinations/' + id };
}
async function readCards() {
  const records = await request('');
  if (!Array.isArray(records)) throw new Error('Invalid venue directory');
  const byId = new Map(records.map(v => [row(v).slug, row(v)]));
  return collection.flatMap(id => {
    const venue = byId.get(id);
    return venue ? [card(venue)] : [];
  }).filter(v => v.name && v.image);
}

export async function chapelDetail(slug: string) {
  if (!collection.includes(slug)) return null;
  const result = await request('/' + slug);
  if (!result) return null;
  const v = row(result);
  if (v.slug !== slug) throw new Error('Venue identifier mismatch');
  const place = card(v);
  const city = text(v.city_cn, v.city);
  const photos = [...new Set([place.image, ...list(v.gallery_images).map(photo)].filter(Boolean))];
  const groups = list(v.amenities).map(row).map(group => ({
    title: text(group.titleCn, group.title_cn, group.title),
    subtitle: text(group.titleCn, group.title_cn) ? text(group.title) : '',
    items: list(group.items).map(i => text(i, row(i).labelCn, row(i).label_cn, row(i).label)).filter(Boolean),
  })).filter(group => group.title && group.items.length);
  const location = [place.local || place.name, city, place.country].filter(Boolean).join(', ');
  const capacity = text(v.capacity).match(/^(?:Up to )?(?:[\d,]+[-–])?([\d,]+)(?: guests|人)?$/i);
  const price = Number(v.price);
  return { ...place, description: text(v.description_cn, v.description), photos, groups, city,
    address: text(v.address), map: 'https://www.google.com/maps/search/' + encodeURIComponent(location),
    capacity: capacity ? Number(capacity[1].replaceAll(',', '')) : null,
    price: price > 0 ? price : null, currency: text(v.price_unit) === '€' ? 'EUR' : text(v.price_unit) };
}

export async function chapelOptions() {
  const venues = await readCards();
  return {
    venues,
    preview: venues.slice(0,4),
    countries: [...new Set(venues.map(place => place.country))],
    features: [...new Set(venues.map(place => place.feature).filter(Boolean))],
  };
}

export async function chapelPage(params: URLSearchParams) {
  const venues = await readCards();
  const page = Math.max(1, Math.floor(Number(params.get('page')) || 1));
  const q = normalize(params.get('q') ?? '');
  const countries = params.getAll('country');
  const features = params.getAll('feature');
  const selected = new Set(params.getAll('id'));
  const sort = params.get('sort');
  const filtered = venues.filter(p => (!countries.length || countries.includes(p.country)) &&
    (!features.length || features.includes(p.feature)) &&
    (!params.has('only') || selected.has(p.id)) &&
    (!q || [p.id, p.local, p.name, p.country, p.feature, p.description].some(v => normalize(v).includes(q))));
  if (sort === 'chosen') filtered.sort((a,b) => Number(selected.has(b.id)) - Number(selected.has(a.id)));
  if (sort === 'country' || sort === 'name') filtered.sort((a,b) => a[sort].localeCompare(b[sort], 'zh-CN'));
  const start = (page - 1) * pageSize;
  return { items: filtered.slice(start, start + pageSize), total: filtered.length };
}
