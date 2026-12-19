import { afterAll, beforeAll, expect, test } from '@jest/globals';
import { chromium } from 'playwright-core';
import { startNextServer } from './support/next-server.cjs';

let server;
let browser;
beforeAll(async () => {
  server = await startNextServer();
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
});
afterAll(async () => {
  await browser?.close();
  await server?.close();
});

async function recordAnchorNavigation(page, link, target, activate) {
  const initialY = await page.evaluate(() => scrollY);
  await page.evaluate(() => {
    window.scrollSamples = [];
    addEventListener('scroll', () => window.scrollSamples.push(scrollY));
  });
  await activate(link);
  // A second keyboard action during the last frame can interrupt scroll snapping.
  await page.waitForFunction(selector => {
    const top = document.querySelector(selector)?.getBoundingClientRect().top;
    const stable = Math.abs(top) <= 1 && window.previousTop === top;
    window.previousTop = top;
    return stable && location.hash === selector;
  }, target, { timeout: 3000 });
  const result = await page.evaluate(() => ({
    finalY: scrollY, samples: window.scrollSamples, hash: location.hash,
  }));
  const low = Math.min(initialY, result.finalY);
  const high = Math.max(initialY, result.finalY);
  return { ...result, intermediate: result.samples.filter(y => y > low + 1 && y < high - 1) };
}

test.each([
  ['窄屏', { width: 390, height: 852 }, link => link.click()],
  ['宽屏键盘', { width: 1440, height: 960 }, link => link.press('Enter')],
])('SCR-01 %s 锚点双向平滑滚动并整屏对齐', async (_name, viewport, activate) => {
  const page = await browser.newPage({ viewport, reducedMotion: 'no-preference' });
  try {
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    const down = await recordAnchorNavigation(page, page.getByRole('link', { name: '探索婚礼团队' }), '#wedding-team', activate);
    const up = await recordAnchorNavigation(page, page.getByRole('link', { name: '返回首页顶部' }), '#home', activate);
    expect(down.hash).toBe('#wedding-team');
    expect(up.hash).toBe('#home');
    expect(down.intermediate.length).toBeGreaterThan(0);
    expect(up.intermediate.length).toBeGreaterThan(0);
  } finally {
    await page.close();
  }
});

test('SCR-02 减少动态效果时直接定位到第二屏', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 852 }, reducedMotion: 'reduce' });
  try {
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    const down = await recordAnchorNavigation(page, page.getByRole('link', { name: '探索婚礼团队' }), '#wedding-team', link => link.click());
    expect(down.hash).toBe('#wedding-team');
    expect(down.intermediate).toEqual([]);
  } finally {
    await page.close();
  }
});

test('横滑末尾卡可由键盘聚焦并进入目录', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    const track = page.getByRole('list', { name: '婚礼场地风格' }).first();
    expect(await track.getByRole('link').count()).toBe(4);
    await track.getByRole('link').nth(2).focus();
    await page.keyboard.press('Tab');
    const last = track.getByRole('link').last();
    expect(await last.evaluate(n => document.activeElement === n)).toBe(true);
    await page.waitForFunction(() => document.activeElement.getBoundingClientRect().right <= innerWidth);
    if (process.env.STYLE_SHOTS) await page.screenshot({ path: process.env.STYLE_SHOTS + '/home-end.png' });
    await page.keyboard.press('Enter');
    await page.waitForURL(server.url + '/listing?category=venue');
  } finally { await page.close(); }
});

test('触屏向左滑动展示完整末尾卡，轻触进入目录', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    const track = page.getByRole('list', { name: '婚礼场地风格' }).first();
    const box = await track.boundingBox();
    const client = await page.context().newCDPSession(page);
    const touch = (type, x) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: x ? [{ x, y: box.y + box.height / 2 }] : [],
    });
    await touch('touchStart', 350);
    for (let x = 320; x >= 20; x -= 30) await touch('touchMove', x);
    await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('ul li:last-child').getBoundingClientRect().right <= innerWidth - 23,
      null, { timeout: 3000 });
    await track.getByRole('link').last().tap();
    await page.waitForURL(server.url + '/listing?category=venue', { waitUntil: 'commit' });
  } finally { await page.close(); }
});
