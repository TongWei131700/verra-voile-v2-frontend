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

test('风格目录直达、响应式布局和场地导航', async () => {
  const page = await browser.newPage();
  try {
    const url = server.url + '/styles';
    expect((await page.goto(url, { waitUntil: 'domcontentloaded' })).status()).toBe(200);
    expect((await page.reload({ waitUntil: 'domcontentloaded' })).status()).toBe(200);
    expect(await page.title()).toBe('婚礼场地风格 | 欧婚纪');
    expect(await page.getByText('筹备中').count()).toBe(0);
    expect(await page.getByRole('link').count()).toBe(7);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const rows = await page.locator('main img').evaluateAll(images => images.map(i => i.getBoundingClientRect().top));
      expect(new Set(rows).size).toBe(width < 900 ? 3 : 2);
      if (process.env.STYLE_SHOTS) {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width, height });
        await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
        await page.screenshot({ type: 'jpeg', quality: 92, path: process.env.STYLE_SHOTS + '/styles-' + width + '.jpg' });
      }
    }
    for (const [name, slug] of [['城堡','castle'], ['森林','forest'], ['海岸','coast']]) {
      const link = page.getByRole('link', { name: new RegExp(name) });
      expect(await link.count()).toBe(1);
      await link.click();
      await page.waitForURL(server.url + '/listing?style=' + slug, { waitUntil: 'commit' });
      await page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
      await page.goBack({ waitUntil: 'commit' });
      await page.waitForURL(url, { waitUntil: 'commit' });
    }
    await page.getByRole('link', { name: '返回首页' }).click();
    await page.locator('main#home').waitFor({ timeout: 4000 });
    const destination = new URL(page.url());
    expect(destination.pathname.replace(/\/$/, '')).toBe(new URL(server.url).pathname.replace(/\/$/, ''));
    expect(destination.hash).toBe('#home');
  } finally { await page.close(); }
});
