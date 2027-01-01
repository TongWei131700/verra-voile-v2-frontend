import { verifyScene, verifySceneThenVisitArchive } from './support/design-entries.mjs';
import { afterAll, beforeAll, expect, test } from '@jest/globals';
import { chromium } from 'playwright-core';
import { startNextServer } from './support/next-server.cjs';

let server, browser;
beforeAll(async () => {
  server = await startNextServer();
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
});
afterAll(async () => {
  await browser?.close();
  await server?.close();
});

const sections = [
  ['venue', '婚礼场地分类', ['类型', '场地']],
  ['wedding-team', '婚礼团队分类', ['专长', '团队']],
  ['flowers', '婚礼花艺分类', ['花束与花礼', '花艺工作室', '花艺']],
  ['dresses', '婚礼礼服分类', ['系列', '廓形', '礼服']],
  ['photography', '婚礼摄影分类', ['拍摄风格', '摄影']],
  ['wine', '婚礼酒水分类', ['酒款类型', '产区', '年份', '酒水']],
  ['travel-photo', '目的地旅拍分类', ['拍摄主题', '旅拍']],
];
const sectionUrl = section => server.url + '/listing?category=' + section;
const waitHydrated = page => page.waitForFunction(
  () => [...document.querySelectorAll('main, main *')].some(node => Object.keys(node).some(key => key.startsWith('__reactFiber'))),
  null,
  { timeout: 10000 },
);

test('七个板块列表页可直达并展示分组、卡片与筹备中状态', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  await page.route('**/api/design/listing/*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false, facets: [] }),
  }));
  try {
    for (const [section, heading, groups] of sections) {
      const response = await page.goto(sectionUrl(section), { waitUntil: 'domcontentloaded' });
      expect(response.status()).toBe(200);
      expect(await page.title()).toBe(heading + ' | 欧婚纪');
      await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor();
      for (const group of groups) {
        await page.getByRole('heading', { level: 2, name: group, exact: true }).waitFor();
      }
      expect(await page.getByRole('heading', { level: 2, name: '国家', exact: true }).count()).toBe(0);
      expect(await page.locator(`main ul a[href*="/design?category=${section}"][href*="style="]`).count()).toBeGreaterThan(0);
    }
    const wine = await page.goto(sectionUrl('wine'), { waitUntil: 'domcontentloaded' });
    expect(wine.status()).toBe(200);
    const vintageSection = page.locator('section', { has: page.getByRole('heading', { level: 2, name: '年份', exact: true }) });
    await vintageSection.getByRole('button', { name: '展开更多' }).click();
    const vintage = vintageSection.locator('ul > li');
    const missing = vintage.filter({ hasText: '2018 年份' });
    await missing.waitFor();
    expect(await missing.locator('a').count()).toBe(0);
    expect(await missing.innerText()).toContain('筹备中');
    const available = vintage.filter({ hasText: '2023 年份' });
    expect(await available.locator('a').count()).toBe(1);
    expect(await available.locator('a').getAttribute('href')).toContain('/design?category=wine&style=2023');
    for (const path of ['/styles', '/categories/venue']) {
      const response404 = await page.goto(server.url + path, { waitUntil: 'domcontentloaded' });
      expect(response404.status()).toBe(404);
    }
  } finally { await page.close(); }
});

test('列表页缺省或非法板块重定向到场地板块，旧风格列表参数不再生效', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  try {
    for (const path of ['/listing', '/listing?category=unknown', '/listing?style=castle']) {
      const response = await page.goto(server.url + path, { waitUntil: 'domcontentloaded' });
      expect(response.status()).toBe(200);
      expect(page.url()).toBe(sectionUrl('venue'));
      await page.getByRole('heading', { level: 1, name: '婚礼场地分类', exact: true }).waitFor();
    }
  } finally { await page.close(); }
});

test('分类卡片进入 3D 设计，返回首页锚点与首页入口跳转', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  try {
    await page.goto(sectionUrl('wine'), { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: /甜葡萄酒/ }).click();
    await page.waitForURL(server.url + '/design?category=wine&style=sweet-wine');
    await waitHydrated(page);
    await verifyScene(page);

    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: '返回首页' }).click();
    await page.locator('main#home').waitFor({ timeout: 4000 });
    expect(new URL(page.url()).hash).toBe('#venues');

    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /探索/ }).click();
    await page.getByRole('link', { name: /查看更多/ }).first().click();
    await page.waitForURL(sectionUrl('venue'));
    await page.getByRole('heading', { level: 1, name: '婚礼场地分类', exact: true }).waitFor();
  } finally { await page.close(); }
});

test('场地列表采用深色市场风格并支持分组切换与搜索', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    expect(await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(10, 10, 10)');
    await page.getByRole('button', { name: /您最想去哪办婚礼/ }).waitFor();
    await page.getByRole('button', { name: '全部' }).waitFor();
    await waitHydrated(page);
    const header = page.locator('main header');
    expect(await header.evaluate(el => getComputedStyle(el).position)).toBe('sticky');
    const countTypeItems = expected => page.waitForFunction(
      value => document.querySelectorAll('ul[aria-label="类型"] > li').length === value,
      expected,
      { timeout: 5000 },
    );
    const typeItems = page.locator('ul[aria-label="类型"] > li');
    await countTypeItems(4);
    expect(await typeItems.count()).toBe(4);
    await page.getByRole('button', { name: '展开更多' }).click();
    await countTypeItems(11);
    expect(await typeItems.count()).toBe(11);

    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForFunction(() => Math.round(document.querySelector('main header').getBoundingClientRect().top) === 0);
    expect(Math.round((await header.boundingBox()).y)).toBe(0);
    const collapse = page.getByRole('button', { name: '收起' });
    await collapse.scrollIntoViewIfNeeded();
    const beforeCollapse = await page.evaluate(() => window.scrollY);
    expect(beforeCollapse).toBeGreaterThan(400);
    await collapse.click();
    await countTypeItems(4);
    await page.waitForFunction(() => {
      const heading = [...document.querySelectorAll('h2')].find(el => el.textContent === '类型');
      const rect = heading?.getBoundingClientRect();
      return !!rect && rect.top >= 56 && rect.top <= 120;
    }, null, { timeout: 5000 });
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(beforeCollapse);
    expect(await typeItems.count()).toBe(4);
    await page.getByRole('button', { name: '场地', exact: true }).click();
    await page.getByRole('heading', { level: 2, name: '场地', exact: true }).waitFor();
    expect(await page.getByRole('heading', { level: 2, name: '类型', exact: true }).count()).toBe(0);
    expect(await page.getByRole('button', { name: '展开更多' }).count()).toBe(0);
    await page.getByRole('button', { name: '全部' }).click();
    await page.getByRole('button', { name: '搜索类别' }).click();
    await page.getByRole('searchbox', { name: '搜索类别' }).fill('教堂');
    await page.getByRole('link', { name: /教堂/ }).first().waitFor();
    expect(await page.getByRole('link', { name: /草原与草坪/ }).count()).toBe(0);
  } finally { await page.close(); }
});

test('场地目的地分类通过接口分页加载并以虚拟滚动渲染', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const items = Array.from({ length: 60 }, (_, index) => ({
    slug: 'venue-' + (index + 1),
    name: index === 3 ? '教堂目的地' : '目的地 ' + (index + 1),
    nameEn: 'Venue ' + (index + 1),
    country: '法国', countryEn: 'France', region: '普罗旺斯',
    city: '戛纳', cityEn: 'Cannes', tagline: '湖畔城堡',
    cover: 'https://europewedding.cn/uploads/sample.jpg', venueTypes: ['城堡'],
    capacity: 'Up to 150', price: 8000, priceUnit: '€',
    source: 'https://europewedding.cn/destinations/venue-' + (index + 1),
  }));
  const requests = [];
  await page.route('**/api/design/destinations*', async route => {
    const url = new URL(route.request().url());
    const pageNo = Number(url.searchParams.get('page') || '1');
    const pageSize = Number(url.searchParams.get('pageSize') || '20');
    const q = url.searchParams.get('q') || '';
    requests.push({ page: pageNo, pageSize, q });
    const matched = q ? items.filter(item => [item.name, item.nameEn, item.country, item.city, item.tagline, ...item.venueTypes].some(value => value.includes(q))) : items;
    const start = (pageNo - 1) * pageSize;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ items: matched.slice(start, start + pageSize), page: pageNo, pageSize, total: matched.length, hasMore: start + pageSize < matched.length }),
    });
  });
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: '场地', exact: true }).click();
    await page.getByRole('heading', { level: 2, name: '场地', exact: true }).waitFor();
    const list = page.locator('ul[aria-label="场地"]');
    await list.getByRole('link', { name: /目的地 1/ }).waitFor();
    const cardText = await list.locator('li a').first().innerText();
    expect(cardText).toContain('目的地 1');
    expect(cardText).not.toContain('湖畔城堡');
    expect(cardText).not.toContain('8000');
    expect(requests.some(request => request.page === 1 && request.pageSize === 20 && request.q === '')).toBe(true);
    const rendered = await list.locator('li a').count();
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(20);

    const second = page.waitForResponse(response => response.url().includes('/api/design/destinations') && new URL(response.url()).searchParams.get('page') === '2');
    await page.evaluate(() => window.scrollTo(0, 1600));
    await second;
    expect(requests.some(request => request.page === 2)).toBe(true);

    const searched = page.waitForResponse(response => response.url().includes('/api/design/destinations') && new URL(response.url()).searchParams.get('q') === '教堂');
    await page.getByRole('button', { name: '搜索类别' }).click();
    await page.getByRole('searchbox', { name: '搜索类别' }).fill('教堂');
    await searched;
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('link', { name: /教堂目的地/ }).waitFor();
  } finally { await page.close(); }
});

test('场地筛选抽屉仅按场地类型请求接口并更新结果', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const items = Array.from({ length: 30 }, (_, index) => {
    const france = index % 3 !== 0;
    const castle = index % 2 === 0;
    return {
      slug: 'filter-' + (index + 1),
      name: (france ? '法国' : '意大利') + (castle ? '城堡' : '庄园') + ' ' + (index + 1),
      nameEn: 'Venue ' + (index + 1),
      country: france ? '法国' : '意大利', countryEn: france ? 'France' : 'Italy',
      region: '普罗旺斯', city: '戛纳', cityEn: 'Cannes', tagline: '',
      cover: 'https://europewedding.cn/uploads/sample.jpg', venueTypes: [castle ? '城堡' : '庄园'],
      capacity: '', price: 8000, priceUnit: '€',
      source: 'https://europewedding.cn/destinations/filter-' + (index + 1),
    };
  });
  const facets = {
    countries: [
      { value: '法国', count: items.filter(item => item.country === '法国').length },
      { value: '意大利', count: items.filter(item => item.country === '意大利').length },
    ],
    venueTypes: [
      { value: '城堡', count: items.filter(item => item.venueTypes.includes('城堡')).length },
      { value: '庄园', count: items.filter(item => item.venueTypes.includes('庄园')).length },
    ],
  };
  const requests = [];
  await page.route('**/api/design/destinations*', async route => {
    const url = new URL(route.request().url());
    const pageNo = Number(url.searchParams.get('page') || '1');
    const pageSize = Number(url.searchParams.get('pageSize') || '20');
    const countries = url.searchParams.getAll('country');
    const venueTypes = url.searchParams.getAll('venueType');
    requests.push({ page: pageNo, countries, venueTypes });
    const matched = items.filter(item => (!countries.length || countries.includes(item.country))
      && (!venueTypes.length || item.venueTypes.some(type => venueTypes.includes(type))));
    const start = (pageNo - 1) * pageSize;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ items: matched.slice(start, start + pageSize), page: pageNo, pageSize, total: matched.length, hasMore: start + pageSize < matched.length, facets }),
    });
  });
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: '场地', exact: true }).click();
    await page.getByRole('link', { name: '意大利城堡 1', exact: true }).waitFor();
    const filterButton = page.getByRole('button', { name: '筛选', exact: true });
    expect(await filterButton.evaluate(el => el.closest('header') === null)).toBe(true);
    expect((await filterButton.innerText()).trim()).toBe('筛选');
    expect(await page.locator('main header').getByRole('button', { name: '筛选', exact: true }).count()).toBe(0);
    expect(await filterButton.getAttribute('aria-expanded')).toBe('false');
    await filterButton.click();
    const dialog = page.getByRole('dialog', { name: '筛选' });
    await dialog.waitFor();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    expect(await dialog.getByRole('heading', { name: '国家', exact: true }).count()).toBe(0);
    expect(await dialog.getByRole('button', { name: /^法国/ }).count()).toBe(0);
    await dialog.getByRole('heading', { name: '场地类型', exact: true }).waitFor();

    const typeResponse = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/api/design/destinations')
        && url.searchParams.getAll('venueType').includes('城堡')
        && url.searchParams.getAll('country').length === 0 && url.searchParams.get('page') === '1';
    });
    await dialog.getByRole('button', { name: /^城堡/ }).click();
    await typeResponse;
    await dialog.getByRole('button', { name: '查看 15 处场地' }).waitFor();
    expect(requests.some(request => request.page === 1 && request.countries.length === 0 && request.venueTypes.includes('城堡'))).toBe(true);
    expect(requests.some(request => request.countries.length > 0)).toBe(false);
    await dialog.getByRole('button', { name: '查看 15 处场地' }).click();
    await dialog.waitFor({ state: 'detached' });
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    expect((await filterButton.locator('[data-filter-badge]').innerText()).trim()).toBe('1');
    const list = page.locator('ul[aria-label="场地"]');
    await list.getByRole('link', { name: '意大利城堡 1', exact: true }).waitFor();
    expect(await list.locator('li a').first().innerText()).toContain('意大利城堡');

    await filterButton.click();
    const reopened = page.getByRole('dialog', { name: '筛选' });
    await reopened.waitFor();
    const clearedResponse = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/api/design/destinations') && url.searchParams.getAll('country').length === 0 && url.searchParams.getAll('venueType').length === 0 && url.searchParams.get('page') === '1';
    });
    await reopened.getByRole('button', { name: '清除全部' }).click();
    await clearedResponse;
    await reopened.getByRole('button', { name: '查看 30 处场地' }).waitFor();
    await page.keyboard.press('Escape');
    await reopened.waitFor({ state: 'detached' });
    expect(await filterButton.locator('[data-filter-badge]').count()).toBe(0);
  } finally { await page.close(); }
});

test('场地卡片直达设计页，按需打开原详情面板并在原场景开始设计', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const item = {
    slug: 'venue-1',
    name: '湖畔城堡',
    nameEn: 'Venue 1',
    country: '法国', countryEn: 'France', region: '普罗旺斯',
    city: '戛纳', cityEn: 'Cannes', tagline: '湖畔城堡',
    cover: 'https://europewedding.cn/uploads/sample.jpg', venueTypes: ['城堡'],
    capacity: 'Up to 150', price: 8000, priceUnit: '€',
    source: 'https://europewedding.cn/destinations/venue-1',
  };
  const detail = {
    name: '湖畔城堡',
    local: 'Venue 1',
    country: '法国',
    feature: '城堡',
    city: '戛纳',
    description: '湖畔城堡详情描述，面向湖面仪式区。',
    photos: ['https://europewedding.cn/uploads/gallery-1.jpg', 'https://europewedding.cn/uploads/gallery-2.jpg'],
    groups: [{ title: '仪式空间', subtitle: 'Ceremony Spaces', items: ['湖畔仪式区', '室内宴会厅'] }],
    address: '法国戛纳湖畔大道 1 号',
    map: 'https://www.google.com/maps/search/test',
    heading: '场地特色',
    source: item.source,
  };
  let detailRequests = 0;
  await page.route('**/api/design/destinations*', async route => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        items: [item], page: 1, pageSize: 20, total: 1, hasMore: false,
        facets: { countries: [{ value: '法国', count: 1 }], venueTypes: [{ value: '城堡', count: 1 }] },
      }),
    });
  });
  await page.route('**/api/design/catalog/venue/*', async route => {
    detailRequests += 1;
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(detail) });
  });
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: '场地', exact: true }).click();
    const card = page.locator('ul[aria-label="场地"]').getByRole('link', { name: /湖畔城堡/ });
    await card.waitFor();
    expect(await card.evaluate(el => el.href)).toBe(server.url + '/design?category=venue&venue=' + item.slug);
    expect(await page.locator('ul[aria-label="场地"] a[href*="/destinations/"]').count()).toBe(0);
    await card.click();

    const scene = await verifyScene(page);
    expect(page.url()).toBe(server.url + '/design?category=venue&venue=' + item.slug);
    expect(await page.getByRole('dialog').count()).toBe(0);
    expect(detailRequests).toBe(0);
    const open = scene.getByRole('button', { name: '查看详情', exact: true });
    await open.click();
    const panel = page.getByRole('dialog', { name: '湖畔城堡' });
    await panel.waitFor();
    expect(await scene.locator('#openVenue').isHidden()).toBe(true);
    expect(await panel.evaluate(el => el.tagName)).toBe('DIALOG');
    expect(await panel.evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
    expect(await panel.evaluate(el => {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = getComputedStyle(el).color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return Math.abs(r - 15) <= 2 && Math.abs(g - 23) <= 2 && Math.abs(b - 42) <= 2;
    })).toBe(true);
    await panel.locator('[data-carousel] img:not([aria-hidden=true])').nth(1).waitFor({ state: 'attached', timeout: 4000 });
    expect(await panel.locator('[data-carousel] img:not([aria-hidden=true])').count()).toBeGreaterThan(1);
    expect(await panel.locator('[data-carousel] img:not([aria-hidden=true])').first().getAttribute('src')).toBe(detail.photos[0]);
    expect(await panel.innerText()).toContain('法国 · Venue 1 · 戛纳 · 城堡');
    await panel.getByRole('heading', { level: 2, name: '湖畔城堡', exact: true }).waitFor();
    await panel.getByText(detail.description, { exact: true }).waitFor();
    await panel.getByRole('heading', { level: 3, name: '场地特色', exact: true }).waitFor();
    expect(await panel.getByRole('heading', { level: 4, name: '仪式空间', exact: true })
      .evaluate(el => getComputedStyle(el.closest('div')).backgroundColor)).toBe('rgb(255, 255, 255)');
    await panel.getByText('湖畔仪式区', { exact: true }).waitFor();
    await panel.getByRole('heading', { level: 3, name: '地点', exact: true }).waitFor();
    await panel.getByRole('heading', { level: 3, name: '图集', exact: true }).waitFor();
    expect(await panel.innerText()).not.toMatch(/8000|€|价格/);
    expect(detailRequests).toBeGreaterThan(0);
    await panel.getByRole('button', { name: '放大当前照片' }).click();
    const photos = page.getByRole('dialog', { name: '湖畔城堡图集' });
    await photos.getByRole('button', { name: '关闭图集' }).click();
    await photos.waitFor({ state: 'detached' });
    await panel.getByRole('button', { name: '关闭详情' }).click();
    await panel.waitFor({ state: 'detached' });

    await open.click();
    const reopened = page.getByRole('dialog', { name: '湖畔城堡' });
    await reopened.waitFor();
    const start = reopened.getByRole('button', { name: '开始设计', exact: true });
    expect(await start.evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(0, 0, 0)');
    await start.click();
    await reopened.waitFor({ state: 'detached' });
    await scene.getByRole('button', { name: '关闭场地设计' }).waitFor({ timeout: 15000 });
    expect(page.url()).toBe(server.url + '/design?category=venue&venue=' + item.slug);
  } finally { await page.close(); }
}, 60000);

test('拉斯卡莱特城堡进入户外 3D，原场地参数仍可在旧工作台独立读取', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  const slug = 'chateau-de-la-pascalette';
  const name = '拉斯卡莱特城堡';
  const item = {
    slug, name, nameEn: 'Chateau de la Pascalette',
    country: '法国', countryEn: 'France', region: '普罗旺斯',
    city: '戛纳', cityEn: 'Cannes', tagline: '',
    cover: 'https://europewedding.cn/uploads/sample.jpg', venueTypes: ['城堡'],
    capacity: 'Up to 150', price: 8000, priceUnit: '€',
    source: 'https://europewedding.cn/destinations/' + slug,
  };
  const detail = {
    name, local: 'Chateau de la Pascalette', country: '法国', feature: '城堡', city: '戛纳',
    description: '场地详情描述。', photos: [item.cover],
    groups: [{ title: '仪式空间', subtitle: '', items: ['湖畔仪式区'] }],
    address: '法国戛纳', map: 'https://www.google.com/maps/search/test', heading: '场地特色', source: item.source,
  };
  await page.route('**/api/design/destinations*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      items: [item], page: 1, pageSize: 20, total: 1, hasMore: false,
      facets: { countries: [{ value: '法国', count: 1 }], venueTypes: [{ value: '城堡', count: 1 }] },
    }),
  }));
  await page.route('**/api/design/catalog/venue/*', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify(detail),
  }));
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: '场地', exact: true }).click();
    await page.locator('ul[aria-label="场地"]').getByRole('link', { name: new RegExp(name) }).click();
    await page.waitForURL(server.url + '/design?category=venue&venue=' + slug);
    expect(await page.getByRole('dialog').count()).toBe(0);
    const scene = page.frameLocator('iframe[title="拉斯卡莱特城堡 · 3D 婚礼设计"]');
    await scene.getByRole('heading', { name }).waitFor();
    await scene.getByRole('button', { name: '庭院', exact: true }).waitFor();
    await scene.getByRole('button', { name: '花路', exact: true }).click();
    expect(await scene.getByRole('button', { name: '花路', exact: true }).getAttribute('aria-pressed')).toBe('true');
    await scene.getByRole('button', { name: '查看详情', exact: true }).click();
    const panel = page.getByRole('dialog', { name });
    await panel.getByText(detail.description, { exact: true }).waitFor();
    await panel.getByText('湖畔仪式区', { exact: true }).waitFor();
    await panel.getByRole('button', { name: '开始设计', exact: true }).click();
    await panel.waitFor({ state: 'detached' });
    await scene.getByRole('button', { name: '关闭场地设计' }).waitFor();
    expect(await scene.getByRole('button', { name: '花路', exact: true }).getAttribute('aria-pressed')).toBe('true');
    await page.goto(server.url + '/old-design?category=venue&venue=' + slug, { waitUntil: 'domcontentloaded' });
    const card = page.locator('[data-card]');
    await card.first().waitFor();
    expect(await card.count()).toBe(1);
    expect(await card.first().innerText()).toContain(name);
    expect(await page.getByRole('button', { name: '移除' + name }).count()).toBe(1);
    await page.waitForFunction(() => new URL(location.href).searchParams.get('venue') === null);
    expect(new URL(page.url()).searchParams.get('category')).toBe('venue');
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.venue')))).toEqual([slug]);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.venue.order')))).toEqual(['venue:' + slug]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-card]').first().waitFor();
    expect(await page.locator('[data-card]').count()).toBe(1);
    expect(await page.locator('[data-card]').first().innerText()).toContain(name);

    await page.goto(server.url + '/old-design?category=venue&venue=' + slug, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-card]').first().waitFor();
    await page.waitForFunction(() => new URL(location.href).searchParams.get('venue') === null);
    expect(await page.locator('[data-card]').count()).toBe(1);
  } finally { await page.close(); }
}, 60000);

test('点击您最想去哪办婚礼横幅打开灵感输入面板并将想法带入设计框', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    expect(await page.getByText('好场地，从这里开始').count()).toBe(0);
    expect(await page.getByText('打造您的专属场地').count()).toBe(0);
    const banner = page.getByRole('button', { name: /您最想去哪办婚礼/ });
    await banner.waitFor();
    expect(await banner.getAttribute('aria-haspopup')).toBe('dialog');
    expect(await page.getByRole('link', { name: /您最想去哪办婚礼/ }).count()).toBe(0);
    await banner.click();

    const panel = page.getByRole('dialog', { name: '您的场地灵感' });
    await panel.waitFor();
    expect(await panel.evaluate(el => el.tagName)).toBe('DIALOG');
    const field = panel.getByRole('textbox', { name: '继续补充灵感' });
    expect(await field.getAttribute('placeholder')).toBe('您最想去哪儿办梦中婚礼');
    expect(await panel.getByText('您最想去哪办婚礼', { exact: true }).count()).toBe(0);
    const caption = panel.getByText('您最想去哪儿办梦中婚礼', { exact: true });
    await caption.waitFor();
    expect(await caption.evaluate(el => el.tagName)).toBe('P');
    expect(await panel.getByText('请尽情描述您的理想场地').count()).toBe(0);
    expect(await panel.locator('picture img').count()).toBe(0);
    await field.fill('城堡婚礼，户外仪式');
    await field.press('Enter');
    await panel.getByRole('button', { name: /城堡婚礼/ }).waitFor();
    await panel.getByRole('button', { name: /户外婚礼/ }).waitFor();
    await panel.getByRole('button', { name: '加入编排', exact: true }).click();
    await page.waitForURL(server.url + '/design?category=venue', { waitUntil: 'domcontentloaded' });
    await verifySceneThenVisitArchive(page);
    await page.waitForFunction(() => new URL(location.href).searchParams.get('venue') === null);

    const card = page.locator('[data-card]');
    await card.first().waitFor();
    expect(await card.count()).toBe(2);
    const text = await page.locator('[data-drop]').innerText();
    expect(text).toContain('城堡婚礼');
    expect(text).toContain('户外婚礼');
    const plan = JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.venue.plan')));
    expect(plan.flat()).toEqual(expect.arrayContaining(['城堡婚礼', '户外婚礼']));

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-card]').first().waitFor();
    expect(await page.locator('[data-card]').count()).toBe(2);
  } finally { await page.close(); }
}, 60000);

test('场地灵感面板输入地址后以设计页同款默认图片卡片展示', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: /您最想去哪办婚礼/ }).click();
    const panel = page.getByRole('dialog', { name: '您的场地灵感' });
    await panel.waitFor();
    const field = panel.getByRole('textbox', { name: '继续补充灵感' });
    await field.fill('法国巴黎');
    await field.press('Enter');
    await panel.getByText('正在整理灵感…', { exact: true }).waitFor();
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const defaultCover = basePath + '/home/hero/cover-destination.jpg';
    const card = panel.getByRole('button', { name: '法国巴黎', exact: true });
    await card.waitFor();
    expect(await panel.getByRole('list', { name: '推荐目的地' }).count()).toBe(0);
    expect(await card.getAttribute('aria-pressed')).toBe('true');
    const image = card.locator('img');
    expect(await image.count()).toBe(1);
    expect(await image.getAttribute('src')).toBe(defaultCover);
    const cardBox = await card.boundingBox();
    const imageBox = await image.boundingBox();
    const labelBox = await card.getByText('法国巴黎', { exact: true }).boundingBox();
    expect(cardBox.width).toBeGreaterThan(60);
    expect(imageBox.y + imageBox.height).toBeLessThanOrEqual(labelBox.y + 1);
    expect(Math.abs(imageBox.height / imageBox.width - 76 / 87)).toBeLessThan(0.06);

    await panel.getByRole('button', { name: '加入编排', exact: true }).click();
    await page.waitForURL(server.url + '/design?category=venue', { waitUntil: 'domcontentloaded' });
    await verifySceneThenVisitArchive(page);
    const designCard = page.locator('[data-card]');
    await designCard.first().waitFor();
    expect(await designCard.first().innerText()).toContain('法国巴黎');
    expect(await designCard.first().locator('img').getAttribute('src')).toBe(defaultCover);
  } finally { await page.close(); }
}, 60000);

test('场地灵感面板首页展示推荐目的地卡片与入场动画', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: /您最想去哪办婚礼/ }).click();
    const panel = page.getByRole('dialog', { name: '您的场地灵感' });
    await panel.waitFor();
    expect(await panel.evaluate(el => getComputedStyle(el).animationName)).toContain('tag-sheet-rise');
    expect(await panel.locator('picture img').count()).toBe(0);
    expect(await panel.getByText('您最想去哪办婚礼', { exact: true }).count()).toBe(0);
    const caption = panel.getByText('您最想去哪儿办梦中婚礼', { exact: true });
    await caption.waitFor();
    expect(await caption.evaluate(el => el.tagName)).toBe('P');
    expect(await caption.evaluate(el => getComputedStyle(el).animationName)).toContain('tag-caption-in');
    expect(await caption.evaluate(el => getComputedStyle(el).opacity)).toBe('0');
    expect(await panel.getByRole('textbox', { name: '继续补充灵感' }).getAttribute('placeholder')).toBe('您最想去哪儿办梦中婚礼');
    const list = panel.getByRole('list', { name: '推荐目的地' });
    await list.waitFor();
    const listBox = await list.boundingBox();
    const captionBox = await caption.boundingBox();
    expect(captionBox.y).toBeGreaterThan(listBox.y + listBox.height - 1);
    const cards = list.getByRole('button');
    expect(await cards.count()).toBe(6);
    for (const label of ['法国', '意大利', '西班牙', '希腊', '云南', '三亚']) {
      await list.getByRole('button', { name: new RegExp('^' + label) }).waitFor();
    }
    const sources = await list.locator('img').evaluateAll(nodes => nodes.map(node => node.getAttribute('src')));
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    expect(sources.every(src => src && src.startsWith(basePath + '/design/'))).toBe(true);
    const france = list.getByRole('button', { name: /^法国/ });
    expect(await france.evaluate(el => getComputedStyle(el).animationName)).toContain('tag-card-collect');
    const box = await france.boundingBox();
    expect(box.width).toBeGreaterThan(90);
    expect(box.height).toBeGreaterThan(90);
    await cards.evaluateAll(nodes => Promise.all(nodes.flatMap(node => node.getAnimations().map(animation => animation.finished))));
    const centers = await cards.evaluateAll(nodes => nodes.map(node => {
      const rect = node.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: rect.width };
    }));
    for (const center of centers.slice(1)) {
      expect(Math.abs(center.x - centers[0].x)).toBeLessThan(centers[0].width * 0.6);
      expect(Math.abs(center.y - centers[0].y)).toBeLessThan(centers[0].width * 0.6);
    }
    const panelBox = await panel.boundingBox();
    const stackCenterY = centers.reduce((sum, center) => sum + center.y, 0) / centers.length;
    expect(stackCenterY).toBeLessThan(panelBox.y + panelBox.height / 2);
    await caption.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    expect(await caption.evaluate(el => getComputedStyle(el).opacity)).toBe('1');

    await france.click();
    await panel.getByText('正在整理灵感…', { exact: true }).waitFor();
    await panel.getByRole('button', { name: /法国/ }).waitFor();
    await panel.getByRole('button', { name: '加入编排', exact: true }).click();
    await page.waitForURL(server.url + '/design?category=venue', { waitUntil: 'domcontentloaded' });
    await verifySceneThenVisitArchive(page);
    const card = page.locator('[data-card]');
    await card.first().waitFor();
    expect(await card.first().innerText()).toContain('法国');
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.venue.plan'))).flat()).toContain('法国');
  } finally { await page.close(); }
}, 60000);

test('场地灵感面板收起时与推荐卡片一起播放退出动画', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: /您最想去哪办婚礼/ }).click();
    const panel = page.getByRole('dialog', { name: '您的场地灵感' });
    await panel.waitFor();
    await panel.getByRole('list', { name: '推荐目的地' }).waitFor();
    expect(await panel.evaluate(el => getComputedStyle(el).animationName)).toContain('tag-sheet-rise');
    await panel.getByRole('button', { name: '关闭场地灵感' }).click();
    expect(await panel.evaluate(el => el.hasAttribute('data-closing'))).toBe(true);
    expect(await panel.evaluate(el => getComputedStyle(el).animationName)).toContain('tag-sheet-down');
    await panel.waitFor({ state: 'detached' });
  } finally { await page.close(); }
});

test('其余六个板块列表页采用深色场地模式并支持分组折叠与锚定', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  await page.route('**/api/design/listing/*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false, facets: [] }),
  }));
  try {
    for (const [section, banner, dataTab] of [
      ['wedding-team', '您最想请怎样的婚礼团队', '团队'],
      ['flowers', '您最想要怎样的婚礼花艺', '花艺'],
      ['dresses', '您最想要怎样的婚礼礼服', '礼服'],
      ['photography', '您最想留住怎样的婚礼瞬间', '摄影'],
      ['wine', '您最想为婚宴挑选什么酒', '酒水'],
      ['travel-photo', '您最想去哪里拍婚礼旅拍', '旅拍'],
    ]) {
      const response = await page.goto(sectionUrl(section), { waitUntil: 'domcontentloaded' });
      expect(response.status()).toBe(200);
      expect(await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(10, 10, 10)');
      await page.getByRole('button', { name: new RegExp(banner) }).waitFor();
      await page.getByRole('button', { name: '全部' }).waitFor();
      await waitHydrated(page);
      expect(await page.locator('main header').evaluate(el => getComputedStyle(el).position)).toBe('sticky');
      await page.getByRole('button', { name: dataTab, exact: true }).waitFor();
      await page.getByRole('heading', { level: 2, name: dataTab, exact: true }).waitFor();
      await page.getByRole('button', { name: '筛选', exact: true }).waitFor();
    }

    await page.goto(sectionUrl('wine'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    const countType = () => page.waitForFunction(
      () => document.querySelectorAll('ul[aria-label="酒款类型"] > li').length === 4,
      null,
      { timeout: 5000 },
    );
    const typeItems = page.locator('ul[aria-label="酒款类型"] > li');
    const regionItems = page.locator('ul[aria-label="产区"] > li');
    await countType();
    expect(await typeItems.count()).toBe(4);
    expect(await regionItems.count()).toBe(4);
    const typeSection = page.locator('section', { has: page.getByRole('heading', { level: 2, name: '酒款类型', exact: true }) });
    const regionSection = page.locator('section', { has: page.getByRole('heading', { level: 2, name: '产区', exact: true }) });
    await typeSection.getByRole('button', { name: '展开更多' }).click();
    await page.waitForFunction(() => document.querySelectorAll('ul[aria-label="酒款类型"] > li').length === 5);
    expect(await typeItems.count()).toBe(5);
    expect(await regionItems.count()).toBe(4);
    expect(await regionSection.getByRole('button', { name: '展开更多' }).count()).toBe(1);

    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForFunction(() => Math.round(document.querySelector('main header').getBoundingClientRect().top) === 0);
    const header = page.locator('main header');
    expect(Math.round((await header.boundingBox()).y)).toBe(0);
    const collapse = typeSection.getByRole('button', { name: '收起' });
    await collapse.scrollIntoViewIfNeeded();
    const beforeCollapse = await page.evaluate(() => window.scrollY);
    expect(beforeCollapse).toBeGreaterThan(400);
    await collapse.click();
    await countType();
    await page.waitForFunction(() => {
      const heading = [...document.querySelectorAll('h2')].find(el => el.textContent === '酒款类型');
      const rect = heading?.getBoundingClientRect();
      return !!rect && rect.top >= 56 && rect.top <= 120;
    }, null, { timeout: 5000 });
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(beforeCollapse);
    expect(await typeItems.count()).toBe(4);
    expect(await regionItems.count()).toBe(4);

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: '酒款类型', exact: true }).click();
    await page.getByRole('heading', { level: 2, name: '酒款类型', exact: true }).waitFor();
    expect(await page.getByRole('button', { name: '筛选', exact: true }).count()).toBe(0);
    await page.getByRole('button', { name: '酒水', exact: true }).click();
    await page.getByRole('heading', { level: 2, name: '酒水', exact: true }).waitFor();
    await page.getByRole('button', { name: '筛选', exact: true }).waitFor();
  } finally { await page.close(); }
});

test('非场地板块的数据分组通过目录列表接口分页加载并支持筛选与搜索', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const items = Array.from({ length: 30 }, (_, index) => {
    const luxury = index % 3 !== 0;
    return {
      slug: 'team-' + (index + 1),
      name: (luxury ? '奢华' : '极光') + '婚礼团队 ' + (index + 1),
      nameEn: 'Team ' + (index + 1),
      country: '意大利',
      feature: luxury ? '奢华婚礼' : '极光婚礼',
      tagline: '专业婚礼策划服务',
      cover: 'https://europewedding.cn/uploads/sample.jpg',
    };
  });
  const facets = [
    { key: 'specialty', title: '专长', english: 'Specialty', options: [
      { value: 'luxury', label: '奢华婚礼', count: 20 },
      { value: 'aurora', label: '极光婚礼', count: 10 },
    ] },
    { key: 'country', title: '国家', english: 'Country', options: [
      { value: 'italy', label: '意大利', count: 30 },
    ] },
  ];
  const requests = [];
  await page.route('**/api/design/listing/wedding-team*', async route => {
    const url = new URL(route.request().url());
    const pageNo = Number(url.searchParams.get('page') || '1');
    const pageSize = Number(url.searchParams.get('pageSize') || '20');
    const q = url.searchParams.get('q') || '';
    const specialties = url.searchParams.getAll('specialty');
    const countries = url.searchParams.getAll('country');
    requests.push({ page: pageNo, pageSize, q, specialties, countries });
    let matched = items.filter(item =>
      (!specialties.length || (specialties.includes('luxury') && item.feature === '奢华婚礼')
        || (specialties.includes('aurora') && item.feature === '极光婚礼'))
      && (!countries.length || countries.includes('italy')));
    if (q) matched = matched.filter(item => item.name.includes(q) || item.feature.includes(q));
    const start = (pageNo - 1) * pageSize;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        items: matched.slice(start, start + pageSize), page: pageNo, pageSize,
        total: matched.length, hasMore: start + pageSize < matched.length, facets,
      }),
    });
  });
  try {
    await page.goto(sectionUrl('wedding-team'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: '团队', exact: true }).click();
    await page.getByRole('heading', { level: 2, name: '团队', exact: true }).waitFor();
    const list = page.locator('ul[aria-label="团队"]');
    await list.getByRole('link', { name: /奢华婚礼团队 2/ }).waitFor();
    const first = list.locator('li a').first();
    expect(await first.innerText()).toContain('婚礼团队 1');
    expect(await first.innerText()).not.toContain('专业婚礼策划服务');
    expect(requests.some(request => request.page === 1 && request.pageSize === 20 && request.q === '')).toBe(true);
    const rendered = await list.locator('li a').count();
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(20);

    const second = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/api/design/listing/wedding-team') && url.searchParams.get('page') === '2';
    });
    await page.evaluate(() => window.scrollTo(0, 1600));
    await second;
    expect(requests.some(request => request.page === 2)).toBe(true);

    const filterButton = page.getByRole('button', { name: '筛选', exact: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await filterButton.click();
    const dialog = page.getByRole('dialog', { name: '筛选' });
    await dialog.waitFor();
    expect(await dialog.getByRole('heading', { name: '国家', exact: true }).count()).toBe(0);
    expect(await dialog.getByRole('button', { name: /^意大利/ }).count()).toBe(0);
    const luxuryResponse = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/api/design/listing/wedding-team')
        && url.searchParams.getAll('specialty').includes('luxury') && url.searchParams.get('page') === '1';
    });
    await dialog.getByRole('button', { name: /^奢华婚礼/ }).click();
    await luxuryResponse;
    await dialog.getByRole('button', { name: '查看 20 项结果' }).waitFor();
    expect(requests.some(request => request.page === 1 && request.specialties.includes('luxury'))).toBe(true);
    expect(requests.some(request => request.countries.length > 0)).toBe(false);
    await dialog.getByRole('button', { name: '查看 20 项结果' }).click();
    await dialog.waitFor({ state: 'detached' });
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    expect((await filterButton.locator('[data-filter-badge]').innerText()).trim()).toBe('1');

    await filterButton.click();
    const reopened = page.getByRole('dialog', { name: '筛选' });
    await reopened.waitFor();
    const clearedResponse = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/api/design/listing/wedding-team')
        && url.searchParams.getAll('specialty').length === 0 && url.searchParams.getAll('country').length === 0
        && url.searchParams.get('page') === '1';
    });
    await reopened.getByRole('button', { name: '清除全部' }).click();
    await clearedResponse;
    await reopened.getByRole('button', { name: '查看 30 项结果' }).waitFor();
    await page.keyboard.press('Escape');
    await reopened.waitFor({ state: 'detached' });
    expect(await filterButton.locator('[data-filter-badge]').count()).toBe(0);

    const searched = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/api/design/listing/wedding-team') && url.searchParams.get('q') === '极光';
    });
    await page.getByRole('button', { name: '搜索类别' }).click();
    await page.getByRole('searchbox', { name: '搜索类别' }).fill('极光');
    await searched;
    await page.evaluate(() => window.scrollTo(0, 0));
    await list.getByRole('link', { name: '极光婚礼团队 1', exact: true }).waitFor();
    expect(requests.some(request => request.page === 1 && request.q === '极光')).toBe(true);
  } finally { await page.close(); }
});

test('团队卡片直达设计页，刷新后仍可查看团队详情并兼容旧工作台', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  const slug = 'sposiamovi';
  const name = '斯波夏莫薇';
  const item = {
    slug, name, nameEn: 'SposiamoVi', country: '意大利', feature: '奢华目的地婚礼',
    tagline: '意大利奢华目的地婚礼策划', cover: 'https://europewedding.cn/uploads/sample.jpg',
  };
  const detail = {
    ...item, local: 'SposiamoVi', city: '米兰',
    description: '团队详情描述，专注目的地婚礼。',
    photos: ['https://europewedding.cn/uploads/gallery-1.jpg', 'https://europewedding.cn/uploads/gallery-2.jpg'],
    groups: [{ title: '服务范围', subtitle: 'Services', items: ['全意大利覆盖', '宾客管理'] }],
    address: '意大利米兰', map: 'https://www.google.com/maps/search/test', heading: '团队服务', source: 'crawled-wedding-teams',
  };
  await page.route('**/api/design/listing/wedding-team*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      items: [item], page: 1, pageSize: 20, total: 1, hasMore: false,
      facets: [{ key: 'specialty', title: '专长', english: 'Specialty', options: [{ value: 'luxury', label: '奢华婚礼', count: 1 }] }],
    }),
  }));
  await page.route('**/api/design/catalog/wedding-team/*', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify(detail),
  }));
  try {
    await page.goto(sectionUrl('wedding-team'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    await page.getByRole('button', { name: '团队', exact: true }).click();
    const list = page.locator('ul[aria-label="团队"]');
    const card = list.getByRole('link', { name: new RegExp(name) });
    await card.waitFor();
    await card.click();
    await page.waitForURL(server.url + '/design?category=wedding-team&venue=' + slug);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const scene = await verifyScene(page);
    await scene.getByRole('button', { name: '查看详情', exact: true }).click();
    const panel = page.getByRole('dialog', { name });
    await panel.waitFor();
    expect(await panel.evaluate(el => el.tagName)).toBe('DIALOG');
    expect(await panel.evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
    await panel.getByRole('heading', { level: 2, name, exact: true }).waitFor();
    await panel.getByText(detail.description, { exact: true }).waitFor();
    expect(await panel.locator('[data-carousel] img:not([aria-hidden=true])').count()).toBeGreaterThan(1);
    expect(await panel.innerText()).toContain('意大利 · SposiamoVi · 米兰 · 奢华目的地婚礼');
    await panel.getByRole('heading', { level: 3, name: '团队服务', exact: true }).waitFor();
    await panel.getByRole('heading', { level: 4, name: '服务范围', exact: true }).waitFor();
    await panel.getByRole('heading', { level: 3, name: '地点', exact: true }).waitFor();
    await panel.getByRole('heading', { level: 3, name: '图集', exact: true }).waitFor();
    expect(await panel.innerText()).not.toMatch(/€|价格/);
    const start = panel.getByRole('button', { name: '开始设计', exact: true });
    expect(await start.evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(0, 0, 0)');
    await start.click();
    await panel.waitFor({ state: 'detached' });
    await scene.getByRole('button', { name: '关闭场地设计' }).waitFor();
    await scene.getByRole('button', { name: '关闭场地设计' }).click();
    await verifySceneThenVisitArchive(page);
    await page.waitForFunction(() => new URL(location.href).searchParams.get('venue') === null);

    const designCard = page.locator('[data-card]');
    await designCard.first().waitFor();
    expect(await designCard.count()).toBe(1);
    expect(await designCard.first().innerText()).toContain(name);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.wedding-team')))).toEqual([slug]);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.wedding-team.order')))).toEqual(['venue:' + slug]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-card]').first().waitFor();
    expect(await page.locator('[data-card]').count()).toBe(1);
  } finally { await page.close(); }
}, 60000);

test('非场地板块横幅打开该板块灵感面板并使用默认图片带入设计框', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  await page.route('**/api/design/listing/flowers*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false, facets: [] }),
  }));
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  try {
    await page.goto(sectionUrl('flowers'), { waitUntil: 'domcontentloaded' });
    await waitHydrated(page);
    const banner = page.getByRole('button', { name: /您最想要怎样的婚礼花艺/ });
    await banner.waitFor();
    expect(await banner.getAttribute('aria-haspopup')).toBe('dialog');
    await banner.click();

    const panel = page.getByRole('dialog', { name: '您的花艺灵感' });
    await panel.waitFor();
    expect(await panel.evaluate(el => el.tagName)).toBe('DIALOG');
    const field = panel.getByRole('textbox', { name: '继续补充灵感' });
    expect(await field.getAttribute('placeholder')).toBe('您最想要怎样的婚礼花艺');
    const list = panel.getByRole('list', { name: '推荐目的地' });
    await list.waitFor();
    const cards = list.getByRole('button');
    expect(await cards.count()).toBe(6);
    await list.getByRole('button', { name: /^混合花束/ }).waitFor();
    const sources = await list.locator('img').evaluateAll(nodes => nodes.map(node => node.getAttribute('src')));
    expect(sources.every(src => src && src.startsWith(basePath + '/'))).toBe(true);
    expect(sources).toContain(basePath + '/home/hero/cover-floral.jpg');
    await cards.evaluateAll(nodes => Promise.all(nodes.flatMap(node => node.getAnimations().map(animation => animation.finished))));
    await list.getByRole('button', { name: /^混合花束/ }).click();
    const idea = panel.getByRole('button', { name: '混合花束', exact: true });
    await idea.waitFor();
    expect(await idea.locator('img').getAttribute('src')).toBe(basePath + '/home/hero/cover-floral.jpg');
    expect(await panel.getByRole('button', { name: /^混合花束/ }).count()).toBe(1);
    await panel.getByRole('button', { name: '加入编排', exact: true }).click();
    await page.waitForURL(/\/design\?category=flowers/, { waitUntil: 'domcontentloaded' });
    await verifySceneThenVisitArchive(page);
    const designCard = page.locator('[data-card]');
    await designCard.first().waitFor();
    expect(await designCard.first().innerText()).toContain('混合花束');
    expect(await designCard.first().locator('img').getAttribute('src')).toBe(basePath + '/home/hero/cover-floral.jpg');
    const plan = JSON.parse(await page.evaluate(() => localStorage.getItem('verra.design.catalog.flowers.plan')));
    expect(plan.flat()).toContain('混合花束');
  } finally { await page.close(); }
}, 60000);

test('列表页响应式布局不产生横向溢出', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(sectionUrl('venue'), { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { level: 2, name: '类型', exact: true }).waitFor();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  } finally { await page.close(); }
});


test("虚拟列表随视口宽度重新排列", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const items = Array.from({ length: 12 }, (_, i) => ({ slug: `team-${i}`, name: `Team ${i}`, nameEn: `Team ${i}`, country: "Italy", feature: "Wedding", tagline: "", cover: "https://europewedding.cn/uploads/sample.jpg" }));
  await page.route("**/api/design/listing/wedding-team*", route => route.fulfill({ json: { items, page: 1, pageSize: 20, total: items.length, hasMore: false, facets: [] } }));
  try {
    await page.goto(sectionUrl("wedding-team"), { waitUntil: "domcontentloaded" });
    await waitHydrated(page);
    await page.getByRole("button", { name: "团队", exact: true }).click();
    const list = page.locator("ul[aria-label=团队]");
    await list.getByRole("link", { name: "Team 0" }).waitFor();
    for (const [width, columns] of [[1440, 4], [768, 3], [390, 2], [1440, 4]]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForFunction(expected => {
        const cards = [...document.querySelectorAll("ul[aria-label=团队] > li")].filter(el => el.querySelector("a"));
        if (cards.length <= expected) return false;
        return cards.slice(0, expected).every((el, i) => el.offsetTop === cards[0].offsetTop && (i === 0 || el.offsetLeft >= cards[i - 1].offsetLeft + cards[i - 1].offsetWidth)) && cards[expected].offsetTop > cards[0].offsetTop;
      }, columns, { timeout: 5000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  } finally { await page.close(); }
});

test('灵感空态示例按板块定制，场地板块不再显示礼服示例', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  try {
    for (const [section, banner, examples] of [
      ['venue', /您最想去哪办婚礼/, '试试更短的关键词，比如「城堡」或「湖畔」。'],
      ['dresses', /您最想要怎样的婚礼礼服/, '试试更短的关键词，比如「蕾丝」或「长拖尾」。'],
    ]) {
      await page.goto(sectionUrl(section), { waitUntil: 'domcontentloaded' });
      await waitHydrated(page);
      await page.getByRole('button', { name: banner }).click();
      await page.getByLabel('继续补充灵感').fill('觉得可以吗');
      await page.getByRole('button', { name: '发送', exact: true }).click();
      await page.getByText(examples, { exact: true }).waitFor();
      if (section === 'venue') expect(await page.getByText(/蕾丝/).count()).toBe(0);
      await page.getByRole('button', { name: /关闭.*灵感/ }).click();
    }
  } finally { await page.close(); }
});


test('设计页返回列表恢复搜索、筛选、分组与浏览位置，刷新不丢来源',async()=>{
  const page=await browser.newPage({viewport:{width:390,height:805},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  try {
    await page.route('**/api/design/destinations*',route=>{
      const pageNo=Number(new URL(route.request().url()).searchParams.get('page'));
      const items=Array.from({length:20},(_,i)=>{
        const id=(pageNo-1)*20+i+1;
        return {name:'庭院 '+id,slug:'garden-'+id,cover:'/home/styles/castle.jpg'};
      });
      return route.fulfill({json:{items,page:pageNo,pageSize:20,total:40,hasMore:pageNo<2,facets:{venueTypes:[{value:'城堡',count:40}]}}});
    });
    await page.goto(sectionUrl('venue'));
    await waitHydrated(page);
    await page.getByRole('button',{name:'场地',exact:true}).click();
    await page.getByRole('button',{name:'搜索类别'}).click();
    const input=page.getByRole('searchbox');
    await input.fill('庭院');
    await page.getByRole('button',{name:'筛选',exact:true}).click();
    const filter=page.getByRole('dialog');
    await filter.getByRole('button',{name:/^城堡/}).click();
    await filter.getByRole('button',{name:/查看 40/}).click();
    await page.waitForFunction(()=>document.querySelector('ul[aria-label="场地"]').offsetHeight>4000);
    await page.evaluate(()=>window.scrollTo(0,2660));
    const card=page.getByRole('link',{name:'庭院 25',exact:true});
    await card.waitFor();
    const prev=await page.evaluate(()=>scrollY);
    await card.click();
    await page.waitForURL(/design\?.*garden-25/);
    await page.frameLocator('iframe').getByRole('button',{name:'返回列表'}).waitFor();
    await page.reload();
    await page.frameLocator('iframe').getByRole('button',{name:'返回列表'}).click();
    await page.waitForURL(sectionUrl('venue'));
    await card.waitFor();
    expect(await input.inputValue()).toBe('庭院');
    expect(await page.locator('[data-filter-badge]').innerText()).toBe('1');
    expect(await page.getByRole('button',{name:'场地',exact:true}).getAttribute('aria-pressed')).toBe('true');
    expect(Math.abs(await page.evaluate(()=>scrollY)-prev)).toBeLessThan(6);
  } finally {await page.close();}
},30000);
