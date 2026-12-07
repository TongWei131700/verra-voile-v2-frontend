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

  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) break;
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

test('婚礼风格卡链接到可用入口', async () => {
  for (const href of ['/styles', '/styles?theme=meadow', '/styles?theme=castle']) {
    assert.ok(homepage.includes(`href="${basePath}${href}"`), href);
    assert.equal((await fetch(origin + basePath + href)).status, 200, href);
  }
  const chapelLink = homepage.match(/<a\b[^>]*>(?:(?!<\/a>).)*教堂(?:(?!<\/a>).)*<\/a>/s);
  assert.ok(chapelLink?.[0].includes(`href="${basePath}/styles"`));
});

test('我的婚礼保留返回首页的入口', async () => {
  const response = await fetch(origin + basePath + '/my-wedding');
  assert.equal(response.status, 200);
  assert.ok((await response.text()).includes(`href="${basePath || '/'}#home"`));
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
