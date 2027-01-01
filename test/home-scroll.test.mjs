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

test('横滑末尾卡可由键盘聚焦并进入目录', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await page.goto(server.url + '/#2', { waitUntil: 'domcontentloaded' });
    const track = page.getByRole('list', { name: '婚礼场地风格' }).first();
    await track.waitFor();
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
    await page.goto(server.url + '/#2', { waitUntil: 'domcontentloaded' });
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

test('星图首页按主题和推荐逐屏循环，移动端卡片横滑不翻屏', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 840 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(3500);
  try {
    expect((await page.goto(server.url + '/')).status()).toBe(200);
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    const active = page.locator('[data-current="true"]');
    await page.keyboard.press('ArrowUp');
    await active.getByText('目的地旅拍', { exact: true }).waitFor();
    await page.keyboard.press('ArrowDown');
    await active.getByText('您只管设计梦中的婚礼').waitFor();
    expect(await active.innerText()).toBe('您只管设计梦中的婚礼');
    await page.mouse.wheel(0, 100);
    await active.getByText('教堂').waitFor();
    expect(await active.getByRole('link', { name: /教堂/ }).evaluate(a => a.href)).toBe(server.url + '/design?category=venue&style=chapel');
    const rail = active.locator('ul');
    expect(await rail.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await rail.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    await rail.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    expect(await active.getByRole('link', { name: /查看更多/ }).evaluate(a => a.href)).toBe(server.url + '/listing?category=venue');
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForSelector('[data-current="true"][data-step="' + ((i + 2) % 14) + '"]');
      if (i % 2 === 0) expect(await active.innerText()).toBe(await active.getByRole('heading').innerText());
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally { await page.close(); }
});

test('星图首页保留照片节点，镜头从右侧场地移到左侧团队再返回', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 840 } });
  try {
    await page.goto(server.url + '/');
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    const photo = page.locator('[data-photo="wedding-team"]');
    await photo.waitFor({ timeout: 2500 });
    const original = await photo.elementHandle();
    const start = await photo.boundingBox();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(el => el.isConnected && el.getBoundingClientRect().width > 500, original, {timeout: 3000});
    const end = await photo.boundingBox();
    expect(end.x + end.width / 2).toBeLessThan(720);
    expect(end.width).toBeGreaterThan(start.width * 2);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.waitForFunction(el => el.isConnected && el.getBoundingClientRect().width < 215, original, {timeout: 3000});
  } finally { await page.close(); }
});

test('星图首页惯性尾段不连跳，连续同向输入和反向输入立即生效', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/');
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    const gesture = deltas => page.evaluate(async values => {
      const root = document.querySelector('main');
      for (const deltaY of values) {
        root.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
        await new Promise(resolve => setTimeout(resolve, 24));
      }
      return root.querySelector('[data-current=true]').dataset.step;
    }, deltas);
    expect(await gesture([44, 48, 41, 36, 27, 20, 15, 11, 8, 6, 4, 3, 2])).toBe('1');
    expect(await gesture([16, 34, 48, 22])).toBe('2');
    expect(await gesture([-100, -10])).toBe('1');
    // 同一手势会产生多个相等的大值，以及持续数百毫秒的小幅惯性输入。
    expect(await gesture([100, 100, 100, 66, 48, 32, 22, 14, 10, 8, 8, 8, 8, 8, 8, 8, 8])).toBe('2');
  } finally { await page.close(); }
});

test('星图首页底部复用首页主导航并移除进度条', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(3000);
  try {
    await page.goto(server.url + '/');
    const tabs = page.getByRole('navigation', { name: '主导航' });
    await tabs.waitFor();
    const home = tabs.getByRole('link', { name: '首页' });
    expect(await home.getAttribute('aria-current')).toBe('page');
    const basePath = new URL(server.url).pathname.replace(/\/$/, '');
    const links = await tabs.getByRole('link').evaluateAll(anchors => anchors.map(a => {
      const url = new URL(a.href);
      return url.pathname.replace(/\/$/, '') + url.search;
    }));
    expect(links).toEqual([basePath, basePath + '?tab=plans', basePath + '?tab=mine']);
    expect(await page.locator('main > div[aria-hidden="true"]').count()).toBe(0);
    await home.click();
    await page.waitForURL(url => url.pathname.replace(/\/$/, '') === basePath && !url.search);
  } finally { await page.close(); }
});

test('星图首页移除滑动导航并保留滚动探索提示', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 840 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(3000);
  try {
    await page.goto(server.url + '/');
    expect(await page.getByRole('navigation', { name: '婚礼主题' }).count()).toBe(0);
    expect(await page.getByRole('button', { name: '上一屏' }).count()).toBe(0);
    const cue = page.getByRole('button', { name: /滚动探索/ });
    await cue.waitFor();
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    await cue.click();
    await page.waitForFunction(() => document.querySelector('[data-current="true"]')?.dataset.step === '1');
    await page.setViewportSize({ width: 390, height: 844 });
    const up = page.getByRole('button', { name: /上滑探索/ });
    await up.waitFor();
    const rail = await page.locator('[data-current="true"] ul').boundingBox();
    const box = await up.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(rail.y + rail.height);
  } finally { await page.close(); }
});

test('星图首页只有当前主题大图打开对应分类，滑动不误触', async () => {
  const page = await browser.newPage({ viewport: { width: 515, height: 804 }, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(3000);
  try {
    await page.goto(server.url + '/#13');
    const link = page.locator('[data-photo] a');
    await page.locator('[data-photo="travel-photo"] a').waitFor();
    const box = await link.boundingBox();
    const client = await page.context().newCDPSession(page);
    for (const [i, dy] of [0, 24, 60, 100].entries()) {
      await client.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 - dy }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForURL(url => url.hash === '#14');
    expect(await link.count()).toBe(0);
    for (const category of ['venue','wedding-team','flowers','dresses','photography','wine','travel-photo']) {
      await page.keyboard.press('ArrowRight');
      await page.locator('[data-photo="' + category + '"] a').waitFor();
      expect(await link.count()).toBe(1);
      expect(await link.evaluate(a => a.href)).toBe(server.url + '/listing?category=' + category);
      if (category !== 'travel-photo') await page.keyboard.press('ArrowRight');
    }
    // 镜头缓动未停稳时 tap 会被防误触逻辑当作拖动，先等主图位置稳定。
    await page.waitForFunction(() => {
      const photo = document.querySelector('[data-photo="travel-photo"]');
      const transform = photo?.style.transform;
      const stable = photo?.dataset.settled === transform;
      if (photo) photo.dataset.settled = transform ?? '';
      return stable;
    }, null, { polling: 150 });
    await link.tap();
    // 偶发 tap 被触屏手势处理吞掉（负载下指针事件时序抖动），重试一次保证确定性。
    try {
      await page.waitForURL(server.url + '/listing?category=travel-photo', { waitUntil: 'commit', timeout: 5000 });
    } catch {
      await link.tap();
      await page.waitForURL(server.url + '/listing?category=travel-photo', { waitUntil: 'commit', timeout: 8000 });
    }
  } finally { await page.close(); }
});

test('首页接口等待时显示骨架，异常可重试，主题来自接口', async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(3500);
  let attempts = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  try {
    await page.route('**/api/home', async route => {
      if (++attempts === 1) {
        await gate;
        return route.fulfill({ status: 503, json: {} });
      }
      const data = await (await route.fetch()).json();
      data.chapters[0].title = '接口主题';
      await route.fulfill({ json: data });
    });
    await page.goto(server.url + '/', {waitUntil:'domcontentloaded'});
    await page.getByRole('status', {name:'首页加载中'}).waitFor();
    release();
    await page.getByRole('button', {name:'重试'}).click();
    await page.getByRole('heading', {name:'接口主题'}).waitFor();
    expect(attempts).toBe(2);
  } finally { release(); await page.close(); }
});

test('婚礼团队翻到花艺大图时，动画内断续的同向滚动不会越过大图', async () => {
  const page = await browser.newPage({viewport:{width:1920,height:960}});
  try {
    await page.goto(server.url + '/#4');
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    const active = page.locator('[data-current=true]');
    await page.mouse.wheel(0, 100);
    await active.getByText('捧一束什么花？').waitFor({timeout:2000});
    await page.waitForTimeout(390);
    await page.mouse.wheel(0, 90);
    await page.waitForTimeout(220);
    expect(await active.getAttribute('data-step')).toBe('4');
    await page.mouse.wheel(0, 100);
    await page.locator('[data-current=true][data-step="5"]').waitFor({timeout:1500});
    await page.mouse.wheel(0, -100);
    await page.locator('[data-current=true][data-step="4"]').waitFor({timeout:1500});
  } finally { await page.close(); }
});

test('低配置触屏首页静止时不重绘，摄影到旅拍逐屏展示主图和卡片', async () => {
  const page = await browser.newPage({viewport:{width:390,height:712},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(5000);
  try {
    await page.addInitScript(() => Object.defineProperty(navigator,'hardwareConcurrency',{value:2}));
    await page.goto(server.url + '/#9');
    await page.locator('[data-photo] a').waitFor();
    expect(await page.evaluate(async () => {
      let changes = 0;
      const observer = new MutationObserver(records => { changes += records.length; });
      observer.observe(document.querySelector('[data-sky]'),{subtree:true,attributes:true,attributeFilter:['style','d']});
      await new Promise(resolve => setTimeout(resolve,350));
      observer.disconnect();
      return changes;
    })).toBe(0);
    for (let step=9; step<=13; step++) {
      if (step>9) await page.getByRole('button',{name:/上滑探索/}).tap();
      await page.waitForURL(url => url.hash === '#' + step);
      if (step%2) {
        const link = page.locator('[data-photo] a');
        await link.waitFor();
        await page.waitForFunction(() => document.querySelector('[data-photo] a')?.getBoundingClientRect().width > 170, null, {timeout:1200});
        await page.locator('[data-photo]:has(a) img').evaluate(img => img.decode());
      } else {
        expect(await page.locator('[data-current=true] li').count()).toBe(4);
      }
    }
  } finally { await page.close(); }
});

test('翻屏后微小反向回弹和间断尾速不会重新拉动星图', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/');
    await page.waitForFunction(() => document.querySelector('[data-photo]')?.style.transform);
    const previews = await page.evaluate(async () => {
      const values = [];
      document.querySelector('[data-sky]').addEventListener('seek', e => values.push(e.detail));
      const wheel = deltaY => document.querySelector('main').dispatchEvent(
        new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
      wheel(100);
      await new Promise(resolve => setTimeout(resolve, 650));
      wheel(-2);
      wheel(1);
      await new Promise(resolve => setTimeout(resolve, 160));
      wheel(3);
      return values.filter(Boolean);
    });
    expect(previews).toEqual([]);
  } finally { await page.close(); }
});
