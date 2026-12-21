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

test('手机首页下滑返回上一屏，纵向手势被拦截不触发页面刷新', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(4000);
  try {
    await page.goto(server.url + '/#5', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-current="true"][data-step="4"]').waitFor();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('overscroll-behavior-y').trim())).toBe('none');
    expect(await page.evaluate(() => {
      const target = document.querySelector('[data-current="true"]');
      const touch = new Touch({ identifier: 1, target, clientX: 195, clientY: 300 });
      const event = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [touch] });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    })).toBe(true);
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 30, y: 560 }] });
    for (const y of [600, 650, 700]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 30, y }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.locator('[data-current="true"][data-step="3"]').waitFor();
    await page.waitForFunction(() => location.hash === '#4');
  } finally { await page.close(); }
});

test('触屏首页拖动时星图连续跟随手指，翻屏后连线平滑过渡', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 712 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(4000);
  try {
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }));
    await page.goto(server.url + '/#1', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-sky][data-lite="true"]').waitFor();
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    const read = () => page.evaluate(() => ({
      d: document.querySelector('[data-sky] path').getAttribute('d'),
      photo: document.querySelector('[data-photo]').getAttribute('style'),
    }));
    const start = await read();
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 580 }] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: 500 }] });
    await page.waitForTimeout(80);
    const during = await read();
    expect(during.photo).not.toBe(start.photo);
    expect(during.d).not.toBe(start.d);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.locator('[data-current="true"][data-step="1"]').waitFor();
    const first = await read();
    await page.waitForTimeout(120);
    const second = await read();
    expect(second.d).not.toBe(first.d);
  } finally { await page.close(); }
});

test('触屏首页翻屏保留平滑入场动画，不再直接切换', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(4000);
  try {
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }));
    await page.goto(server.url + '/#2', { waitUntil: 'domcontentloaded' });
    const section = page.locator('[data-current="true"]');
    await section.waitFor();
    expect(await section.evaluate(el => getComputedStyle(el).animationName)).toContain('home-arrive');
    expect(await section.locator('li').first().evaluate(el => getComputedStyle(el).animationName)).toContain('home-reveal');
  } finally { await page.close(); }
});

test('首屏照片在轻量模式持续运动，减少动态效果时停下', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }));
    await page.route('**/api/home', route => route.fulfill({ json: {
      chapters: Array.from({ length: 7 }, (_, i) => ({
        category: String(i), title: '婚礼', cover: '/cover.jpg', cards: [], listing: '/', design: '/',
      })),
    } }));
    await page.goto(server.url + '/');
    const image = page.locator('[data-photo]:has(a) img');
    const moving = () => image.evaluate(el => el.getAnimations().some(a =>
      a.playState === 'running' && a.effect.getTiming().iterations === Infinity));
    const circlesMoving = () => page.locator('[data-photo]').evaluateAll(nodes =>
      nodes.filter(node => node.getAnimations().some(a => a.playState === 'running')).length);
    expect(await moving()).toBe(true);
    expect(await circlesMoving()).toBe(7);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await moving()).toBe(false);
    expect(await circlesMoving()).toBe(0);
  } finally { await page.close(); }
});

test('桌面静止期星图漂移逐帧更新，不隔帧 stutter', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // 明确选择桌面完整动画模式，避免 CI 的低核数触发轻量模式。
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 });
      Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    });
    await page.route('**/api/home', route => route.fulfill({ json: {
      chapters: Array.from({ length: 7 }, (_, i) => ({
        category: String(i), title: '婚礼', cover: '/cover.jpg', cards: [], listing: '/', design: '/',
      })),
    } }));
    await page.goto(server.url + '/#3');
    await page.locator('[data-photo="1"]').waitFor();
    await page.waitForTimeout(1200);
    expect(await page.locator('[data-sky]').getAttribute('data-lite')).toBe('false');
    const distinct = await page.evaluate(() => new Promise(resolve => {
      const photo = document.querySelector('[data-photo="1"]');
      const seen = new Set();
      let ticks = 0;
      const started = performance.now();
      const tick = () => {
        ticks++;
        seen.add(photo.style.transform);
        if (performance.now() - started < 1000) requestAnimationFrame(tick);
        else resolve({ ticks, distinct: seen.size });
      };
      requestAnimationFrame(tick);
    }));
    // 比例断言不依赖 runner 帧率：隔帧绘制≈0.5 必败；逐帧时漂移正弦峰值处相邻帧 px 串可能重复，阈值留余量。
    expect(distinct.ticks).toBeGreaterThan(10);
    expect(distinct.distinct).toBeGreaterThanOrEqual(distinct.ticks * 0.65);
  } finally { await page.close(); }
});

test('float 动画仅当前章运行，其余暂停保姿态（无类切换 snap 且低渲染负载）', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.route('**/api/home', route => route.fulfill({ json: {
      chapters: Array.from({ length: 7 }, (_, i) => ({
        category: String(i), title: '婚礼', cover: '/cover.jpg', cards: [], listing: '/', design: '/',
      })),
    } }));
    await page.goto(server.url + '/#3');
    await page.locator('[data-photo="1"]').waitFor();
    await page.waitForTimeout(600);
    const states = await page.evaluate(() => [...document.querySelectorAll('[data-photo] img')].map(el => ({
      category: el.closest('[data-photo]').dataset.photo,
      play: el.getAnimations().some(a => a.playState === 'running') ? 'running' : 'paused',
    })));
    expect(states.find(s => s.category === '1').play).toBe('running');
    expect(states.filter(s => s.category !== '1').every(s => s.play === 'paused')).toBe(true);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => [...document.querySelectorAll('[data-photo] img')].map(el => ({
      category: el.closest('[data-photo]').dataset.photo,
      play: el.getAnimations().some(a => a.playState === 'running') ? 'running' : 'paused',
    })));
    expect(after.find(s => s.category === '2').play).toBe('running');
    expect(after.filter(s => s.category !== '2').every(s => s.play === 'paused')).toBe(true);
  } finally { await page.close(); }
});
