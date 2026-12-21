import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryKeys, sectionCatalogs, findStyle, categoryListing } from '../server/design/categories.ts';

const card = (overrides = {}) => ({
  id: 'item-1', name: '样例', local: '', image: 'https://europewedding.cn/uploads/sample.jpg',
  country: '', feature: '', description: '', hint: '', source: '', keywords: '', ...overrides,
});
const entry = (row, cardOverrides) => ({ row, card: card(cardOverrides) });
const rule = (category, groupIndex, slug) => sectionCatalogs[category].groups[groupIndex].items.find(item => item.slug === slug);

test('七个板块都提供分类分组且类别标识唯一', () => {
  assert.deepEqual([...categoryKeys], ['venue', 'wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']);
  for (const key of categoryKeys) {
    const section = sectionCatalogs[key];
    assert.ok(section.heading && section.english && section.anchor, key);
    assert.ok(section.groups.length >= 2, key);
    const slugs = section.groups.flatMap(group => group.items.map(item => item.slug));
    assert.equal(new Set(slugs).size, slugs.length, key);
    let hasCatalog = false;
    for (const group of section.groups) {
      assert.ok(group.title && group.english, key);
      if (key === 'venue' && group.key === 'destination') {
        assert.equal(group.source, 'destinations');
        assert.equal(group.items.length, 0);
        continue;
      }
      if (group.source === 'catalog') {
        assert.equal(group.items.length, 0, `${key}:${group.key}`);
        hasCatalog = true;
        continue;
      }
      assert.ok(!group.source, `${key}:${group.key}`);
      assert.ok(group.items.length > 0, key);
      for (const item of group.items) assert.ok(item.name && typeof item.match === 'function', `${key}:${item.slug}`);
    }
    if (key === 'venue') assert.equal(hasCatalog, false, key);
    else {
      assert.equal(hasCatalog, true, key);
      assert.equal(section.groups.at(-1).source, 'catalog', key);
      assert.equal(section.groups.at(-1).items.length, 0, key);
    }
  }
});

test('除场地外六个板块末尾提供原站目录数据分组', () => {
  for (const [key, title, english] of [
    ['wedding-team', '团队', 'Teams'],
    ['flowers', '花艺', 'Florals'],
    ['dresses', '礼服', 'Dresses'],
    ['photography', '摄影', 'Photography'],
    ['wine', '酒水', 'Wines'],
    ['travel-photo', '旅拍', 'Travel Photo'],
  ]) {
    const last = sectionCatalogs[key].groups.at(-1);
    assert.equal(last.title, title, key);
    assert.equal(last.english, english, key);
    assert.equal(last.source, 'catalog', key);
    assert.equal(last.items.length, 0, key);
    assert.equal(sectionCatalogs[key].groups.filter(group => group.source).length, 1, key);
  }
  assert.equal(sectionCatalogs.venue.groups.some(group => group.source === 'catalog'), false);
});

test('列表分类与筛选不包含国家分组', () => {
  for (const key of ['wedding-team', 'flowers', 'photography', 'travel-photo']) {
    assert.equal(sectionCatalogs[key].groups.some(group => group.key === 'country' || group.title === '国家'), false, key);
  }
  assert.equal(categoryKeys.some(key => sectionCatalogs[key].groups.some(group => group.key === 'country')), false);
});

test('既有首页风格标识与中文标题保持兼容', () => {
  for (const [category, slug, name] of [
    ['venue', 'meadow', '草原与草坪'], ['venue', 'castle', '城堡'],
    ['wedding-team', 'luxury', '奢华婚礼'], ['wedding-team', 'intimate', '私密婚礼'], ['wedding-team', 'estate', '庄园婚礼'],
    ['flowers', 'mixed-bouquet', '混合花束'], ['flowers', 'summer', '夏季花束'], ['flowers', 'roses', '玫瑰花束'],
    ['dresses', 'mermaid', '鱼尾裙'], ['dresses', 'sheath', '直筒裙'], ['dresses', 'ball-gown', '蓬蓬裙'],
    ['photography', 'documentary', '纪实叙事'], ['photography', 'natural-light', '自然光'], ['photography', 'vintage-film', '复古胶片'],
    ['wine', 'red-wine', '红葡萄酒'], ['wine', 'white-wine', '白葡萄酒'], ['wine', 'champagne', '香槟'],
    ['travel-photo', 'lakeside', '湖畔'], ['travel-photo', 'palace', '宫殿'], ['travel-photo', 'island', '海岛'],
  ]) {
    const found = findStyle(category, slug);
    assert.ok(found, `${category}:${slug}`);
    assert.equal(found.name, name, `${category}:${slug}`);
  }
  assert.equal(findStyle('venue', 'missing'), null);
  assert.equal(findStyle('venue', 'meadow').match({}, card({ keywords: '瑞士草原上的仪式' })), true);
  assert.equal(findStyle('dresses', 'mermaid').match({}, card({ keywords: '蕾丝鱼尾廓形' })), true);
});

test('新增类别按原站字段匹配并忽略标签空白', () => {
  const chapel = rule('venue', 0, 'chapel');
  assert.equal(chapel.match({ venue_types: [{ name: 'Chapel', name_cn: '悬崖 教堂' }] }, card()), true);
  assert.equal(rule('venue', 0, 'hotel').match({ venue_types: [{ name: 'Chapel', name_cn: '悬崖 教堂' }] }, card()), false);

  assert.deepEqual(sectionCatalogs.venue.groups.map(group => group.title), ['类型', '场地']);
  assert.equal(sectionCatalogs.venue.groups[1].source, 'destinations');
  const teamAurora = rule('wedding-team', 0, 'aurora');
  assert.equal(teamAurora.match({ specialties: [' 极光 婚礼'] }, card()), true);
  assert.equal(rule('wedding-team', 0, 'amalfi').match({ specialties: [' 阿马尔菲 海岸婚礼'] }, card()), true);

  const curated = rule('flowers', 0, 'curated');
  const sustainable = rule('flowers', 1, 'sustainable');
  assert.equal(curated.match({ category: '花艺师精选' }, card()), true);
  assert.equal(curated.match({ category: '混合花束' }, card()), false);
  assert.equal(sustainable.match({ specialties: [' 可持续 花艺'] }, card()), true);

  const couture = rule('dresses', 0, 'couture');
  const aLine = rule('dresses', 1, 'a-line');
  assert.equal(couture.match({ category: 'couture' }, card()), true);
  assert.equal(couture.match({ category: 'atelier' }, card()), false);
  assert.equal(aLine.match({ highlights: ['A 字 · 蓬裙廓形'] }, card()), true);
  assert.equal(aLine.match({ highlights: ['直筒廓形'] }, card()), false);

  const cinematic = rule('photography', 0, 'cinematic');
  assert.equal(cinematic.match({ photo_styles: [{ name: 'Cinematic', name_cn: '电影感' }] }, card()), true);

  assert.equal(rule('wine', 0, 'sweet-wine').match({ tags: { type: '甜葡萄酒' } }, card()), true);
  assert.equal(rule('wine', 1, 'france').match({ tags: { region: 'Côtes de Provence' } }, card()), true);
  assert.equal(rule('wine', 2, '2018').match({ tags: { vintage: '2018' } }, card()), true);
  assert.equal(rule('wine', 2, '2018').match({ tags: { vintage: '2019' } }, card()), false);

  assert.equal(rule('travel-photo', 0, 'heritage').match({ tags: ['世界遗产', '湖畔'] }, card()), true);
  assert.equal(rule('travel-photo', 0, 'aurora').match({ tags: ['北极圈', '冰川'] }, card()), true);
});

test('分类目录按规则合并首图，空类别保留筹备中', () => {
  const entries = [
    entry({ category: 'atelier', highlights: ['A 字 廓形'] }, { id: 'd1', name: '礼服一', image: 'https://europewedding.cn/uploads/d1.jpg' }),
  ];
  const listing = categoryListing('dresses', entries);
  assert.equal(listing.heading, '婚礼礼服分类');
  assert.equal(listing.anchor, '/#dresses');
  assert.deepEqual(listing.groups.map(group => group.title), ['系列', '廓形', '礼服']);
  assert.equal(listing.groups[2].source, 'catalog');
  assert.equal(listing.groups[2].items.length, 0);
  const series = listing.groups[0].items;
  assert.equal(series[0].key, 'dresses:atelier');
  assert.equal(series[0].style, 'atelier');
  assert.equal(series[0].category, 'dresses');
  assert.equal(series[0].slug, null);
  assert.equal(series[0].image, 'https://europewedding.cn/uploads/d1.jpg');
  const white = series.find(item => item.name === 'White 系列');
  assert.equal(white.style, undefined);
  assert.equal(white.image, '');
  const aLine = listing.groups[1].items.find(item => item.style === 'a-line');
  assert.equal(aLine.image, 'https://europewedding.cn/uploads/d1.jpg');
});

test('管理增量支持手动归类、改名和隐藏，原始目录不变', async () => {
  const { managedSection, managedRows } = await import('../server/design/categories.ts');
  const changes = {
    styles: { castle: null, party: { name: '派对', group: 'type', english: 'Party' } },
    products: { old: null, fresh: { name: '新品', styles: ['party'], image: 'https://example.org/a.jpg' } },
  };
  const rows = managedRows([{slug:'old'}], changes);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name_cn, '新品');
  const group = managedSection('venue', changes).groups[0];
  assert.ok(!group.items.some(item => item.slug === 'castle'));
  assert.ok(group.items.find(item => item.slug === 'party').match({}, card({id:'fresh'})));
  assert.ok(findStyle('venue','castle'));
});
