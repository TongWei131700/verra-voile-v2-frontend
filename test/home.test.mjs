import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

let server;
let origin;
let homepage;
let output = '';

before(async () => {
  origin = process.env.VERRA_SMOKE_ORIGIN;
  if (!origin) {
    const probe = createServer();
    probe.listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const { port } = probe.address();
    await new Promise((resolve, reject) => {
      probe.close(error => error ? reject(error) : resolve());
    });

    origin = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [
      'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port),
    ]);
    for (const stream of [server.stdout, server.stderr]) {
      stream.on('data', chunk => { output += chunk; });
    }
  }

  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server && server.exitCode !== null) break;
    const response = await fetch(origin + basePath + '/', { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response) {
      assert.equal(response.status, 200);
      homepage = await response.text();
      return;
    }
    await delay(100);
  }
  assert.fail(`Next.js did not start.\n${output}`);
});

after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'close');
    server.kill();
    await closed;
  }
});

test('首页按官网顺序展示七个分类，场地卡只出现一次', () => {
  assert.deepEqual(Array.from(homepage.matchAll(/<h[12]\b[^>]*>([^<]+)<\/h[12]>/g), m => m[1]),
    ['设计场地', '设计婚礼团队', '设计婚礼花艺', '设计礼服', '设计摄影', '设计酒水宴席', '设计目的地旅拍']);
  assert.equal((homepage.match(/aria-label="婚礼场地风格"/g) ?? []).length, 1);
  for (const id of ['wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']) {
    assert.ok(homepage.includes(`href="#${id}"`));
  }
  for (const category of ['venue', 'wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']) {
    assert.ok(homepage.includes(`href="${basePath}/listing?category=${category}"`), category);
  }
  assert.match(homepage, /href="#home"/);
});

test('首页启用纵向整屏吸附', async () => {
  const urls = [...homepage.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, href]) => href);
  const sheets = await Promise.all(urls.map(async href => (await fetch(origin + href)).text()));
  const css = sheets.join(' ');
  assert.match(css, /html:has\(#home\)\s*\{[^}]*scroll-snap-type:\s*y mandatory/);
  assert.match(css, /scroll-snap-stop:\s*always/);
});

test('首页保留风格卡片，已清理的页面没有导航入口', async () => {
  for (const name of ['草原', '教堂', '城堡']) {
    assert.ok(homepage.includes(name), name);
  }
  for (const path of ['/styles', '/categories/venue', '/styles/castle/venue-1', '/my-wedding']) {
    assert.ok(!homepage.includes(`href="${basePath}${path}`), path);
    assert.equal((await fetch(origin + basePath + path)).status, 404, path);
  }
  const legacy = await fetch(origin + basePath + '/listing?style=castle');
  assert.equal(legacy.status, 200);
  assert.ok(legacy.url.endsWith(basePath + '/listing?category=venue'), legacy.url);
});

test('Figma 首页图片由本站提供', async () => {
  const paths = ['/home/hero/cover-destination.jpg', '/home/styles/meadow.jpg', '/home/styles/chapel.jpg', '/home/styles/castle.jpg'];
  for (const path of paths) {
    assert.ok(homepage.includes(encodeURIComponent(basePath + path)), path);
    const response = await fetch(origin + basePath + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /^image\//);
    assert.ok((await response.arrayBuffer()).byteLength > 0, path);
  }
});

test('构建样式和图片优化请求使用应用路径', async () => {
  const css = homepage.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1];
  assert.ok(css?.startsWith(basePath + '/_next/static/'));
  assert.equal((await fetch(origin + css)).status, 200);
  const image = basePath + '/_next/image?url=' + encodeURIComponent(basePath + '/home/hero/cover-destination.jpg') + '&w=640&q=75';
  assert.equal((await fetch(origin + image)).status, 200);
});

test('首页首屏的风格卡与查看更多按目标跳转', () => {
  const links = [...homepage.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  for (const category of ['venue', 'wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']) {
    const more = links.filter(([, href, card]) => href === basePath + '/listing?category=' + category && card.includes('查看更多'));
    assert.equal(more.length, 2, category);
    assert.equal(more.filter(([, , card]) => card.includes('All Styles')).length, 1, category);
  }
  for (const [name, path, count] of [
    ['草原', '/design?category=venue&amp;style=meadow', 1], ['教堂', '/design?category=venue&amp;style=chapel', 1], ['城堡', '/design?category=venue&amp;style=castle', 1],
  ]) {
    assert.equal(links.filter(([, href, card]) => href === basePath + path && card.includes(name)).length, count, name);
  }
});

test('订单汇总的初始页面显示设计表标题', async () => {
  const response = await fetch(origin + basePath + '/order');
  assert.equal(response.status, 200, output);
  const page = await response.text();
  assert.match(page, /<h1[^>]*>设计表汇总<\/h1>/);
  assert.match(page, /aria-label="返回首页"/);
  assert.ok(page.includes(basePath + '/order/back.svg'));
  assert.doesNotMatch(page, /¥8,400.00/);
});

test('容器镜像支持保存 OTA 配置后从订单逐项返回', { skip: !process.env.VERRA_SMOKE_ORIGIN }, async () => {
  if (process.env.GITHUB_SHA) {
    const version = await fetch(origin + basePath + '/deploy-version.json');
    assert.equal(version.status, 200);
    assert.equal((await version.json()).sha, process.env.GITHUB_SHA);
  }
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5000);
    const slug = 'chateau-de-la-pascalette';
    const ota = origin + basePath + '/ota/' + slug;
    await page.goto(ota);
    await page.getByRole('checkbox', { name: '服务人员配置', exact: true }).check();
    await page.getByRole('button', { name: '保存配置', exact: true }).click();
    await page.waitForURL(origin + basePath + '/order?venue=' + slug);
    await page.getByRole('link', { name: '修改服务人员配置', exact: true }).click();
    await page.waitForURL(ota + '?edit=1.2%3A3#configuration');
    const target = page.getByRole('checkbox', { name: '服务人员配置', exact: true });
    await target.waitFor();
    assert.equal(await target.evaluate(node => node === document.activeElement), true);
    assert.equal(await page.getByRole('checkbox', { name: '服务人员配置', exact: true }).isChecked(), true);
  } finally {
    await browser.close();
  }
});

test('提炼婚礼想法时区分明确需求、否定和延伸灵感', async () => {
  const send = input => fetch(origin + basePath + '/api/design/extract-tags', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input }),
  });
  const response = await send('瑞士的草原上，白色鲜花和落日仪式，不要香槟塔，白色鲜花');
  assert.equal(response.status, 200);
  const { tags, suggestions } = await response.json();
  assert.deepEqual(tags, ['瑞士草原', '白色鲜花', '落日仪式']);
  assert.ok(![...tags, ...suggestions].includes('香槟塔'));
  assert.equal((await send(' ')).status, 400);
});

test('目的地接口分页返回原站场地数据并支持搜索与筛选', async () => {
  const path = origin + basePath + '/api/design/destinations';
  const first = await (await fetch(path + '?page=1&pageSize=5')).json();
  assert.equal(first.items.length, 5);
  assert.ok(first.total > 5);
  assert.equal(first.hasMore, true);
  assert.ok(first.facets.countries.length > 0);
  assert.ok(first.facets.venueTypes.length > 0);
  assert.equal(first.facets.countries.reduce((sum, option) => sum + option.count, 0) >= 5, true);
  for (const item of first.items) {
    assert.ok(item.slug && item.name && item.cover && item.country);
    assert.ok(item.cover.startsWith('https://europewedding.cn/uploads/'));
    assert.equal(item.source, 'https://europewedding.cn/destinations/' + item.slug);
  }
  const second = await (await fetch(path + '?page=2&pageSize=5')).json();
  assert.equal(new Set([...first.items, ...second.items].map(item => item.slug)).size, 10);
  const last = await (await fetch(path + '?page=' + Math.ceil(first.total / 5) + '&pageSize=5')).json();
  assert.equal(last.hasMore, false);
  assert.ok(last.items.length >= 1);
  const search = await (await fetch(path + '?page=1&pageSize=20&q=' + encodeURIComponent('城堡'))).json();
  assert.ok(search.total > 0);
  assert.ok(search.total < first.total);
  assert.ok(search.items.every(item => JSON.stringify(item).includes('城堡')));
  const country = first.facets.countries[0].value;
  const filtered = await (await fetch(path + '?page=1&pageSize=40&country=' + encodeURIComponent(country))).json();
  assert.ok(filtered.total > 0);
  assert.ok(filtered.total <= first.total);
  assert.ok(filtered.items.every(item => item.country === country));
  const venueType = first.facets.venueTypes[0].value;
  const typed = await (await fetch(path + '?page=1&pageSize=40&venueType=' + encodeURIComponent(venueType))).json();
  assert.ok(typed.total > 0);
  assert.ok(typed.items.every(item => item.venueTypes.includes(venueType)));
  const combined = await (await fetch(path + '?page=1&pageSize=40&country=' + encodeURIComponent(country) + '&venueType=' + encodeURIComponent(venueType))).json();
  assert.ok(combined.items.every(item => item.country === country && item.venueTypes.includes(venueType)));
  assert.ok(combined.total <= filtered.total && combined.total <= typed.total);
  for (const query of ['page=0', 'page=abc', 'pageSize=0', 'pageSize=41', 'country=' + 'x'.repeat(61), 'venueType=' + 'x'.repeat(61)]) {
    assert.equal((await fetch(path + '?' + query)).status, 400, query);
  }
});

test('板块目录接口分页返回原站数据并支持搜索、筛选与详情', async () => {
  const path = origin + basePath + '/api/design/listing/wedding-team';
  const first = await (await fetch(path + '?page=1&pageSize=5')).json();
  assert.equal(first.items.length, 5);
  assert.ok(first.total > 5);
  assert.equal(first.hasMore, true);
  assert.equal(first.page, 1);
  assert.equal(first.pageSize, 5);
  assert.ok(Array.isArray(first.facets));
  assert.equal(first.facets[0].key, 'specialty');
  assert.equal(first.facets.some(group => group.key === 'country'), false);
  assert.ok(first.facets[0].options.length > 0);
  for (const item of first.items) {
    assert.ok(item.slug && item.name && item.cover);
    assert.ok(item.cover.startsWith('https://europewedding.cn/uploads/'));
    assert.equal(typeof item.nameEn, 'string');
    assert.equal(typeof item.country, 'string');
    assert.equal(typeof item.feature, 'string');
    assert.equal(typeof item.tagline, 'string');
  }
  const facet = first.facets[0].options[0];
  assert.ok(facet.value && facet.label && facet.count > 0);
  const second = await (await fetch(path + '?page=2&pageSize=5')).json();
  assert.equal(new Set([...first.items, ...second.items].map(item => item.slug)).size, 10);
  const last = await (await fetch(path + '?page=' + Math.ceil(first.total / 5) + '&pageSize=5')).json();
  assert.equal(last.hasMore, false);
  assert.ok(last.items.length >= 1);
  const filtered = await (await fetch(path + '?page=1&pageSize=40&specialty=' + encodeURIComponent(facet.value))).json();
  assert.equal(filtered.total, facet.count);
  assert.ok(filtered.items.length > 0);
  const search = await (await fetch(path + '?page=1&pageSize=20&q=' + encodeURIComponent(first.items[0].name))).json();
  assert.ok(search.total > 0);
  assert.ok(search.items.some(item => item.slug === first.items[0].slug));
  const detailPath = origin + basePath + '/api/design/catalog/wedding-team/' + encodeURIComponent(first.items[0].slug);
  const detailResponse = await fetch(detailPath);
  assert.equal(detailResponse.status, 200);
  const detail = await detailResponse.json();
  assert.equal(detail.name, first.items[0].name);
  assert.ok(detail.photos.length > 0);

  const wine = await (await fetch(origin + basePath + '/api/design/listing/wine?page=1&pageSize=3')).json();
  assert.equal(wine.items.length, 3);
  assert.deepEqual(wine.facets.map(group => group.key), ['type', 'region', 'vintage']);

  for (const query of [
    'page=0', 'page=abc', 'pageSize=41', 'q=' + 'x'.repeat(101), 'specialty=' + 'x'.repeat(61),
    Array.from({ length: 31 }, (_, index) => 'specialty=v' + index).join('&'),
  ]) {
    assert.equal((await fetch(path + '?' + query)).status, 400, query);
  }
  assert.equal((await fetch(origin + basePath + '/api/design/listing/unknown')).status, 404);
  assert.equal((await fetch(origin + basePath + '/api/design/listing/venue')).status, 404);
});

test('教堂目录分批返回不同场地，支持跨页搜索与多国筛选', async () => {
  const page = async query => (await fetch(origin + basePath + '/api/design/chapels?' + query)).json();
  const first = await page('');
  assert.equal(first.items.length, 6);
  assert.ok(first.total > first.items.length);
  const second = await page('page=2');
  assert.equal(new Set([...first.items, ...second.items].map(x => x.id)).size, 12);
  assert.equal((await page('q=' + second.items[0].id)).items[0].id, second.items[0].id);
  const matches = await page('country=瑞士&feature=城堡教堂&feature=私人教堂');
  assert.deepEqual(matches.items.map(item => item.id), ['schloss-spiez']);
  const filtered = await page('country=瑞士&country=荷兰');
  assert.deepEqual(new Set(filtered.items.map(x => x.country)), new Set(['瑞士','荷兰']));
});

test('教堂详情按需返回相册和整处场地容量', async () => {
  const get = slug => fetch(origin + basePath + '/api/design/chapels/' + slug);
  const response = await get('schloss-spiez');
  assert.equal(response.status, 200);
  const detail = await response.json();
  const source = 'https://europewedding.cn';
  const { data } = await (await fetch(source + '/api/products/crawled-venues/schloss-spiez')).json();
  assert.equal(detail.description, data.description_cn);
  assert.deepEqual(detail.photos, [...new Set([data.cover_image, ...data.gallery_images].map(path => new URL(path, source).href))]);
  assert.equal(detail.capacity, 150);
  assert.equal(detail.price, 8000);
  assert.equal(detail.groups.length, 4);
  assert.equal((await get('missing')).status, 404);
});

test('原站目录可按不含重音的名字搜索，并保留原始详情标识', async () => {
  const path = origin + basePath + '/api/design/catalog/travel-photo';
  const {items} = await (await fetch(path + '?q=tromso-aurora')).json();
  assert.equal(items[0]?.id, 'tromsø-aurora');
  const detail = await (await fetch(path + '/' + encodeURIComponent(items[0].id))).json();
  assert.equal(detail.name, items[0].name);
  assert.ok(detail.photos.length > 0);
  assert.equal((await fetch(origin + basePath + '/api/design/catalog/not-a-module')).status, 404);
});
