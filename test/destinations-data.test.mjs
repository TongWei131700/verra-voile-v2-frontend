import assert from 'node:assert/strict';
import test from 'node:test';
import { destinationDirectory, parseDestinationQuery } from '../server/design/destinations.ts';

const row = (index, overrides = {}) => ({
  slug: 'venue-' + index,
  name: 'Venue ' + index,
  name_cn: '场地 ' + index,
  country: 'France',
  country_cn: '法国',
  region: 'Provence',
  city: 'Cannes',
  city_cn: '戛纳',
  tagline: 'A castle by the lake',
  tagline_cn: '湖畔城堡',
  description_preview: '描述',
  cover_image: `/uploads/crawled/venue-${index}/cover.jpg`,
  venue_types: [{ name: 'Castle', name_cn: '城堡' }, { name: 'Garden', name_cn: '花园' }],
  capacity: 'Up to 150',
  price: 8000 + index,
  price_unit: '€',
  ...overrides,
});

test('目的地查询参数校验分页、搜索与筛选范围', () => {
  assert.deepEqual(parseDestinationQuery(new URLSearchParams('')), { page: 1, pageSize: 20, q: '', countries: [], venueTypes: [] });
  assert.deepEqual(parseDestinationQuery(new URLSearchParams('page=2&pageSize=40&q=%20城堡%20')), { page: 2, pageSize: 40, q: '城堡', countries: [], venueTypes: [] });
  assert.deepEqual(parseDestinationQuery(new URLSearchParams('country=%20法国%20&country=意大利&country=法国&venueType=城堡&venueType=花园')), {
    page: 1, pageSize: 20, q: '', countries: ['法国', '意大利'], venueTypes: ['城堡', '花园'],
  });
  const tooManyCountries = Array.from({ length: 31 }, (_, index) => 'country=c' + index).join('&');
  const tooManyTypes = Array.from({ length: 31 }, (_, index) => 'venueType=t' + index).join('&');
  for (const query of [
    'page=0', 'page=-1', 'page=1.5', 'page=abc', 'pageSize=0', 'pageSize=41', 'q=' + 'x'.repeat(101),
    'country=' + 'x'.repeat(61), 'venueType=' + 'x'.repeat(61), tooManyCountries, tooManyTypes,
  ]) {
    assert.equal(parseDestinationQuery(new URLSearchParams(query)), null, query);
  }
});

test('目的地映射保留原站字段并过滤无效记录', () => {
  const rows = [
    row(1),
    row(2, { name_cn: '', country_cn: '', city_cn: '', tagline_cn: '', venue_types: 'not-json', cover_image: '' }),
    row(3, { slug: '' }),
    row(4, { name: '', name_cn: '' }),
  ];
  const result = destinationDirectory(rows, { page: 1, pageSize: 20, q: '', countries: [], venueTypes: [] });
  assert.equal(result.total, 1);
  assert.deepEqual(result.items[0], {
    slug: 'venue-1',
    name: '场地 1',
    nameEn: 'Venue 1',
    country: '法国',
    countryEn: 'France',
    region: 'Provence',
    city: '戛纳',
    cityEn: 'Cannes',
    tagline: '湖畔城堡',
    cover: 'https://europewedding.cn/uploads/crawled/venue-1/cover.jpg',
    venueTypes: ['城堡', '花园'],
    capacity: 'Up to 150',
    price: 8001,
    priceUnit: '€',
    source: 'https://europewedding.cn/destinations/venue-1',
  });
});

test('目的地分页稳定返回并支持中英文与重音无关搜索', () => {
  const rows = Array.from({ length: 5 }, (_, index) => row(index + 1, {
    name_cn: index === 2 ? '教堂庄园' : '场地 ' + (index + 1),
    name: index === 2 ? 'Château Église' : 'Venue ' + (index + 1),
    country_cn: index === 3 ? '西班牙' : '法国',
    country: index === 3 ? 'Spain' : 'France',
  }));
  const first = destinationDirectory(rows, { page: 1, pageSize: 2, q: '', countries: [], venueTypes: [] });
  assert.deepEqual(first.items.map(item => item.slug), ['venue-1', 'venue-2']);
  assert.equal(first.total, 5);
  assert.equal(first.page, 1);
  assert.equal(first.pageSize, 2);
  assert.equal(first.hasMore, true);
  const third = destinationDirectory(rows, { page: 3, pageSize: 2, q: '', countries: [], venueTypes: [] });
  assert.deepEqual(third.items.map(item => item.slug), ['venue-5']);
  assert.equal(third.hasMore, false);
  const beyond = destinationDirectory(rows, { page: 4, pageSize: 2, q: '', countries: [], venueTypes: [] });
  assert.deepEqual(beyond.items, []);
  assert.equal(beyond.hasMore, false);

  assert.deepEqual(destinationDirectory(rows, { page: 1, pageSize: 20, q: '教堂', countries: [], venueTypes: [] }).items.map(item => item.slug), ['venue-3']);
  assert.deepEqual(destinationDirectory(rows, { page: 1, pageSize: 20, q: 'chateau eglise', countries: [], venueTypes: [] }).items.map(item => item.slug), ['venue-3']);
  assert.deepEqual(destinationDirectory(rows, { page: 1, pageSize: 20, q: 'spain', countries: [], venueTypes: [] }).items.map(item => item.slug), ['venue-4']);
  assert.deepEqual(destinationDirectory(rows, { page: 1, pageSize: 20, q: '花园', countries: [], venueTypes: [] }).items.map(item => item.slug), ['venue-1', 'venue-2', 'venue-3', 'venue-4', 'venue-5']);
});

test('目的地按国家与场地类型组合筛选并返回筛选项计数', () => {
  const rows = [
    row(1, { country: 'France', country_cn: '法国', venue_types: [{ name: 'Castle', name_cn: '城堡' }, { name: 'Garden', name_cn: '花园' }] }),
    row(2, { country: 'France', country_cn: '法国', venue_types: [{ name: 'Castle', name_cn: '城堡' }] }),
    row(3, { country: 'Italy', country_cn: '意大利', venue_types: [{ name: 'Castle', name_cn: '城堡' }] }),
    row(4, { country: 'Spain', country_cn: '西班牙', tagline_cn: '教堂庄园', venue_types: [{ name: 'Estate', name_cn: '庄园' }] }),
    row(5, { country: 'France', country_cn: '法国', venue_types: [{ name: 'Garden', name_cn: '花园' }, { name: 'Villa', name_cn: '别墅' }] }),
  ];
  const query = overrides => ({ page: 1, pageSize: 20, q: '', countries: [], venueTypes: [], ...overrides });
  const france = destinationDirectory(rows, query({ countries: ['法国'] }));
  assert.deepEqual(france.items.map(item => item.slug), ['venue-1', 'venue-2', 'venue-5']);
  assert.equal(france.total, 3);
  assert.deepEqual(france.facets.countries, [
    { value: '法国', count: 3 }, { value: '意大利', count: 1 }, { value: '西班牙', count: 1 },
  ]);
  assert.equal(france.facets.venueTypes.find(option => option.value === '城堡').count, 3);
  assert.equal(france.facets.venueTypes.find(option => option.value === '花园').count, 2);

  const castled = destinationDirectory(rows, query({ venueTypes: ['城堡'] }));
  assert.deepEqual(castled.items.map(item => item.slug), ['venue-1', 'venue-2', 'venue-3']);
  assert.deepEqual(destinationDirectory(rows, query({ countries: ['法国'], venueTypes: ['城堡'] })).items.map(item => item.slug), ['venue-1', 'venue-2']);
  assert.deepEqual(destinationDirectory(rows, query({ countries: ['意大利', '西班牙'] })).items.map(item => item.slug), ['venue-3', 'venue-4']);
  assert.deepEqual(destinationDirectory(rows, query({ q: '教堂', countries: ['法国'] })).items, []);
  assert.deepEqual(destinationDirectory(rows, query({ q: '教堂', countries: ['西班牙'] })).items.map(item => item.slug), ['venue-4']);
  const filteredPage = destinationDirectory(rows, query({ page: 2, pageSize: 2, countries: ['法国'] }));
  assert.deepEqual(filteredPage.items.map(item => item.slug), ['venue-5']);
  assert.equal(filteredPage.hasMore, false);
});
