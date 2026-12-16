import { beforeAll, afterAll, test, expect } from '@jest/globals';
import { chromium } from 'playwright-core';
import { startNextServer } from './support/next-server.cjs';

let browser, server;
beforeAll(async () => {
  server = process.env.DESIGN_TEST_URL ? { url: process.env.DESIGN_TEST_URL } : await startNextServer();
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
});
afterAll(async () => {
  await browser?.close();
  await server?.close?.();
});

test('婚礼编排可拖入、追加、换位、自定义、保存并移除', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 790 } });
  try {
    expect((await page.goto(server.url + '/design')).status()).toBe(200);
    const button = name => page.getByRole('button', { name, exact: true });
    expect(await button('开始编排').count()).toBe(1);
    await button('查看全部主选项').click();
    await page.getByRole('dialog').getByText('迎宾签到').click();
    await button('用鲜花布置迎宾区').dragTo(page.locator('[data-drop]'));
    await button('加入更多').click();
    await page.getByRole('dialog').getByText('复古迎宾牌').click();
    const cards = page.locator('[data-card]');
    expect(await cards.first().innerText()).toContain('复古迎宾牌');
    await cards.first().dragTo(cards.nth(1), { targetPosition: { x: 68, y: 60 } });
    expect(await cards.first().innerText()).toContain('迎宾花艺');
    await page.getByRole('textbox').fill('签名墙');
    await page.getByRole('textbox').press('Enter');
    await button('完成').click();
    expect(await button('继续编排').count()).toBe(1);
    await page.reload();
    expect(await button('添加自定义环节').count()).toBe(0);
    await page.getByRole('link', { name: '我的方案' }).click();
    await page.waitForURL(server.url + '/order?source=design', { timeout: 3000 });
    await page.getByText('签名墙', { exact: false }).waitFor();
    expect(await page.locator('main').innerText()).toMatch(/复古迎宾牌.*用鲜花布置迎宾区.*签名墙/s);
    await page.getByRole('link', { name: '返回编排' }).click();
    await button('继续编排').click();
    expect(await cards.count()).toBe(3);
    await button('移除签名墙').click();
    expect(await cards.count()).toBe(2);
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.locator('main img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
    }
  } finally { await page.close(); }
});

test('高屏将剩余高度分配给文件夹和主选项，输入栏靠底', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/design');
    const sizes = [];
    for (const height of [700, 800, 900]) {
      await page.setViewportSize({ width: 430, height });
      const folder = await page.locator('[data-drop]').boundingBox();
      const photo = await page.getByRole('button', { name: '迎宾签到' }).locator('img').boundingBox();
      const form = await page.locator('footer form').boundingBox();
      expect(height - form.y - form.height).toBeCloseTo(24, 0);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
      sizes.push([folder.height, photo.height]);
    }
    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i][0]).toBeGreaterThan(sizes[i - 1][0]);
      expect(sizes[i][1]).toBeGreaterThan(sizes[i - 1][1]);
    }
  } finally { await page.close(); }
});

test('主选项展示三张并露出下一张，横滑可选末项', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  try {
    await page.goto(server.url + '/design');
    const last = page.getByRole('button', { name: '自由创意', exact: true });
    const rail = last.locator('..');
    const bounds = await rail.boundingBox();
    const edge = bounds.x + bounds.width;
    const card = await last.boundingBox();
    expect(card.x).toBeLessThan(edge);
    expect(card.x + card.width).toBeGreaterThan(edge);
    await rail.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    expect((await last.boundingBox()).x + card.width).toBeLessThanOrEqual(edge);
    await last.click();
    expect(await page.locator('h1').innerText()).toBe('自由创意');
  } finally { await page.close(); }
});

test('两行灵感自动横移，操作和减少动态效果时暂停', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 805 } });
  try {
    await page.goto(server.url + '/design');
    const card = page.getByRole('button', { name: '草坪婚礼', exact: true });
    await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-ideas]'))
      .filter(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running')).length === 2,
      null, { timeout: 3000 });
    const positions = await card.evaluate(async el => {
      const samples = [];
      for (let i = 0; i < 15; i++) {
        await new Promise(requestAnimationFrame);
        samples.push(el.getBoundingClientRect().left);
      }
      return samples;
    });
    expect(positions.some(x => !Number.isInteger(x))).toBe(true);
    expect(positions.at(-1)).toBeLessThan(positions[0]);
    await page.mouse.move(60, (await card.boundingBox()).y + 10);
    const x = (await card.boundingBox()).x;
    await page.waitForTimeout(400);
    expect((await card.boundingBox()).x).toBe(x);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.mouse.move(0, 0);
    await page.waitForTimeout(800);
    expect((await card.boundingBox()).x).toBe(x);
  } finally { await page.close(); }
});

test('主选项可拖入当前编排，保留原图、去重，点击仍切换分类', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 805 } });
  try {
    await page.goto(server.url + '/design');
    const source = name => page.getByRole('button', { name, exact: true });
    const drop = page.locator('[data-drop]');
    await source('迎宾签到').dragTo(drop);
    const cards = drop.locator('[data-card]');
    expect(await cards.count()).toBe(1);
    const second = source('婚礼仪式');
    await second.dragTo(drop);
    await second.dragTo(drop);
    expect(await cards.count()).toBe(2);
    expect(await cards.first().locator('img').getAttribute('src')).toBe(await second.locator('img').getAttribute('src'));
    await second.click();
    expect(await page.locator('h1').innerText()).toBe('婚礼仪式');
  } finally { await page.close(); }
});

test('首页仅在主动编排或上拖时切换，取消拖动恢复引导', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 805 } });
  try {
    await page.goto(server.url + '/design');
    const start = page.getByRole('button', { name: '开始编排' });
    const title = page.locator('h1');
    const card = page.getByRole('button', { name: '婚礼仪式', exact: true });
    await card.hover();
    const box = await card.boundingBox();
    await page.mouse.down();
    await page.mouse.move(box.x + 8, box.y + box.height / 2);
    expect(await start.count()).toBe(1);
    await page.mouse.move(box.x + 8, box.y - 30);
    expect(await title.innerText()).toBe('我的编排');
    await page.mouse.up();
    expect(await start.count()).toBe(1);
    await start.click();
    expect(await title.innerText()).toBe('我的编排');
    await page.getByText('收起', { exact: true }).click();
    expect(await start.count()).toBe(1);
  } finally { await page.close(); }
});

test('已选区单行堆叠，最近添加优先，旧项可查、可移除', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 805 } });
  try {
    await page.goto(server.url + '/design');
    const input = page.getByRole('textbox');
    const cards = page.locator('[data-card]');
    const add = page.getByRole('button', { name: '加入更多' });
    for (const value of ['甲','乙','丙','丁','戊']) {
      await input.fill(value);
      await input.press('Enter');
      expect(await cards.first().innerText()).toContain(value);
    }
    expect(await cards.count()).toBe(3);
    await page.locator('[data-drop]').evaluate(folder =>
      Promise.all(folder.getAnimations({ subtree: true }).map(animation => animation.finished))
    );
    expect((await add.boundingBox()).y).toBeCloseTo((await cards.first().boundingBox()).y, 0);
    const front = await cards.last().boundingBox();
    const layers = cards.last().locator('[aria-hidden="true"]');
    const middle = await layers.first().boundingBox();
    const back = await layers.last().boundingBox();
    expect(front.y - middle.y).toBeGreaterThan(9);
    expect(middle.y - back.y).toBeGreaterThan(6);
    expect(middle.x + middle.width).toBeLessThan((await add.boundingBox()).x);
    await page.getByRole('button', { name: '查看全部已选环节' }).click();
    const dialog = page.getByRole('dialog');
    expect(await dialog.innerText()).toMatch(/戊.*丁.*丙.*乙.*甲/s);
    await dialog.getByRole('button', { name: '移除乙' }).click();
    expect(await dialog.innerText()).not.toContain('乙');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '移除戊' }).click();
    expect(await cards.first().innerText()).toContain('丁');
  } finally { await page.close(); }
});

test('设计页返回上一个页面', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/order');
    await page.goto(server.url + '/design');
    await page.getByRole('button', { name: '返回上一页' }).click({ timeout: 3000 });
    await page.waitForURL(server.url + '/order', { timeout: 3000 });
  } finally { await page.close(); }
});

test('点击首页风格卡片进入婚礼编排，返回后仍可浏览风格', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 805 } });
  try {
    const home = await page.goto(server.url + '/');
    const entry = page.getByRole('list', { name: '婚礼场地风格' }).first().locator('li a[href$="/design"]');
    expect(await entry.count()).toBe(3);
    await entry.first().click({ position: { x: 30, y: 25 } });
    await page.waitForURL(server.url + '/design');
    await page.getByRole('button', { name: '返回上一页' }).click();
    await page.waitForURL(home.url());
    expect(await page.getByRole('list', { name: '婚礼场地风格' }).first().locator('a[href$="/styles"]').count()).toBeGreaterThan(0);
  } finally { await page.close(); }
});

test('设计页和底部面板占满窗口，横滑不撑宽页面', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/design');
    for (const width of [320, 516, 768, 1280]) {
      await page.setViewportSize({ width, height: 805 });
      expect((await page.locator('main').boundingBox()).width).toBe(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.getByRole('button', { name: '查看全部主选项' }).click();
      expect((await page.getByRole('dialog').boundingBox()).width).toBe(width);
      await page.keyboard.press('Escape');
    }
  } finally { await page.close(); }
});

test('移动端拖动时页面、编排区和主选项保持原位，松手后恢复滚动', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 620 }, hasTouch: true, isMobile: true });
  try {
    await page.goto(server.url + '/design');
    const source = page.getByRole('button', { name: '婚礼仪式', exact: true });
    await page.getByRole('button', { name: '开始编排' }).click();
    await page.getByRole("heading", { name: "我的编排" }).waitFor({ timeout: 3000 });
    await page.evaluate(() => window.scrollTo(0, 35));
    const position = () => source.evaluate(el => [scrollY, el.getBoundingClientRect().top,
      document.querySelector('[data-drop]').getBoundingClientRect().top]);
    const before = await position();
    expect(before[0]).toBeGreaterThan(0);
    const box = await source.boundingBox();
    const session = await page.context().newCDPSession(page);
    const touch = (type, x, y) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: x == null ? [] : [{ x, y }],
    });
    const x = box.x + 30, y = box.y + 40;
    await touch('touchStart', x, y);
    await touch('touchMove', x, y - 30);
    await touch('touchMove', x, 18);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await position()).toEqual(before);
    await touch('touchCancel');
    await page.waitForFunction(() => getComputedStyle(document.documentElement).overflowY !== 'hidden');
    await touch('touchStart', x, y);
    await touch('touchMove', x, y - 35);
    await touch('touchMove', x, 150);
    await touch('touchEnd');
    await page.locator('[data-card]').first().waitFor({ timeout: 2000 });
    expect(await page.evaluate(() => scrollY)).toBe(before[0]);
    await page.waitForFunction(() => getComputedStyle(document.documentElement).overflowY !== 'hidden');
    const rail = page.locator('[data-categories]');
    const updated = await source.boundingBox();
    const rowY = updated.y + 30;
    await touch('touchStart', x + 80, rowY);
    await touch('touchMove', x + 40, rowY);
    await touch('touchMove', x - 100, rowY);
    await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('[data-categories]').scrollLeft > 0, null, { timeout: 2000 });
    expect(await rail.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  } finally { await page.close(); }
});
