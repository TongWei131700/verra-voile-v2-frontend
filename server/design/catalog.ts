import { trialVenue } from './scene-config';
import { catalogEdits } from './edits';
import { createCache } from '../public-cache';
import { chapelOptions, filterPage } from './chapels';
import { destinationDirectory, parseDestinationQuery } from './destinations';
import { listingDirectory, parseListingQuery } from './listings';
import { original, list, row, text, type Row } from './original';
import { categoryListing, managedRows, managedSection, labels, type CatalogEdits, type CatalogCard, type Category } from './categories';

const modules: Record<Category, readonly [string, string, string, string]> = {
  venue: ['婚礼场地', 'crawled-venues', '场地特色', '选择心仪的场地，规划婚礼仪式'],
  'wedding-team': ['婚礼团队', 'crawled-wedding-teams', '团队服务', '挑选策划团队，一起筹备婚礼'],
  flowers: ['婚礼花艺', 'crawled-florists', '花艺特色', '挑选花束和花艺师，搭配婚礼色彩'],
  dresses: ['婚礼礼服', 'crawled-dresses', '礼服细节', '挑选喜欢的廓形、面料与细节'],
  photography: ['婚礼摄影', 'crawled-photographers', '摄影风格', '浏览摄影作品，选择记录婚礼的摄影师'],
  wine: ['婚礼酒水', 'wine', '酒款特色', '按产区和酒款挑选婚宴用酒'],
  'travel-photo': ['目的地旅拍', 'crawled-travel-attractions', '拍摄亮点', '挑选取景地，安排旅拍路线'],
};
export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && Object.hasOwn(modules, value);
}

function picture(value: unknown) {
  const path = text(value, row(value).image, row(value).url);
  if (!path) return '';
  try {
    const url = new URL(path, 'https://europewedding.cn');
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
function asCard(category: Category, v: Row): CatalogCard {
  const name = text(v.name_cn, v.name);
  const local = text(v.name_en, v.nameEn, v.name);
  const tags = row(v.tags);
  const country = text(v.country_cn, v.country, tags.region);
  const features = [...labels(v.venue_types), ...labels(v.specialties), ...labels(v.photo_styles),
    ...labels(v.tags), ...labels(v.highlights)];
  const feature = text(tags.type, v.category_cn, v.category, features[0], v.source_name);
  const description = text(v.description_preview, v.desc_cn, v.description, row(v.overview).description, v.tagline);
  const hint = text(v.tagline_cn, v.tagline, name);
  const id = text(v.slug, v.productId);
  const keywords = category === 'wine' || category === 'flowers' ? feature :
    [name, local, hint, description, feature, ...features].join(' ');
  return { id, name, local: local === name ? '' : local, image: picture(v.cover_image || v.image),
    country, feature, description, hint, source: modules[category][1], keywords };
}
const readProducts = createCache(Object.keys(modules).length);

function productRows(category: Category) {
  const load = () => fetchProducts(category);
  if (process.env.PUBLIC_CACHE_DISABLED === '1') return load();
  return readProducts(category, 'products', 60_000, load);
}

async function fetchProducts(category: Category): Promise<Row[]> {
  const path = modules[category][1];
  if (category === 'flowers') {
    const [shops, florist] = await Promise.all([original(path + '?type=service'), original(path + '/florajet')]);
    if (!Array.isArray(shops) || !florist) throw new Error('Flower catalog unavailable');
    const flowers = list(row(florist).fresh_flower_products).map(row)
      .map(v => ({ ...v, slug: 'bouquet-' + v.slug }));
    return [...flowers, ...shops.map(row)];
  }
  const data = await original(path);
  const records = category === 'wine' ? row(data).products : data;
  if (!Array.isArray(records)) throw new Error('Catalog unavailable');
  return records.map(row);
}

export async function entries(category: Category, data: CatalogEdits) {
  const rows = managedRows(await productRows(category), data);
  return rows.map(v => ({ row: v, card: asCard(category, v) }))
    .filter(entry => entry.card.id && entry.card.name && entry.card.image);
}

async function directory(category: Category, style: string) {
  const { data } = await catalogEdits(category);
  const rule = managedSection(category, data).groups.flatMap(group => group.items).find(item => item.slug === style);
  if (style && !rule) throw new Error('Unknown style');
  const records = await entries(category, data);
  const cards = records.map(entry => entry.card);
  const trial = category === 'venue' ? trialVenue() : undefined;
  if (trial) cards.unshift(trial);
  const items = rule ? records.filter(entry => rule.match(entry.row, entry.card)).map(entry => entry.card) : cards;
  return { cards, items, title: rule?.name || modules[category][0] };
}

export async function designOptions(category: Category, style = '') {
  if (category === 'venue' && style === 'chapel') {
    const { data } = await catalogEdits(category);
    if (data.styles.chapel === null) throw new Error('Unknown style');
    return {
    ...await chapelOptions(), suggestions:[], title:data.styles.chapel?.name ?? '教堂风格场地', prompt:'选择心仪的教堂，规划您的婚礼仪式',
    category, style, storageKey:'verra.design.chapels.v1', endpoint:'/api/design/chapels' as const,
    };
  }
  const { cards, items, title } = await directory(category,style);
  const preview = items.slice(0,4);
  const suggestions = category === 'venue' ? [] : [...items.slice(4), ...cards.filter(item => !items.includes(item))].slice(0,18);
  return {
    suggestions,
    venues: cards.map(({id,name,local,image,country,feature,hint}) => ({id,name,local,image,country,feature,hint,description:''})),
    preview, category, style, title, prompt: modules[category][3],
    countries: [...new Set(items.map(item => item.country).filter(Boolean))],
    features: [...new Set(items.map(item => item.feature).filter(Boolean))],
    storageKey:'verra.design.catalog.' + category, endpoint:('/api/design/catalog/' + category) as `/${string}`,
  };
}
export async function catalogPage(category: Category, params: URLSearchParams) {
  const { items } = await directory(category,params.get('style') || '');
  return filterPage(items,params);
}
export async function categoryDirectory(category: Category) {
  const { data } = await catalogEdits(category);
  const listing = categoryListing(category, await entries(category, data), managedSection(category, data));
  return { category, ...listing };
}

const readDestinations = createCache(1);

async function destinationRows() {
  const load = async () => {
    const records = await original('crawled-venues');
    if (!Array.isArray(records)) throw new Error('Destination directory unavailable');
    return records.map(row);
  };
  if (process.env.PUBLIC_CACHE_DISABLED === '1') return load();
  return readDestinations('destinations', 'products', 60_000, load);
}

export async function destinationPage(params: URLSearchParams) {
  const query = parseDestinationQuery(params);
  if (!query) return null;
  const { data } = await catalogEdits('venue');
  const styles = managedSection('venue', data).groups.find(group => group.key === 'type')!.items;
  const rows = managedRows(await destinationRows(), data).map(value => {
    const edit = data.products[String(value.slug)];
    return edit ? { ...value, managedCover: edit.image, venue_types: styles.filter(item => edit.styles.includes(item.slug)).map(item => item.name) } : value;
  });
  return destinationDirectory(rows, query);
}

export async function catalogListing(category: Category, params: URLSearchParams) {
  const { data } = await catalogEdits(category);
  const { groups } = managedSection(category, data);
  const query = parseListingQuery(groups, params);
  if (!query) return null;
  return listingDirectory(groups, await entries(category, data), query);
}

export async function catalogDetail(category: Category, slug: string) {
  const trial = category === 'venue' ? trialVenue() : undefined;
  if (trial?.id === slug) return { ...trial, photos:[trial.image], heading:'场地特色', groups:[], city:'', address:'', map:null };
  if (!/^[\p{L}\d_-]{1,160}$/u.test(slug)) return null;
  const { data } = await catalogEdits(category);
  const edit = Object.hasOwn(data.products, slug) ? data.products[slug] : undefined;
  if (edit === null) return null;
  let v: Row | undefined;
  if (edit?.created) v = { slug };
  else if (category === 'wine' || (category === 'flowers' && slug.startsWith('bouquet-'))) {
    v = (await productRows(category)).find(item => (item.slug || item.productId) === slug);
  } else {
    v = row(await original(modules[category][1] + '/' + encodeURIComponent(slug)));
    if (v.slug !== slug) return null;
  }
  if (!v) return null;
  if (edit) v = managedRows([v], { products: { [slug]: edit }, styles: {} })[0];
  const card = asCard(category,v);
  const overview = row(v.overview);
  const photos = [...new Set([card.image, ...[v.gallery_images,v.images,v.portfolio_images,v.about_images,overview.aboutItems]
    .flatMap(list).map(picture)].filter(Boolean))];
  const groups: {title:string; subtitle:string; items:string[]}[] = [];
  function add(title:string, items:string[], subtitle = '') {
    const clean = [...new Set(items.filter(item => item && !/[€$£¥]|报价|起步价/.test(item)))];
    if (clean.length) groups.push({title,subtitle,items:clean});
  }
  add('特色', [...labels(v.specialties),...labels(v.highlights),...labels(v.photo_styles),...labels(v.tags)]);
  for (const group of [v.amenities,v.services,v.style].flatMap(list).map(row)) {
    add(text(group.titleCn,group.title_cn,group.title,'服务'),labels(group.items),text(group.titleCn,group.title_cn) ? text(group.title) : '');
  }
  add('花材搭配',[text(v.composition_cn)]);
  add('养护建议',[text(v.conseils_cn)]);
  add('拍摄建议',[text(v.photo_tips),...labels(v.photo_tips)]);
  for (const part of list(overview.aboutItems).map(row)) add(text(part.title,'酒款介绍'),[text(part.text)]);
  const city = text(v.city_cn,v.city,v.location);
  const address = text(v.address);
  const location = [card.local || card.name,city,card.country].filter(Boolean).join(', ');
  return { ...card, photos, groups, heading:modules[category][2], city, address,
    map: city || address ? 'https://www.google.com/maps/search/' + encodeURIComponent(location) : null,
    description:text(v.description_cn,v.desc_full_cn,overview.description,v.description,v.desc_cn,v.desc_full,v.tagline) };
}
