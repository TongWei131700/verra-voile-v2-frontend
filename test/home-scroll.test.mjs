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
  await page.waitForFunction(selector => {
    const target = document.querySelector(selector);
    return target && Math.abs(target.getBoundingClientRect().top) <= 1;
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
    const down = await recordAnchorNavigation(page, page.getByRole('link', { name: '探索更多婚礼场地' }), '#venue-preview', activate);
    const up = await recordAnchorNavigation(page, page.getByRole('link', { name: '返回首页顶部' }), '#home', activate);
    expect(down.hash).toBe('#venue-preview');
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
    const down = await recordAnchorNavigation(page, page.getByRole('link', { name: '探索更多婚礼场地' }), '#venue-preview', link => link.click());
    expect(down.hash).toBe('#venue-preview');
    expect(down.intermediate).toEqual([]);
  } finally {
    await page.close();
  }
});
