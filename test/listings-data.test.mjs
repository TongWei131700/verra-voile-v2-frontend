import assert from 'node:assert/strict';
import test from 'node:test';
import { sectionCatalogs } from '../server/design/categories.ts';
import { listingDirectory, parseListingQuery } from '../server/design/listings.ts';

const card = (overrides = {}) => ({
  id: 'item-1', name: '样例', local: '', image: 'https://europewedding.cn/uploads/sample.jpg',
  country: '', feature: '', description: '', hint: '', source: '', keywords: '', ...overrides,
});

test('目录列表参数校验与分组筛选参数解析', () => {
  const groups = sectionCatalogs.wine.groups;
  assert.deepEqual(parseListingQuery(groups, new URLSearchParams()), {
    page: 1, pageSize: 20, q: '', filters: {},
  });
  assert.deepEqual(parseListingQuery(groups, new URLSearchParams('page=2&pageSize=40&q=%20香槟%20')), {
    page: 2, pageSize: 40, q: '香槟', filters: {},
  });
  assert.deepEqual(parseListingQuery(groups, new URLSearchParams(
    'type=red-wine&type=champagne&type=red-wine&type=%20&region=%20france%20&vintage=2023&unknown=x&catalog=ignored',
  )), {
    page: 1, pageSize: 20, q: '',
    filters: { type: ['red-wine', 'champagne'], region: ['france'], vintage: ['2023'] },
  });

  for (const query of [
    'page=0', 'page=-1', 'page=1.5', 'page=abc', 'page=100001',
    'pageSize=0', 'pageSize=41', 'pageSize=abc',
    'q=' + 'a'.repeat(101),
    'type=' + 'a'.repeat(61),
    Array.from({ length: 31 }, (_, index) => 'type=v' + index).join('&'),
  ]) {
    assert.equal(parseListingQuery(groups, new URLSearchParams(query)), null, query);
  }
  assert.deepEqual(
    parseListingQuery(sectionCatalogs.flowers.groups, new URLSearchParams('country=' + 'a'.repeat(61))),
    { page: 1, pageSize: 20, q: '', filters: {} },
  );
});

test('酒水目录映射、分页、搜索、筛选与 facets 计数排序', () => {
  const groups = sectionCatalogs.wine.groups;
  const entries = [
    {
      row: { tags: { type: '红葡萄酒', region: '法国', vintage: '2023' } },
      card: card({
        id: 'w1', name: '波尔多红', local: 'Bordeaux Red', image: 'https://europewedding.cn/uploads/w1.jpg',
        country: '法国', feature: '红葡萄酒', hint: '波尔多经典', keywords: '红葡萄酒', source: 'wine',
      }),
    },
    {
      row: { tags: { type: '白葡萄酒', region: '意大利', vintage: '2022' } },
      card: card({
        id: 'w2', name: '托斯卡纳白', local: 'Tuscany White', image: 'https://europewedding.cn/uploads/w2.jpg',
        country: '意大利', feature: '白葡萄酒', hint: '托斯卡纳白', keywords: '白葡萄酒', source: 'wine',
      }),
    },
    {
      row: { tags: { type: '香槟', region: '法国', vintage: '2020' } },
      card: card({
        id: 'w3', name: '庆典香槟', local: 'Champagne Célébration', image: 'https://europewedding.cn/uploads/w3.jpg',
        country: '法国', feature: '香槟', hint: '庆典首选', keywords: '香槟', source: 'wine',
      }),
    },
    {
      row: { tags: { type: '白葡萄酒', region: '法国', vintage: '2023' } },
      card: card({
        id: 'w4', name: '勃艮第白', local: 'Bourgogne Blanc', image: 'https://europewedding.cn/uploads/w4.jpg',
        country: '法国', feature: '白葡萄酒', hint: '勃艮第', keywords: '白葡萄酒', source: 'wine',
      }),
    },
    {
      row: { tags: { type: '香槟', region: '法国', vintage: '2020' } },
      card: card({ id: 'w5', name: '缺图香槟', local: 'No Cover', image: '', feature: '香槟', hint: '缺图', keywords: '香槟', source: 'wine' }),
    },
  ];
  const read = (params = '') => listingDirectory(groups, entries, parseListingQuery(groups, new URLSearchParams(params)));

  const first = read('page=1&pageSize=2');
  assert.equal(first.total, 4);
  assert.equal(first.hasMore, true);
  assert.deepEqual(first.items.map(item => item.slug), ['w1', 'w2']);
  assert.deepEqual(first.items[0], {
    slug: 'w1', name: '波尔多红', nameEn: 'Bordeaux Red', country: '法国',
    feature: '红葡萄酒', tagline: '波尔多经典', cover: 'https://europewedding.cn/uploads/w1.jpg',
  });
  assert.equal(first.items[1].tagline, '');

  const second = read('page=2&pageSize=2');
  assert.deepEqual(second.items.map(item => item.slug), ['w3', 'w4']);
  assert.equal(second.hasMore, false);
  const third = read('page=3&pageSize=2');
  assert.deepEqual(third.items, []);
  assert.equal(third.hasMore, false);

  assert.deepEqual(read('q=勃艮第').items.map(item => item.slug), ['w4']);
  assert.deepEqual(read('q=tuscany').items.map(item => item.slug), ['w2']);
  assert.deepEqual(read('q=champagne').items.map(item => item.slug), ['w3']);

  assert.deepEqual(first.facets, [
    {
      key: 'type', title: '酒款类型', english: 'Wine Type',
      options: [
        { value: 'white-wine', label: '白葡萄酒', count: 2 },
        { value: 'red-wine', label: '红葡萄酒', count: 1 },
        { value: 'champagne', label: '香槟', count: 1 },
      ],
    },
    {
      key: 'region', title: '产区', english: 'Region',
      options: [
        { value: 'france', label: '法国', count: 3 },
        { value: 'italy', label: '意大利', count: 1 },
      ],
    },
    {
      key: 'vintage', title: '年份', english: 'Vintage',
      options: [
        { value: '2023', label: '2023 年份', count: 2 },
        { value: '2022', label: '2022 年份', count: 1 },
        { value: '2020', label: '2020 年份', count: 1 },
      ],
    },
  ]);

  const narrowed = read('q=勃艮第');
  assert.deepEqual(narrowed.facets.find(group => group.key === 'type').options, [
    { value: 'white-wine', label: '白葡萄酒', count: 1 },
  ]);

  assert.deepEqual(read('type=red-wine&type=champagne').items.map(item => item.slug), ['w1', 'w3']);
  const france = read('region=france');
  assert.deepEqual(france.items.map(item => item.slug), ['w1', 'w3', 'w4']);
  assert.deepEqual(
    france.facets.find(group => group.key === 'type').options.map(option => option.value),
    ['white-wine', 'red-wine', 'champagne'],
  );
  assert.deepEqual(
    read('type=red-wine&type=white-wine&region=france&vintage=2023').items.map(item => item.slug),
    ['w1', 'w4'],
  );
  assert.deepEqual(read('type=unknown').items, []);
  assert.deepEqual(read('q=庆典&region=france').items.map(item => item.slug), ['w3']);
});

test('婚礼团队重音搜索、facets 与组合筛选', () => {
  const groups = sectionCatalogs['wedding-team'].groups;
  const entries = [
    {
      row: { specialties: ['奢华婚礼', '极光婚礼'], country: 'Italy' },
      card: card({
        id: 't1', name: '团队一', local: 'Château Église', image: 'https://europewedding.cn/uploads/t1.jpg',
        country: '意大利', feature: '奢华婚礼', hint: '团队一', keywords: '奢华婚礼 极光婚礼', source: 'crawled-wedding-teams',
      }),
    },
    {
      row: { specialties: ['私密婚礼'], country: 'France' },
      card: card({
        id: 't2', name: '团队二', local: 'Maison Lumière', image: 'https://europewedding.cn/uploads/t2.jpg',
        country: '法国', feature: '私密婚礼', hint: '团队二', keywords: '私密婚礼', source: 'crawled-wedding-teams',
      }),
    },
    {
      row: {},
      card: card({ id: '', name: '无效团队', image: 'https://europewedding.cn/uploads/none.jpg' }),
    },
  ];
  const read = (params = '') => listingDirectory(groups, entries, parseListingQuery(groups, new URLSearchParams(params)));

  const all = read();
  assert.equal(all.total, 2);
  assert.deepEqual(all.items[0], {
    slug: 't1', name: '团队一', nameEn: 'Château Église', country: '意大利',
    feature: '奢华婚礼', tagline: '', cover: 'https://europewedding.cn/uploads/t1.jpg',
  });
  assert.equal(all.items[1].nameEn, 'Maison Lumière');

  assert.deepEqual(read('q=chateau%20eglise').items.map(item => item.slug), ['t1']);
  assert.deepEqual(read('q=lumiere').items.map(item => item.slug), ['t2']);

  const specialty = all.facets.find(group => group.key === 'specialty');
  assert.equal(specialty.title, '专长');
  assert.equal(specialty.english, 'Specialty');
  assert.deepEqual(specialty.options, [
    { value: 'luxury', label: '奢华婚礼', count: 1 },
    { value: 'intimate', label: '私密婚礼', count: 1 },
    { value: 'aurora', label: '极光婚礼', count: 1 },
  ]);
  assert.deepEqual(all.facets.map(group => group.key), ['specialty']);

  assert.deepEqual(read('q=lumiere').items.map(item => item.slug), ['t2']);
  assert.deepEqual(read('q=lumiere').facets.find(group => group.key === 'specialty').options, [
    { value: 'intimate', label: '私密婚礼', count: 1 },
  ]);
  assert.deepEqual(read('specialty=luxury&country=france').items.map(item => item.slug), ['t1']);
  assert.deepEqual(read('specialty=luxury&specialty=intimate').items.map(item => item.slug), ['t1', 't2']);
});
