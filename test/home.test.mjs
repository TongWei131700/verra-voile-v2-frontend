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
    assert.ok(homepage.includes(`href="${basePath}/design?category=${id}"`));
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
  for (const path of ['/styles/castle/venue-1', '/my-wedding']) {
    assert.ok(!homepage.includes(`href="${basePath}${path}`), path);
    assert.equal((await fetch(origin + basePath + path)).status, 404, path);
  }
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

test('商品列表默认显示八张城堡场地卡片及其首图', async () => {
  const response = await fetch(origin + basePath + '/listing');
  assert.equal(response.status, 200, output);
  const listing = await response.text();
  assert.match(listing, /<h1[^>]*>城堡<\/h1>/);
  assert.match(listing, /<header\b[^>]*>[\s\S]*?<img\b[^>]*src="https:\/\/www\.europewedding\.cn\/uploads\/crawled\/chateau-mcely\/cm-001\.jpg"/);
  assert.match(listing, /切换风格/);
  const backLink = listing.match(/<a\b[^>]*aria-label="返回首页"[^>]*>/)?.[0];
  assert.ok(backLink?.includes('href="' + (basePath || '/') + '"'));
  assert.ok(listing.includes('srcSet="' + basePath + '/listing/ai-sparkle.gif"'));
  const animation = await fetch(origin + basePath + '/listing/ai-sparkle.gif');
  assert.equal(animation.status, 200);
  assert.match(animation.headers.get('content-type'), /^image\/gif/);
  const cards = [...listing.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(([, card]) => card);
  assert.equal(cards.length, 8);
  for (const card of cards) {
    assert.ok(card.includes('href="' + basePath + '/ota"'));
    assert.match(card, />设计\s*<svg/);
    assert.match(card, /<h3\b[^>]*class="[^"]*text-left[^"]*"[^>]*>[^<]+<\/h3>[\s\S]*<a\b/);
    assert.doesNotMatch(card, /<p\b/);
  }
  assert.match(cards[0], /aria-label="设计克伦贝格城堡酒店"/);
  assert.match(cards.at(-1), /aria-label="设计特雷塞尔城堡"/);
  assert.match(cards[0], /schlosshotel-kronberg\/sk-001\.jpg/);
  for (const card of cards) {
    assert.match(card, /<img\b/);
    assert.ok(card.includes('src="https://www.europewedding.cn/uploads/crawled/'));
  }
  assert.doesNotMatch(listing, /[¥￥][0-9]/);
});

test('首页首屏的风格卡与查看更多按目标跳转', () => {
  const links = [...homepage.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  for (const [name, path, count] of [
    ['查看更多', '/styles', 2], ['All Styles', '/styles', 1],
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
