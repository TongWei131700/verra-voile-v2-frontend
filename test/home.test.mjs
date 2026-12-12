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

test('首页用第二份场地首屏模拟下一屏', () => {
  assert.match(homepage, /<main[^>]+id="home"/);
  assert.match(homepage, /<h1[^>]*>设计婚礼场地<\/h1>/);
  assert.match(homepage, /<section[^>]+id="venue-preview"/);
  assert.match(homepage, /<h2[^>]*>设计婚礼场地<\/h2>/);
  assert.match(homepage, /href="#venue-preview"/);
  assert.match(homepage, /href="#home"/);
  assert.equal((homepage.match(/aria-label="婚礼场地风格"/g) ?? []).length, 2);
  assert.ok(!homepage.includes('目的地推荐'));
  assert.ok(!homepage.includes('拉费庄园'));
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
  for (const path of ['/styles', '/styles/castle/venue-1', '/my-wedding']) {
    assert.ok(!homepage.includes(`href="${basePath}${path}`), path);
    assert.equal((await fetch(origin + basePath + path)).status, 404, path);
  }
});

test('Figma 首页图片由本站提供', async () => {
  const paths = ['/home/hero/rome.jpg', '/home/styles/meadow.jpg', '/home/styles/chapel.jpg', '/home/styles/castle.jpg'];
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
  const image = basePath + '/_next/image?url=' + encodeURIComponent(basePath + '/home/hero/rome.jpg') + '&w=640&q=75';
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

test('首页两个风格区的六张卡片都链接到商品列表', () => {
  const links = [...homepage.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    .filter(([, href]) => new URL(href, origin).pathname === basePath + '/listing');
  assert.equal(links.length, 6);
  assert.equal(links.filter(([, href]) => href === basePath + '/listing?style=castle').length, 2);
  for (const name of ['草原', '教堂', '城堡']) {
    assert.equal(links.filter(([, , card]) => card.includes(name)).length, 2);
  }
});

test('订单汇总使用静态数据并在同一明细单元格内呈现多个子项', async () => {
  const response = await fetch(origin + basePath + '/order');
  assert.equal(response.status, 200, output);
  const page = await response.text();
  assert.match(page, /<h1[^>]*>设计表汇总<\/h1>/);
  assert.equal((page.match(/<table\b/g) ?? []).length, 2);
  const packageRow = page.match(/<tr\b[^>]*><th\b[^>]*>拍摄套餐<\/th><td\b[^>]*>(.*?)<\/td><\/tr>/s);
  const items = [...(packageRow?.[1] ?? '').matchAll(/<li><div[^>]*><span>([^<]+)<\/span>/g)];
  assert.deepEqual(items.map(item => item[1]), ['活动纪实', '单机位']);
  assert.equal((page.match(/aria-label="修改/g) ?? []).length, 9);
  assert.ok(page.includes('¥8,400.00'));
  assert.match(page, /aria-label="返回首页"/);
  for (const asset of ['back', 'confirmed', 'venue', 'photography']) {
    const path = basePath + '/order/' + asset + '.svg';
    assert.ok(page.includes(path), path);
    const icon = await fetch(origin + path);
    assert.equal(icon.status, 200, path);
    assert.match(await icon.text(), /<svg\b/);
  }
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
    await page.getByRole('link', { name: '修改单机位', exact: true }).click();
    await page.waitForURL(ota + '?edit=2.4%3A46#configuration');
    const target = page.getByRole('checkbox', { name: '拍摄机位与航拍', exact: true });
    await target.waitFor();
    assert.equal(await target.evaluate(node => node === document.activeElement), true);
    assert.equal(await page.getByRole('checkbox', { name: '服务人员配置', exact: true }).isChecked(), true);
  } finally {
    await browser.close();
  }
});
