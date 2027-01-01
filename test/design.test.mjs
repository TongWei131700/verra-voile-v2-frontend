import { verifyScene, verifySceneThenVisitArchive } from './support/design-entries.mjs';
import { beforeAll, afterAll, test, expect } from '@jest/globals';
import { chromium, webkit } from 'playwright-core';
import { startNextServer } from './support/next-server.cjs';

let browser, server;

function matchesHome(suffix) {
  const expected = new URL(server.url + '/' + suffix);
  return url => url.origin === expected.origin &&
    url.pathname.replace(/\/$/, '') === expected.pathname.replace(/\/$/, '') &&
    url.search === expected.search && url.hash === expected.hash;
}

beforeAll(async () => {
  server = process.env.DESIGN_TEST_URL ? { url: process.env.DESIGN_TEST_URL } : await startNextServer({...process.env,WEDDING_SCENE_PREVIEW:'true',WEDDING_IMAGE_ENABLED:'false'});
  browser = process.env.DESIGN_TEST_BROWSER === 'webkit' ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
});
afterAll(async () => {
  await browser?.close();
  await server?.close?.();
});

test('婚礼编排可拖入、追加、换位、自定义、保存并移除', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 790 } });
  try {
    expect((await page.goto(server.url + '/old-design')).status()).toBe(200);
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
    await verifySceneThenVisitArchive(page);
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
    await page.goto(server.url + '/old-design');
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
    await page.goto(server.url + '/old-design');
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
    await page.goto(server.url + '/old-design');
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
    await page.goto(server.url + '/old-design');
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
    await page.goto(server.url + '/old-design');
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
    await page.goto(server.url + '/old-design');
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
    await page.goto(server.url + '/old-design');
    await page.getByRole('button', { name: '返回上一页' }).click({ timeout: 3000 });
    await page.waitForURL(server.url + '/order', { timeout: 3000 });
  } finally { await page.close(); }
});

test('点击首页风格卡片进入 3D 设计，返回后仍可浏览风格', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 805 } });
  try {
    await page.goto(server.url + '/');
    await page.getByRole('button', {name:/上滑探索/}).click();
    const entry = page.getByRole('list', { name: '婚礼场地风格' }).first().locator('li a[href*="/design?category=venue&style="]');
    await entry.first().waitFor();
    expect(await entry.count()).toBe(3);
    await entry.first().click({ position: { x: 30, y: 25 } });
    await page.waitForURL(server.url + '/design?category=venue&style=meadow');
    const scene = await verifyScene(page);
    await scene.getByRole('button', { name: '返回首页' }).click();
    await page.waitForURL(matchesHome('#2'), { timeout: 5000 });
    await entry.first().waitFor();
    expect(await page.getByRole('list', { name: '婚礼场地风格' }).first().locator('a[href$="/listing?category=venue"]').count()).toBeGreaterThan(0);
  } finally { await page.close(); }
});

test('设计页不横向溢出，主选项窄屏铺满、宽屏居中', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/old-design');
    for (const width of [320, 516, 768, 1280]) {
      await page.setViewportSize({ width, height: 805 });
      expect((await page.locator('main').boundingBox()).width).toBe(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.getByRole('button', { name: '查看全部主选项' }).click();
      const dialog = await page.getByRole('dialog').boundingBox();
      expect(dialog.width).toBe(width === 1280 ? 900 : width);
      expect(dialog.x).toBe((width - dialog.width) / 2);
      await page.keyboard.press('Escape');
    }
  } finally { await page.close(); }
});

test('移动端拖动时页面、编排区和主选项保持原位，松手后恢复滚动', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 620 }, hasTouch: true, isMobile: true });
  try {
    await page.goto(server.url + '/old-design');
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

test('施皮茨详情保留轮播首屏，按原站顺序展示内容且隐藏价格', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  // reduced-motion 下轮播瞬时落位：长交互用例不依赖 runner 帧率，CI 软件渲染亦确定。
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  try {
    await page.goto(server.url + '/old-design?category=venue&style=chapel', { waitUntil: 'domcontentloaded' });
    const response = page.waitForResponse(r => r.url().endsWith('/api/design/chapels/schloss-spiez'));
    await page.getByText('施皮茨城堡', { exact: true }).first().click();
    const panel = page.locator('dialog[aria-labelledby="detail-name"]');
    await panel.getByText('仪式空间', { exact: true }).waitFor();
    expect(await panel.locator("section p").first().textContent()).toMatch(/^施皮茨城堡 — /);
    const detail = await (await response).json();
    expect(detail.groups[0].subtitle).toBe("Ceremony Spaces");
    expect(await panel.locator("[data-carousel] img:not([aria-hidden=true])").first().getAttribute("src")).toBe(detail.photos[0]);
    expect(detail.description).toMatch(/^施皮茨城堡 — .{100,}/s);
    expect(await panel.locator('section p').first().textContent()).toBe(detail.description);
    expect(await panel.locator('h2,h3').allTextContents()).toEqual(['施皮茨城堡','场地特色','地点','图集']);
    expect(await panel.innerText()).not.toMatch(/参考价|起步价|€|报价/);
    expect(await panel.locator('[data-carousel] img:not([aria-hidden=true])').count()).toBeGreaterThan(1);
    await panel.locator('[data-carousel] img:not([aria-hidden=true])').first().evaluate(img => img.decode());
    expect(await panel.innerText()).not.toMatch(/\d+ *\/ *3/);
    const slide = i => page.waitForFunction(i => {
      const track = document.querySelector('dialog [data-carousel]');
      return Math.abs(track.scrollLeft - track.clientWidth * (i + 1)) < 1;
    }, i, { timeout: 10000 });
    // 不依赖 4s 自动播放（CI 慢渲染下会超等待预算；reduced-motion 下自动播放关闭）。
    await panel.getByRole('button', { name: '下一张', exact: true }).click();
    await slide(1);
    await panel.getByRole('button', { name: '上一张', exact: true }).click();
    await slide(0);
    await panel.getByRole('button', { name: '上一张', exact: true }).click();
    await slide(2);
    await panel.getByRole('button', { name: '下一张', exact: true }).click();
    await slide(0);
    expect(await panel.locator('section #detail-name').evaluate(el => el.getBoundingClientRect().bottom < innerHeight)).toBe(true);
    const hero = panel.locator('[data-carousel]');
    const box = await hero.boundingBox();
    for (const direction of [-1, 1]) {
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + direction * 130, y, { steps: 8 });
      expect(await hero.evaluate(el => Math.abs(el.scrollLeft % el.clientWidth))).toBeGreaterThan(50);
      await page.mouse.up();
      await slide(direction === -1 ? 1 : 0);
    }
    // Grab a settled slide and drag it; reduced motion has no mid-flight window to grab.
    await panel.getByRole('button', { name: '下一张', exact: true }).click();
    await slide(1);
    await page.mouse.move(box.x + 240, box.y + 120);
    await page.mouse.down();
    const held = await hero.evaluate(el => el.scrollLeft);
    await page.mouse.move(box.x + 252, box.y + 120);
    expect(Math.abs(await hero.evaluate(el => el.scrollLeft) - held + 12)).toBeLessThan(3);
    await page.mouse.move(box.x + 420, box.y + 120);
    await page.mouse.up();
    await slide(0);
    const closeButton = panel.getByRole('button', { name: '关闭详情' });
    const initialPosition = await closeButton.boundingBox();
    const gallery = panel.locator('section').filter({ has: page.getByRole('heading', { name: '图集' }) });
    await gallery.locator('h3').scrollIntoViewIfNeeded();
    const tiles = gallery.locator('button[aria-label^="查看第"]');
    await tiles.first().waitFor();
    expect(await tiles.count()).toBeLessThanOrEqual(6);
    expect(await tiles.first().evaluate(el => el.clientWidth / el.closest('section').clientWidth)).toBeGreaterThan(0.98);
    await panel.getByRole('button', { name: '查看第 1 张照片' }).click();
    await panel.locator("dialog img").evaluate(img => img.decode());
    await page.keyboard.press('Escape');
    for (let i = 0; i < Math.ceil(detail.photos.length / 6); i++) {
      await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await gallery.getByRole('button', { name: '查看第 ' + Math.min((i+1)*6, detail.photos.length) + ' 张照片' }).waitFor();
    }
    expect(await gallery.getByRole('button', { name: '查看第 1 张照片' }).count()).toBe(0);
    expect(await closeButton.boundingBox()).toEqual(initialPosition);
    await closeButton.click({ trial: true });
    await gallery.locator('h3').scrollIntoViewIfNeeded();
    await gallery.getByRole('button', { name: '查看第 1 张照片' }).waitFor();
    await panel.getByRole('button', { name: '关闭详情' }).click();
  } finally {
    await page.close();
  }
}, 60000);

test('直接打开教堂设计页返回首页，不误用历史记录', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  try {
    await page.goto(server.url + '/order', { waitUntil: 'domcontentloaded' });
    await page.goto(server.url + '/old-design?category=venue&style=chapel', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^返回(首页|上一页)$/ }).click({ timeout: 4000 });
    await page.waitForURL(new URL(server.url).href, { timeout: 4000, waitUntil: 'domcontentloaded' });
  } finally { await page.close(); }
}, 20000);

test('清空编排可取消，确认后刷新仍为空并保留其他场地选择', async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 805 } });
  page.setDefaultTimeout(4500);
  try {
    await page.goto(server.url + '/old-design', {waitUntil:'domcontentloaded'});
    await page.evaluate(() => {
      localStorage.setItem('verra.design.chapels.v1', '["schloss-spiez"]');
      localStorage.setItem('verra.design.meadow.v1', '["siusi"]');
    });
    await page.goto(server.url + '/old-design?category=venue&style=chapel', {waitUntil:'domcontentloaded'});
    const button = name => page.getByRole('button', { name, exact: true });
    await page.getByRole('textbox').fill('签名墙');
    await page.getByRole('textbox').press('Enter');
    await button("加入编排").click();
    await page.getByText("签名墙", { exact: true }).first().waitFor();
    expect(await button("完成").count()).toBe(0);
    await button('清空').click();
    await button('取消').click();
    expect(await page.locator('[data-card]').count()).toBe(2);
    await button('清空').click();
    await button('确认清空').click();
    await button('开始编排').waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    await button('开始编排').waitFor();
    expect(await button('清空').count()).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('verra.design.meadow.v1'))).toBe('["siusi"]');
  } finally { await page.close(); }
}, 25000);

test('各板块风格进入 3D，直达旧工作台仍可查看和独立保存', async () => {
  const page = await browser.newPage({ viewport: {width: 390, height: 805} });
  page.setDefaultTimeout(15000);
  try {
    await page.goto(server.url + '/', {waitUntil: 'domcontentloaded'});
    const urls = [];
    for (const id of ['venues','wedding-team','flowers','dresses','photography','wine','travel-photo']) {
      if (urls.length) await page.keyboard.press('ArrowDown');
      await page.locator('#' + id).waitFor();
      await page.locator('main button').filter({hasText:/探索/}).click();
      const cards = page.locator('#' + id + ' li a[href*="/design?category="][href*="style="]');
      await cards.first().waitFor();
      expect(await cards.count()).toBe(3);
      urls.push(await cards.first().evaluate(el => el.href));
    }
    for (const url of urls) {
      await page.goto(url, {waitUntil:'domcontentloaded'});
      await verifySceneThenVisitArchive(page);
      await page.getByRole('button',{name:/开始编排/}).waitFor();
      if (new URL(url).searchParams.get('category') === 'venue') expect(await page.locator('[data-ideas] button').count()).toBe(0);
      else expect(await page.locator('[data-ideas] button[data-original-id]').count()).toBeGreaterThan(0);
      const card = page.locator('[data-categories] button').first();
      const title = (await card.innerText()).trim();
      await card.click();
      const panel = page.locator('dialog[aria-labelledby="detail-name"]');
      await panel.locator('section p').first().waitFor();
      expect(await panel.locator('#detail-name').innerText()).toBe(title);
      expect((await panel.locator('section p').first().innerText()).length).toBeGreaterThan(3);
      await panel.getByRole('button',{name:'加入',exact:true}).click();
      await page.getByRole('link',{name:'我的方案'}).click();
      await page.waitForURL(/\/order\?/);
      await page.locator('section li').filter({hasText:title}).first().waitFor();
      await page.getByRole('link',{name:'返回编排'}).click();
      await verifySceneThenVisitArchive(page);
      await page.locator('[data-card]').first().waitFor();
      expect(await page.locator('[data-card]').count()).toBe(1);
    }
  } finally { await page.close(); }
}, 240000);

test('主选项骨架屏在团队列表返回后切换为卡片', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  try {
    await page.goto(server.url + '/old-design?category=wedding-team&style=luxury');
    const pending = new Promise(resolve => page.route(/\/api\/.*[?&]page=1$/, route => resolve(route)));
    await page.getByRole('button', { name: '查看全部主选项' }).click();
    const route = await pending;
    const dialog = page.getByRole('dialog', { name: '主选项' });
    const skeleton = dialog.getByRole('status', { name: '正在加载选项' });
    expect(await skeleton.isVisible()).toBe(true);
    expect(await dialog.innerText()).not.toContain('加载中');
    const box = await skeleton.locator('> div').first().boundingBox();
    await route.continue();
    const card = dialog.locator('button[aria-haspopup="dialog"][aria-pressed]').first();
    await card.waitFor({ timeout: 5000 });
    expect(await card.boundingBox()).toEqual(box);
    expect(await skeleton.count()).toBe(0);
  } finally { await page.close(); }
});

test('设计页返回对应首页板块并对齐视口顶部', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  try {
    for (const category of ['wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']) {
      const style = category === 'wedding-team' ? '&style=intimate' : '';
      await page.goto(server.url + '/old-design?category=' + category + style);
      await page.getByRole('button', { name: '返回首页' }).click({ timeout: 4000 });
      await page.waitForURL(matchesHome('#' + category), { timeout: 3000 });
      await page.waitForFunction(id => {
        const section = document.getElementById(id);
        return section && Math.abs(section.getBoundingClientRect().top) < 2;
      }, category, { timeout: 3000 });
    }
  } finally { await page.close(); }
}, 45000);

test('方案按配置分组显示数量和图文明细，可折叠', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  try {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('verra.design.chapels.v1', '["schloss-spiez"]');
      localStorage.setItem('verra.design.chapels.v1.plan', JSON.stringify([[], [], ['香槟塔','切婚礼蛋糕'], []]));
    });
    await page.goto(server.url + '/order?source=design&category=venue&style=chapel');
    await page.getByText('Schloss Spiez', { exact: true }).waitFor({ timeout: 4000 });
    const panel = page.locator('details');
    expect(await panel.locator('li').count()).toBe(3);
    const designLink = panel.getByRole('link', { name: /场地.*继续设计/ });
    expect(await designLink.count()).toBe(1);
    expect(await designLink.innerText()).toBe('场地');
    expect(await designLink.locator('svg').count()).toBe(1);
    const cancel = panel.getByRole('button', {name:'取消选择'}).first();
    expect(await cancel.locator('svg').count()).toBe(1);
    expect(await cancel.innerText()).toBe('');
    for (const control of [cancel, designLink]) {
      expect((await control.locator('svg').boundingBox()).width).toBe(16);
      expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    expect(await panel.getByRole('region', { name: '场地', exact: true }).locator('h3').allTextContents()).toEqual(['主选项1', '灵感选项2']);
    expect(await panel.locator('section').filter({has: page.locator('h3', {hasText:'灵感选项'})}).last().innerText()).toContain('香槟塔');
    await panel.locator('summary').click();
    expect(await panel.getByText('香槟塔').isVisible()).toBe(false);
    await panel.locator('summary').click();
    expect(await panel.getByText('香槟塔').isVisible()).toBe(true);
    expect(await panel.locator('li img').count()).toBe(3);
    const venue = panel.getByRole('button', { name: /施皮茨城堡/ });
    expect(await venue.count()).toBe(1);
    await venue.click();
    const detail = page.getByRole('dialog');
    await detail.locator('section p').first().waitFor({ timeout: 5000 });
    expect(await detail.locator('#detail-name').innerText()).toBe('施皮茨城堡');
    await detail.getByRole('button', { name: '关闭详情' }).click();
    expect(await venue.evaluate(el => el === document.activeElement)).toBe(true);
    await panel.getByRole('button', { name: /香槟塔/ }).click();
    expect(await detail.innerText()).toContain('注入香槟');
    await page.keyboard.press('Escape');
    await venue.click();
    await detail.getByRole('button', { name: '取消', exact: true }).click();
    await page.reload();
    await panel.getByText('香槟塔').waitFor({ timeout: 4000 });
    expect(await venue.count()).toBe(0);
    expect(await panel.locator('h3').allTextContents()).toEqual(['灵感选项2']);
    const row = panel.locator('li').filter({ hasText: '香槟塔' });
    await row.getByRole('button', {name:'取消选择'}).click({timeout:2000});
    await row.getByText('保留').click();
    await row.getByRole('button', {name:'取消选择'}).click();
    await row.getByText('确认移除').click();
    await page.reload();
    await panel.getByText('切婚礼蛋糕').waitFor();
    expect(await row.count()).toBe(0);
    await designLink.click();
    await page.waitForURL(url => url.searchParams.get('style') === 'chapel' && url.pathname.endsWith('/design'), { timeout: 4000 });
  } finally { await page.close(); }
});

test('跨分类方案同时保留教堂和团队，取消团队不影响场地', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  page.setDefaultTimeout(6000);
  try {
    await page.goto(server.url + '/old-design?category=wedding-team&style=intimate');
    await page.evaluate(() => localStorage.setItem('verra.design.chapels.v1', '["schloss-spiez"]'));
    const card = page.locator('[data-categories] button').first();
    const name = (await card.innerText()).trim();
    await card.click();
    await page.getByRole('button', {name:'加入', exact:true}).click();
    await page.getByRole('link', {name:'我的方案'}).click();
    await page.getByRole('region', {name:'婚礼团队'}).getByText(name, {exact:false}).first().waitFor();
    const castle = page.getByText('Schloss Spiez', {exact:true});
    await castle.waitFor();
    await page.goto(server.url + '/order?source=design&category=venue&style=chapel');
    await page.getByRole('region', {name:'婚礼团队'}).getByText(name, {exact:false}).first().click();
    await page.getByRole('button', {name:'取消', exact:true}).click();
    await page.reload();
    await castle.waitFor();
    expect(await page.getByRole('region', {name:'婚礼团队'}).count()).toBe(0);
  } finally { await page.close(); }
}, 30000);

test('灵感对话可连续发送并保留跨轮选择', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 790 } });
  page.setDefaultTimeout(3500);
  try {
    await page.goto(server.url + '/old-design?category=dresses&style=mermaid');
    const input = page.getByRole('textbox');
    await input.fill('想要蕾丝鱼尾裙');
    await input.press('Enter');
    const dialog = page.getByRole('dialog');
    const field = dialog.getByRole('textbox');
    await field.waitFor();
    expect(await dialog.innerText()).not.toContain('想要蕾丝鱼尾裙');
    await dialog.getByRole('status').waitFor();
    const lace = dialog.getByRole('button', { name: /蕾丝/ });
    await lace.click();
    await field.fill('再加珍珠和长拖尾');
    await field.press('Enter');
    await dialog.getByRole('status').waitFor();
    expect(await dialog.getByRole('button', { name: /珍珠/ }).count()).toBe(0);
    expect(await field.inputValue()).toBe('');
    await dialog.getByRole('button', { name: /珍珠/ }).waitFor();
    expect(await dialog.innerText()).not.toContain('再加珍珠和长拖尾');
    expect(await lace.getAttribute('aria-pressed')).toBe('false');
    await field.fill('不要珍珠，换成刺绣');
    await field.press('Enter');
    await dialog.getByRole('button', { name: /刺绣/ }).waitFor();
    expect(await dialog.getByRole('button', { name: /珍珠/ }).getAttribute('aria-pressed')).toBe('false');
    await dialog.getByText('加入编排').click();
    await page.getByText('长拖尾', { exact: true }).first().waitFor();
  } finally { await page.close(); }
});

test('模块隔离：礼服标签不会出现在场地，方案保留归属', async () => {
  const page = await browser.newPage({ viewport: { width: 516, height: 805 } });
  page.setDefaultTimeout(4500);
  try {
    const dress = server.url + '/old-design?category=dresses&style=mermaid';
    await page.addInitScript(() => localStorage.setItem('verra.design.demo.v1', JSON.stringify([[], [], [], ['旧标签']])));
    await page.goto(dress);
    const input = page.getByRole('textbox');
    await input.fill('安静，40人');
    await input.press('Enter');
    await page.getByText('加入编排').click();
    await page.locator('[data-card]').first().waitFor();
    await page.goto(server.url + '/old-design?category=venue&style=meadow');
    await input.waitFor();
    expect(await page.locator('[data-card]').count()).toBe(0);
    await input.fill('靠湖');
    await input.press('Enter');
    await page.getByText('加入编排').click();
    await page.getByText('我的方案').click();
    for (const [name, label] of [['礼服','安静'],['场地','靠湖']]) {
      await page.getByRole('region',{ name, exact:true }).getByText(label,{exact:true}).first().waitFor();
    }
    expect(await page.getByRole('region',{name:'婚礼编排'}).count()).toBe(0);
    expect(await page.getByText('旧标签').count()).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('verra.design.demo.v1'))).toContain('旧标签');
    await page.goto(dress);
    await page.getByText('安静',{exact:true}).first().waitFor();
    expect(await page.locator('[data-card]').count()).toBe(2);
  } finally { await page.close(); }
}, 25000);

test('私密婚礼点击输入框直接打开空白灵感面板', async () => {
  const page = await browser.newPage({viewport:{width:516,height:805}});
  page.setDefaultTimeout(3500);
  try {
    await page.goto(server.url + '/old-design?category=wedding-team&style=intimate');
    const open = page.getByRole('textbox',{name:'自定义环节'});
    const panel = page.getByRole('dialog');
    await open.click();
    await panel.getByText('请尽情描述您的梦中婚礼',{exact:true}).waitFor();
    expect(await panel.locator('[aria-pressed]').count()).toBe(0);
    expect(await panel.getByRole('status').count()).toBe(0);
    expect(await panel.getByText('加入编排').count()).toBe(0);
    await panel.locator('picture img').waitFor();
    expect(await panel.locator('picture img').evaluate(img => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
    const field = panel.getByRole('textbox');
    await field.fill('安静，40人');
    await field.press('Enter');
    await panel.getByText('加入编排').click();
    await page.locator('[data-card]').first().waitFor();
    await open.click();
    await panel.getByText('请尽情描述您的梦中婚礼',{exact:true}).waitFor();
    expect(await panel.locator('[aria-pressed]').count()).toBe(0);
  } finally { await page.close(); }
});

test('自定义标签在编排与方案中使用各模块首页主图', async () => {
  const page = await browser.newPage({ viewport: {width:516,height:805} });
  page.setDefaultTimeout(4500);
  try {
    const cases = [['flowers','summer','floral'],['dresses','mermaid','wedding-dress']];
    await page.addInitScript(items => {
      for (const [category] of items) localStorage.setItem('verra.design.catalog.' + category + '.plan', JSON.stringify([[],[],[],[category]]));
    }, cases);
    for (const [category,style,cover] of cases) {
      await page.goto(server.url + '/old-design?category=' + category + '&style=' + style);
      const img = page.locator('[data-card] img').first();
      expect(await img.getAttribute('src')).toContain('/home/hero/cover-' + cover + '.jpg');
      await img.evaluate(el => el.decode());
      await img.click();
      const sheet = page.getByRole('dialog',{name:'您的灵感'});
      await sheet.getByText(category,{exact:true}).waitFor({timeout:1800});
      expect((await sheet.boundingBox()).height).toBeCloseTo(805 * 0.7, 0);
      expect((await sheet.locator('img').boundingBox()).height).toBeCloseTo(805 * 0.36, 0);
      expect(await sheet.locator('img').count()).toBe(1);
      expect(await sheet.locator('img').getAttribute('src')).toBe(await img.getAttribute('src'));
      await sheet.locator('img').evaluate(el => el.decode());
      expect(await sheet.locator('input, textarea').count()).toBe(0);
      const cancel = sheet.getByRole('button',{name:'取消', exact:true});
      const box = await cancel.boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(805);
      await sheet.getByRole('button',{name:'关闭详情'}).click();
      expect(await page.locator('[data-card]').count()).toBe(1);
      await img.click();
      await cancel.click();
      await page.getByText('开始编排',{exact:false}).first().waitFor();
      expect(await page.locator('[data-card]').count()).toBe(0);
      await page.reload();
      await img.waitFor();
    }
    await page.getByText('我的方案').click();
    for (const [category,,cover] of cases) {
      const img = page.locator('li').filter({hasText:category}).locator('img');
      expect(await img.getAttribute('src')).toContain('/home/hero/cover-' + cover + '.jpg');
    }
  } finally { await page.close(); }
}, 25000);

test('首页底栏固定显示三个入口，不遮挡旅拍翻屏入口', async () => {
  const page = await browser.newPage({viewport:{width:516,height:805}, reducedMotion:'reduce'});
  page.setDefaultTimeout(4000);
  try {
    await page.goto(server.url + '/#travel-photo');
    const nav = page.getByRole('navigation',{name:'主导航'});
    expect(await nav.getByRole('link').allTextContents()).toEqual(['首页','我的方案','我的']);
    const bar = await nav.boundingBox();
    expect(bar.x).toBeGreaterThanOrEqual(14);
    expect(bar.y + bar.height).toBeLessThanOrEqual(791);
    expect(await nav.evaluate(el => getComputedStyle(el).backgroundImage)).toContain('gradient');
    const back = await page.getByRole('button',{name:/上滑探索/}).boundingBox();
    expect(back.y + back.height).toBeLessThanOrEqual(bar.y);
    await nav.getByText('首页').click();
    await page.locator('#venues').waitFor();
    await nav.getByText('我的方案').click();
    await page.getByRole('heading',{name:'我的方案'}).waitFor();
    await nav.getByText('我的',{exact:true}).click();
    await page.getByRole('heading',{name:'注册信息'}).waitFor();
    await page.getByRole('heading',{name:'我的账单'}).waitFor();
    expect(await page.getByRole('heading',{name:'我的方案'}).count()).toBe(0);
    expect(await nav.locator('[aria-current]').innerText()).toBe('我的');
    await nav.getByText('首页').click();
    await page.locator('#venues').waitFor();
  } finally { await page.close(); }
},25000);

test('个人账户注册、刷新、退出和重新登录', async () => {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  const name = '灵感✨@' + crypto.randomUUID();
  const password = '1';
  try {
    await page.goto(server.url + '/?tab=mine');
    const button = name => page.getByRole('button',{name,exact:true});
    const fill = async secret => {
      await page.getByLabel('用户名',{exact:true}).fill(name);
      await page.getByLabel('密码',{exact:true}).fill(secret);
    };
    const guest = button('暂未登录');
    await guest.waitFor({timeout:2000});
    expect(await button('登录账户').count()).toBe(0);
    await guest.click();
    await page.getByRole('dialog').getByRole('button',{name:'关闭'}).click();
    await guest.click();
    await button('注册').click();
    await fill(password);
    await page.getByLabel('确认密码').fill(password);
    await button('创建账户').click();
    await page.getByText(name,{exact:true}).waitFor();
    await page.reload();
    await button('退出登录').click();
    await guest.click();
    await button('注册').click();
    await fill(password);
    await page.getByLabel('确认密码').fill(password);
    await button('创建账户').click();
    const suggestion = page.getByRole('button',{name:/使用推荐用户名/});
    await suggestion.click();
    const alternative = await page.getByLabel('用户名',{exact:true}).inputValue();
    expect(alternative).not.toBe(name);
    expect(alternative.startsWith(name)).toBe(true);
    await button('登录').click();
    await fill('wrong-' + password);
    await button('登录账户').click();
    await page.getByText('用户名或密码不正确').waitFor();
    await fill(password);
    await button('登录账户').click();
    await page.getByText(name,{exact:true}).waitFor();
    await button('退出登录').click();
    await page.reload();
    await guest.waitFor();
    expect(await page.getByRole('dialog').count()).toBe(0);
  } finally { await page.close(); }
},30000);

test('方案加载期间骨架与真实缩略图对齐，标题不跳动', async () => {
  const page = await browser.newPage({viewport:{width:516,height:805},reducedMotion:'reduce'});
  page.setDefaultTimeout(4000);
  try {
    await page.addInitScript(() => {
      localStorage.setItem('verra.design.chapels.v1','["schloss-spiez"]');
      localStorage.setItem('verra.design.catalog.flowers.plan', JSON.stringify([[],[],[],['鲜艳']]));
    });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route('**/api/design/chapels?*',async route => {
      await gate;
      await route.continue();
    });
    await page.goto(server.url+'/?tab=plans',{waitUntil:'domcontentloaded'});
    const status = page.getByRole('status',{name:'正在读取方案'});
    const thumbs = status.locator('[data-placeholder]');
    await page.waitForFunction(() => document.querySelectorAll('[data-placeholder]').length === 2);
    const positions = nodes => nodes.evaluateAll(list=>list.map(node=>Math.round(node.getBoundingClientRect().top)));
    const before = await positions(thumbs);
    expect(before.length).toBe(2);
    const summary = await page.getByRole('heading',{name:'我的方案'}).boundingBox();
    release();
    await page.getByText('Schloss Spiez',{exact:true}).waitFor();
    expect(await positions(page.locator('main li img'))).toEqual(before);
    expect(await page.getByRole('heading',{name:'我的方案'}).boundingBox()).toEqual(summary);
    expect(await status.count()).toBe(0);
    expect(await page.getByRole('link',{name:/^返回/}).count()).toBe(0);
    const quotes = page.getByRole('button',{name:/报价商家/});
    expect(await page.getByRole('heading',{name:'商家报价'}).count()).toBe(2);
    expect(await quotes.count()).toBe(5);
    expect(await page.getByText('设计与报价').count()).toBe(0);
    await page.getByRole('button',{name:'收起场地'}).click();
    expect(await quotes.count()).toBe(2);
    expect(await page.getByRole('link',{name:'场地，继续设计'}).isVisible()).toBe(true);
    await page.getByRole('button',{name:'展开场地'}).click();
    expect(await quotes.count()).toBe(5);
    expect(await page.getByRole('button',{name:'查看更多'}).count()).toBe(1);
    const price = quotes.first().getByText('28,000',{exact:true});
    expect(await price.evaluate(el => getComputedStyle(el).color)).toBe('rgb(255, 87, 51)');
    const left = await quotes.first().boundingBox();
    const right = await quotes.nth(1).boundingBox();
    expect(right.y).toBe(left.y);
    expect((await quotes.nth(2).boundingBox()).y).toBe(left.y);
    expect(left.width).toBeLessThan(160);
    expect((await quotes.nth(3).boundingBox()).width).toBeCloseTo(left.width, 0);
    expect(right.x).toBeGreaterThan(left.x);
    await quotes.nth(1).click();
    await page.getByRole('dialog',{name:'湖岸花园'}).getByRole('button',{name:'关闭'}).click();
    await quotes.first().click();
    const merchant = page.getByRole('dialog',{name:'云畔庄园'});
    await merchant.getByText('仅为示例，不计入账单。').waitFor();
    await merchant.getByText('报价说明').waitFor();
    await merchant.getByText(/仪式场地租用/).waitFor();
    await merchant.getByText('商家介绍').waitFor();
    await merchant.getByRole('button',{name:'关闭'}).click();
    await page.getByRole('button',{name:'查看更多'}).first().click();
    const list = page.getByRole('dialog',{name:'报价商家'});
    const rows = list.locator('button[aria-haspopup="dialog"]');
    const prices = async () => (await rows.allTextContents()).map(text => text.match(/¥[0-9,]+/)[0]);
    const sortBy = name => list.getByRole('button',{name}).click();
    await sortBy('价格从高到低');
    expect(await prices()).toEqual(['¥32,000','¥28,000','¥23,800','¥19,800']);
    await sortBy('价格从低到高');
    expect(await prices()).toEqual(['¥19,800','¥23,800','¥28,000','¥32,000']);
    await rows.first().click();
    await page.getByRole('dialog',{name:'白石庭院'}).getByText(/庭院租用/).first().waitFor();
    await page.keyboard.press('Escape');
    await list.waitFor();
    expect((await prices())[0]).toBe('¥19,800');
    await sortBy('默认排序');
    expect(await prices()).toEqual(['¥28,000','¥23,800','¥32,000','¥19,800']);
    await list.getByRole('button',{name:'关闭'}).click();
    await quotes.nth(3).click();
    await page.getByRole('dialog',{name:'花序工作室'}).getByText(/新娘手捧花/).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    await page.goto(server.url+'/order?source=design&category=venue&style=chapel');
    await page.getByText('Schloss Spiez',{exact:true}).waitFor();
    expect(await quotes.count()).toBe(0);
    expect(await page.getByRole('link',{name:'返回编排'}).count()).toBe(1);
  } finally { await page.close(); }
});

async function clickSceneBack(page, name) {
  // CI 用软件渲染 3D，首帧可能与真实点击争用主线程。只给场景内的返回操作留出余量。
  const scene = page.frameLocator('iframe');
  const back = scene.getByRole('button', { name, exact: true });
  await back.waitFor({ timeout: 15_000 });
  const other = name === '返回首页' ? '返回我的方案' : '返回首页';
  expect(await scene.getByRole('button', { name: other, exact: true }).count()).toBe(0);
  await back.click({ timeout: 15_000 });
}

test('方案入口返回原页面，刷新后仍保留来源', async () => {
  const page = await browser.newPage({viewport:{width:516,height:805}});
  page.setDefaultTimeout(3500);
  try {
    await page.addInitScript(() => localStorage.setItem('verra.design.chapels.v1.plan', JSON.stringify([[],[],[],['花门']])));
    const order = '/order?source=design&category=venue&style=chapel';
    for (const [path, name] of [[order,/场地.*继续设计/],['/?tab=plans',/场地.*继续设计/]]) {
      await page.goto(server.url + path);
      await page.getByRole('link',{name}).click();
      await page.waitForURL(url => url.pathname.endsWith('/design'));
      await page.reload();
      await clickSceneBack(page, '返回我的方案');
      await page.waitForURL(path === order ? server.url + path : matchesHome('?tab=plans'));
    }
  } finally { await page.close(); }
}, 60_000);

test('设计与我的方案之间的左上角回退不会循环', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(4000);
  const atHome = url => url.pathname.replace(/\/$/, '') === new URL(server.url).pathname.replace(/\/$/, '');
  try {
    // 设计页 → 我的方案 → 返回编排回到设计页 → 再返回首页，不再回到我的方案
    await page.goto(server.url + '/old-design?category=venue&style=chapel');
    await page.getByRole('link', { name: '我的方案' }).click();
    await page.waitForURL(/\/order\?source=design/);
    await page.getByRole('link', { name: '返回编排' }).click();
    await page.waitForURL(url => url.pathname.endsWith('/design') && url.searchParams.get('from') !== 'order');
    await clickSceneBack(page, '返回首页');
    await page.waitForURL(atHome);

    // 默认设计页 → 空方案 → 开始设计回到设计页，回退不再指回我的方案
    await page.goto(server.url + '/old-design');
    await page.getByRole('link', { name: '我的方案', exact: true }).click();
    await page.waitForURL(server.url + '/order?source=design');
    await page.getByRole('heading', { name: '从一份灵感开始' }).waitFor();
    await page.getByRole('link', { name: '开始设计', exact: true }).click();
    await page.waitForURL(url => url.pathname.endsWith('/design') && url.searchParams.get('from') !== 'order');
    await clickSceneBack(page, '返回首页');
    await page.waitForURL(atHome);

    // 直接打开我的方案点击返回编排，刷新后设计页仍返回首页而不是我的方案
    await page.goto(server.url + '/order?source=design&category=venue&style=chapel');
    await page.getByRole('link', { name: '返回编排' }).click();
    await page.waitForURL(url => url.pathname.endsWith('/design') && url.searchParams.get('from') !== 'order');
    await page.reload();
    await clickSceneBack(page, '返回首页');
    await page.waitForURL(atHome);
  } finally { await page.close(); }
}, 60_000);

test('我的方案角标按商家去重，进入即清零并仅提示新报价', async () => {
  const page = await browser.newPage({viewport:{width:516,height:805}});
  page.setDefaultTimeout(3000);
  try {
    await page.goto(server.url + '/');
    await page.evaluate(() => {
      for (const key of ['verra.design.chapels.v1','verra.design.catalog.venue','verra.design.catalog.flowers']) {
        localStorage.setItem(key+'.plan',JSON.stringify([[],[],[],['安静','鲜艳']]));
      }
    });
    await page.reload();
    const badge = page.locator('nav [data-quote-count]');
    await badge.filter({hasText:/^6$/}).waitFor();
    await page.locator('nav').getByText('我的方案').click();
    await page.getByRole('heading',{name:'商家报价'}).first().waitFor();
    expect(await badge.count()).toBe(0);
    await page.locator('nav').getByText('首页').click();
    await page.locator('#venues').waitFor();
    await page.reload();
    await page.evaluate(() => {
      localStorage.setItem('verra.design.catalog.wine.plan',JSON.stringify([[],[],[],['红酒']]));
      window.dispatchEvent(new Event('focus'));
    });
    await badge.filter({hasText:/^2$/}).waitFor();
    await page.goto(server.url + '/?tab=plans');
    await page.getByText('长桌宴会').waitFor();
    expect(await badge.count()).toBe(0);
  } finally { await page.close(); }
});

test('首页屏外图片延迟请求，图片未完成时单击即可进入设计', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const images = [];
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  try {
    await page.route('**/*', async route => {
      if (route.request().resourceType() !== 'image') return route.continue();
      images.push(decodeURIComponent(route.request().url()));
      await pending;
      await route.abort();
    });
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-photo=venue] img').waitFor({timeout:3000});
    for (let i = 0; i < 100 && !images.some(url => url.includes('cover-destination')); i++) await page.waitForTimeout(20);
    expect(images.some(url => /home\/styles|uploads\/crawled/.test(url))).toBe(false);
    expect(images.find(url => url.includes('cover-destination'))).not.toContain('w=3840');
    await page.getByRole('button',{name:/上滑探索/}).tap();
    await page.locator('#venues a[href*="style=meadow"]').tap();
    await page.waitForURL('**/design?category=venue&style=meadow', {waitUntil:'commit', timeout:10000});
    release();
    await page.goto(server.url + '/#wedding-team', {waitUntil:'domcontentloaded'});
    await page.locator('#wedding-team').waitFor();
    await page.getByRole('button',{name:/上滑探索/}).tap();
    await page.locator('#wedding-team li img').first().waitFor({timeout:5000});
  } finally { release(); await page.close(); }
});

test('设计跳转不等网络响应就显示骨架，单次点击只发起一次导航', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  let requests = 0;
  try {
    await page.route('**/design?**', async route => {
      requests++;
      await pending;
      await route.continue();
    });
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button',{name:/上滑探索/}).tap();
    await page.locator('#venues a[href*="style=meadow"]').tap();
    const skeleton = page.getByRole('status',{name:'设计页加载中'});
    await skeleton.waitFor({timeout:1000});
    expect(await skeleton.innerText()).toBe('');
    expect(await skeleton.locator('[class*="bg-cover"]').count()).toBe(1);
    expect(await skeleton.locator('[class*="animate-spin"]').count()).toBe(0);
    release();
    await verifyScene(page);
    expect(await skeleton.count()).toBe(0);
    expect(requests).toBe(1);
  } finally { release(); await page.close(); }
});

test('order 我的方案无内容时展示与首页我的方案相同的空态', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(server.url + '/old-design');
    await page.getByRole('link', { name: '我的方案', exact: true }).click();
    await page.waitForURL(server.url + '/order?source=design');
    await page.getByRole('heading', { name: '从一份灵感开始' }).waitFor({ timeout: 3000 });
    expect(await page.getByText('挑选喜欢的场地、花艺或礼服', { exact: false }).count()).toBe(1);
    expect(await page.getByText('暂无已选环节').count()).toBe(0);
    await page.getByRole('link', { name: '开始设计', exact: true }).click();
    await page.waitForURL(url => url.pathname.endsWith('/design'));
    await verifyScene(page);
  } finally { await page.close(); }
});

test('方案空态提供设计入口，窄屏按钮不被底栏遮挡', async () => {
  const page = await browser.newPage({viewport:{width:320,height:568}});
  try {
    await page.goto(server.url+'/?tab=plans');
    const start = page.getByRole('link',{name:'开始设计',exact:true});
    await start.waitFor({timeout:3000});
    for (const [width,height] of [[320,568],[516,805]]) {
      await page.setViewportSize({width,height});
      const box = await start.boundingBox();
      expect(box.y+box.height).toBeLessThan((await page.locator('nav').boundingBox()).y);
    }
    await start.click();
    await page.locator('#venues').waitFor();
  } finally { await page.close(); }
});

test('首页横滑卡片隐藏滚动条并保留横向滚动', async () => {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  try {
    await page.goto(server.url + '/');
    await page.getByRole('button',{name:/上滑探索/}).click();
    const track = page.locator('#venue-preview ul');
    const styles = await track.evaluate(node => [
      getComputedStyle(node).scrollbarWidth,
      getComputedStyle(node, '::-webkit-scrollbar').display,
      getComputedStyle(node).overflowX,
    ]);
    expect(styles).toEqual(['none','none','auto']);
    await track.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    expect(await track.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
  } finally { await page.close(); }
});

test('设计页隐藏滚动条且保留横滑和弹窗滚动', async () => {
  const page = await browser.newPage({viewport:{width:320,height:568}});
  try {
    for (const path of ['/old-design','/old-design?category=venue&style=chapel']) {
      await page.goto(server.url + path);
      const rail = page.locator('[data-categories]').first();
      await rail.waitFor();
      expect(await rail.evaluate(el => { el.scrollLeft = el.scrollWidth; return el.scrollLeft; })).toBeGreaterThan(0);
      await page.getByRole('button',{name:'查看全部主选项'}).click();
      await page.locator('dialog[open]').first().waitFor();
      const visible = await page.evaluate(() => [...document.querySelectorAll('html,body,main,main *,dialog,dialog *')]
        .filter(el => el === document.documentElement || el.matches('dialog,textarea') || /auto|scroll/.test(getComputedStyle(el).overflow))
        .filter(el => getComputedStyle(el).scrollbarWidth !== 'none' || getComputedStyle(el,'::-webkit-scrollbar').display !== 'none')
        .map(el => el.tagName));
      expect(visible).toEqual([]);
    }
  } finally { await page.close(); }
});

test('全站滚动条隐藏且页面仍可滚动', async () => {
  const page = await browser.newPage({viewport:{width:390,height:720}});
  try {
    for (const path of ['/', '/?tab=plans', '/?tab=mine', '/listing?category=venue', '/order']) {
      await page.goto(server.url + path, {waitUntil:'domcontentloaded'});
      const exposed = await page.evaluate(() => Array.from(document.querySelectorAll('*'))
        .filter(el => el === document.documentElement || el.matches('dialog,textarea') || /auto|scroll/.test(getComputedStyle(el).overflow))
        .filter(el => getComputedStyle(el).scrollbarWidth !== 'none' || getComputedStyle(el,'::-webkit-scrollbar').display !== 'none')
        .map(el => el.tagName));
      expect({path,exposed}).toEqual({path,exposed:[]});
      if (path === '/') {
        await page.locator("#venues").waitFor();
        await page.mouse.wheel(0, 720);
        await page.waitForFunction(() => document.querySelector('[data-current=true]')?.dataset.step === '1', null, {timeout:2000});
      }
    }
  } finally { await page.close(); }
},30000);

test('宽屏下编排引导居中，灵感边框在按钮内侧', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 778 }, reducedMotion: 'reduce' });
  try {
    for (const path of ['/old-design', '/old-design?category=venue&style=chapel']) {
      await page.goto(server.url + path, { waitUntil: 'domcontentloaded' });
      const start = page.getByRole('button', { name: '开始编排' });
      await start.waitFor({ timeout: 4000 });
      const panel = await page.locator('[data-drop]').boundingBox();
      const title = await page.locator('[data-drop] h1').boundingBox();
      const button = await start.boundingBox();
      expect(button.x + button.width / 2).toBeCloseTo(panel.x + panel.width / 2, 0);
      expect((title.y + button.y + button.height) / 2).toBeCloseTo(panel.y + panel.height / 2, 0);
      if (path.includes('category=venue')) expect(await page.locator('[data-ideas] button').count()).toBe(0);
      else expect(await page.locator('[data-ideas] button').first().evaluate(el => getComputedStyle(el).boxShadow)).toContain('inset');
    }
  } finally { await page.close(); }
});

test('宽屏下报价详情和商家列表居中，手机端保留底部面板', async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  try {
    await page.addInitScript(() => localStorage.setItem('verra.design.chapels.v1.plan', JSON.stringify([[], [], [], ['花门']])));
    await page.goto(server.url + '/?tab=plans', { waitUntil: 'domcontentloaded' });
    for (const width of [390, 1024, 1440]) {
      await page.setViewportSize({ width, height: 778 });
      for (const name of [/报价商家/, '查看更多']) {
        await page.getByRole('button', { name }).first().click();
        const dialog = page.getByRole('dialog');
        const box = await dialog.boundingBox();
        expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
        expect(box.y + box.height * (width < 1024 ? 1 : 0.5)).toBeCloseTo(width < 1024 ? 778 : 389, 0);
        expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        if (width >= 1024 && name instanceof RegExp) {
          const cover = await dialog.locator('article img').boundingBox();
          expect(cover.height).toBeCloseTo(box.height, 0);
          expect(cover.width).toBeLessThan(box.width / 2);
        }
        await dialog.getByRole('button', { name: '关闭' }).click();
      }
    }
  } finally { await page.close(); }
});

test('超大屏工作台完整展示主选项和灵感，输入框与右栏对齐', async () => {
  const page = await browser.newPage({viewport:{width:2560,height:1290}});
  try {
    await page.goto(server.url + '/old-design?category=wedding-team&style=luxury', {waitUntil:'domcontentloaded'});
    await page.locator('[data-ideas] button[data-original-id]').first().waitFor();
    const left = await page.locator('[data-drop]').boundingBox();
    const rail = await page.locator('[data-categories]').boundingBox();
    const footer = await page.locator('main footer').boundingBox();
    expect(left.x).toBeLessThan(400);
    expect(left.height).toBeGreaterThan(700);
    expect(rail.x - footer.x).toBeCloseTo(footer.x + footer.width - rail.x - rail.width, 0);
    expect(footer.y + footer.height).toBeLessThanOrEqual(1290);
    expect(await page.locator('[data-ideas]').evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth))).toBe(true);
    expect(await page.locator('[data-categories] button').evaluateAll(cards => cards.filter(el => el.getBoundingClientRect().right <= el.parentElement.getBoundingClientRect().right + 1).length)).toBeGreaterThanOrEqual(3);
  } finally { await page.close(); }
});

test('详情弹窗骨架在慢请求时显示，关闭再打开可重试并独立加载图片', async () => {
  const page = await browser.newPage({viewport:{width:1600,height:900}, reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  let release, showImage;
  const pending = new Promise(resolve => { release = resolve; });
  const photo = new Promise(resolve => { showImage = resolve; });
  try {
    await page.goto(server.url + '/old-design?category=venue&style=chapel');
    await page.route('**/api/design/chapels/*', async route => {
      await pending;
      await route.fulfill({status:503});
    });
    const open = page.locator('[data-categories] button').first();
    await open.click();
    const panel = page.locator('dialog[aria-labelledby="detail-name"]');
    const skeleton = panel.getByRole('status',{name:'正在加载详情'});
    await skeleton.waitFor();
    await panel.getByRole('button',{name:'关闭详情'}).click();
    await panel.waitFor({state:'hidden'});
    release();
    await open.click();
    const retry = panel.getByText('加载失败，点击重试');
    await retry.waitFor();
    await page.route('**/test-detail.svg', async route => {
      await photo;
      await route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"/>'});
    });
    await page.route('**/api/design/chapels/*', route => route.fulfill({json:{
      description:'已加载介绍', photos:['/test-detail.svg'], groups:[],
    }}));
    await retry.click();
    await panel.getByText('已加载介绍').waitFor();
    expect(await skeleton.count()).toBe(0);
    const placeholder = panel.locator('[data-photo-loading]');
    await placeholder.waitFor();
    showImage();
    await placeholder.waitFor({state:'detached'});
  } finally { release(); showImage(); await page.close(); }
});

test('宽屏 3D 设计加载封面与实际漫游区域对齐', async () => {
  for (const width of [1440, 2560]) {
    const page = await browser.newPage({viewport:{width,height:width === 1440 ? 900 : 1318}});
    page.setDefaultTimeout(5000);
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    try {
      await page.route('**/design?**', async route => { await pending; await route.continue(); });
      await page.goto(server.url + '/#6');
      await page.locator('a[href*="style=roses"]').click();
      const loading = page.getByRole('status',{name:'设计页加载中'});
      await loading.waitFor();
      const before = await loading.boundingBox();
      release();
      await verifyScene(page);
      const after = await page.locator('iframe').boundingBox();
      expect(before).toEqual(after);
      expect(after).toEqual({ x: 0, y: 0, ...page.viewportSize() });
    } finally { release(); await page.close(); }
  }
});

test('放大图点击左右或上下留白只关闭图集，点击图片和切换按钮不关闭', async () => {
  const page = await browser.newPage({viewport:{width:1800,height:900},hasTouch:true});
  page.setDefaultTimeout(5000);
  try {
    await page.goto(server.url + '/old-design?category=venue&style=chapel');
    await page.route('**/api/design/chapels/*', route => route.fulfill({json:{
      description:'图集测试', groups:[], photos:[1,2].map(n =>
        'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="red" id="p'+n+'"/></svg>')),
    }}));
    await page.locator('[data-categories] button').first().click();
    const detail = page.locator('dialog[aria-labelledby="detail-name"]');
    const viewer = detail.locator('dialog[open]');
    for (const [width,height,x,y] of [[1800,900,80,400],[1800,900,1650,850],[390,844,190,90],[390,844,190,690]]) {
      await page.setViewportSize({width,height});
      await detail.getByRole('button',{name:'查看第 1 张照片'}).click();
      await viewer.getByRole('button',{name:'下一张'}).click();
      await viewer.locator('img').evaluate(img=>img.decode());
      await page.mouse.click(width/2,height/2);
      expect(await viewer.isVisible()).toBe(true);
      if (width<500) await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
      expect(await viewer.isVisible()).toBe(false);
      expect(await detail.isVisible()).toBe(true);
    }
  } finally { await page.close(); }
});

test('详情主图点击放大当前照片，拖动和箭头只翻页', async () => {
  const page = await browser.newPage({viewport:{width:1600,height:900},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(4000);
  try {
    await page.goto(server.url + '/old-design?category=venue&style=chapel');
    await page.locator('[data-categories] button').first().click();
    const panel = page.locator('dialog[aria-labelledby="detail-name"]');
    const track = panel.locator('[data-carousel]');
    const viewer = panel.locator('dialog[open]');
    const photos = track.locator('img:not([aria-hidden=true])');
    await photos.nth(2).waitFor({state:'attached'});
    await panel.getByRole('button',{name:'下一张',exact:true}).click();
    expect(await viewer.count()).toBe(0);
    await track.click();
    await viewer.waitFor();
    expect(await viewer.locator('img').getAttribute('src')).toBe(await photos.nth(1).getAttribute('src'));
    await page.keyboard.press('Escape');
    await viewer.waitFor({state:'hidden'});
    const box = await track.boundingBox();
    await page.mouse.move(box.x+300,box.y+150);
    await page.mouse.down();
    await page.mouse.move(box.x+130,box.y+150,{steps:6});
    await page.mouse.up();
    expect(await viewer.count()).toBe(0);
    await track.tap();
    await viewer.waitFor();
    expect(await viewer.locator('img').getAttribute('src')).toBe(await photos.nth(2).getAttribute('src'));
    await viewer.getByRole('button',{name:'关闭图集'}).click();
    expect(await panel.isVisible()).toBe(true);
  } finally { await page.close(); }
});

test('灵感面板随软键盘可见区域移动，收起后恢复原位并保留草稿', async () => {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(4000);
  try {
    await page.goto(server.url + '/old-design?category=wedding-team&style=intimate');
    await page.getByRole('textbox',{name:'自定义环节'}).tap();
    const sheet = page.locator('[data-tag-sheet]');
    const field = sheet.getByRole('textbox');
    await field.fill('花园婚礼');
    const original = await sheet.boundingBox();
    for (const [height,offset] of [[460,0],[360,75],[420,0],[844,0]]) {
      await page.evaluate(async ([height,offset]) => {
        const viewport = window.visualViewport;
        Object.defineProperties(viewport,{
          height:{configurable:true,value:height},
          offsetTop:{configurable:true,value:offset},
        });
        viewport.dispatchEvent(new Event('resize'));
        viewport.dispatchEvent(new Event('scroll'));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      },[height,offset]);
      const box = await sheet.boundingBox();
      const form = await sheet.locator('form').boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(offset - 1);
      expect(box.y + box.height).toBeCloseTo(offset + height,0);
      expect(form.y + form.height).toBeLessThanOrEqual(offset + height);
    }
    expect(await sheet.boundingBox()).toEqual(original);
    expect(await field.inputValue()).toBe('花园婚礼');
    await sheet.getByRole('button',{name:'关闭婚礼灵感'}).tap();
    await sheet.waitFor({state:'detached'});
  } finally { await page.close(); }
});

test('灵感接口同源校验支持代理 HTTPS 与本地 HTTP，拒绝跨域及协议不符', async () => {
  const local = await startNextServer({
    ...process.env, INSPIRATION_MODE: 'rules', ADMIN_DATABASE_URL: 'postgres://localhost/unused',
  });
  try {
    // 空输入通过来源校验后应进入参数校验（400），不会读写数据库。
    const post = async (origin, proto) => (await fetch(local.url + '/api/design/inspiration', {
      method: 'POST', body: '{}', headers: {
        'Content-Type': 'application/json', ...(origin && { origin }),
        ...(proto && { 'X-Forwarded-Proto': proto }),
      },
    })).status;
    const https = local.origin.replace('http:', 'https:');
    expect(await post(https, 'https')).toBe(400);
    expect(await post(local.origin)).toBe(400);
    expect(await post(local.origin, 'https')).toBe(403);
    expect(await post('https://example.org', 'https')).toBe(403);
    expect(await post('', 'https')).toBe(403);
  } finally { await local.close(); }
});

test('生成选项跨页面打开同一份 Pad：设计卡、全部设计要素、我的方案', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(3500);
  try {
    await page.goto(server.url + '/');
    await page.evaluate(() => {
      const card = { id:'idea-ice', name:'冰雪婚礼', category:'venue', kind:'web', keywords:['雪景'],
        image:'', description:'冰雕环绕的仪式区', reason:'喜欢雪景',
        pad:{fit:'冰灯映照',suggestion:'蓝调时刻入场',check:'确认开放时间'},
        sources:[{title:'冰雪介绍',url:'https://example.org/ice'}] };
      localStorage.setItem('verra.design.catalog.venue.plan',JSON.stringify([[],[],[],[card.name]]));
      localStorage.setItem('vv.inspiration.venue.name.'+card.name,card.id);
      localStorage.setItem('vv.inspiration.venue.card.'+card.id,JSON.stringify(card));
    });
    const check = async root => {
      await root.getByRole('button',{name:/冰雪婚礼/}).filter({hasText:'冰雪婚礼'}).first().click();
      const pad = page.locator('dialog[open]').filter({hasText:'冰雕环绕的仪式区'}).last();
      for (const text of ['冰灯映照','蓝调时刻入场','确认开放时间','冰雪介绍']) await pad.getByText(text,{exact:false}).waitFor();
      await pad.getByLabel('关闭详情').click();
    };
    await page.goto(server.url + '/old-design?category=venue');
    await check(page.locator('[data-plan-row]'));
    await page.getByRole('button',{name:'全部设计要素'}).click();
    await check(page.getByRole('dialog',{name:'全部设计要素'}));
    await page.goto(server.url + '/?tab=plans');
    await check(page);
    await page.evaluate(() => {
      const key = 'vv.inspiration.venue.card.idea-ice';
      const card = JSON.parse(localStorage.getItem(key));
      card.landmark = { city:'哈尔滨', address:'哈尔滨冰雪大世界' };
      localStorage.setItem(key, JSON.stringify(card));
    });
    await page.goto(server.url + '/order?category=venue');
    await page.getByRole('button',{name:/冰雪婚礼/}).first().click();
    const detail = page.locator('dialog[open]');
    await detail.getByText('哈尔滨冰雪大世界',{exact:true}).waitFor();
    await detail.getByText('蓝调时刻入场').waitFor();
  } finally { await page.close(); }
});

test('设计页直接输入场地想法调用模型，生成中扫光，完成后仅显示简洁卡片', async () => {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(3500);
  try {
    await page.route('**/api/design/inspiration', async route => {
      if (route.request().method() === 'GET') return route.fulfill({json:{enabled:true,categories:['venue']}});
      if (!route.request().postDataJSON().requestId) return route.fulfill({json:{count:0}});
      await new Promise(resolve => setTimeout(resolve,500));
      await route.fulfill({json:{mode:'qwen',intent:{keywords:['雪景'],exclude:[]},cards:['冰湖','雪松'].map(name =>
        ({id:name,name,category:'venue',kind:'concept',description:'雪景仪式',reason:'冬季',keywords:[],illustrative:true}))}});
    });
    await page.goto(server.url+'/old-design?category=venue&style=meadow');
    const field=page.getByLabel('自定义环节');
    await field.fill('想去雪地办婚礼');
    await field.evaluate(el=>el.form.requestSubmit());
    await page.locator('[data-card-skeleton]').waitFor();
    const cards=page.locator('.inspiration-option');
    await cards.nth(1).waitFor();
    expect(await cards.evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).animationDelay))).toEqual(['0s','0.08s']);
    expect(await page.locator('[data-tag-sheet]').innerText()).not.toMatch(/想去雪地办婚礼|千问|我理解的婚礼需求/);
  } finally { await page.close(); }
});

test('旧加拿大卡片不再展示示意图、单体场地模板或虚假街址',async()=>{
  const page=await browser.newPage({viewport:{width:515,height:805}});
  try {
    await page.goto(server.url+'/');
    await page.evaluate(()=>{
      const card={id:'ca',name:'加拿大',category:'venue',illustrative:true,reason:'地标景观',description:'目的地介绍',
        landmark:{address:'加拿大',city:''},pad:{fit:'从远处观察加拿大的整体轮廓',suggestion:'保留地标全貌的远景'}};
      localStorage.setItem('vv.inspiration.venue.card.ca',JSON.stringify(card));
      localStorage.setItem('vv.inspiration.venue.name.加拿大','ca');
      localStorage.setItem('verra.design.catalog.venue.plan',JSON.stringify([[],[],[],['加拿大']]));
    });
    await page.goto(server.url+'/?tab=plans');
    await page.getByRole('button',{name:/加拿大/}).first().click();
    const detail=page.locator('dialog[open]');
    await detail.getByText('目的地介绍').waitFor();
    expect(await detail.innerText()).not.toMatch(/示意图|场地特色|整体轮廓|地标全貌|地点/);
    expect(await detail.locator('#detail-label').count()).toBe(0);
  } finally {await page.close();}
});

test('深海秘境只推荐厅内布置，三视角支持组合、对比、撤销和失败回退',async()=>{
  const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  try {
    const requests=[];
    page.on('request', req=>{if(/\/api\/design\/(scene|inspiration)/.test(req.url())) requests.push(req.method());});
    const button=name=>page.getByRole('button',{name,exact:true});
    const hero=page.locator('[data-scene] img').first();
    const expectImage=async file=>page.locator('[data-scene] img[src$="/'+file+'.webp"]').first().waitFor();
    const field=page.locator('footer textarea');
    await page.goto(server.url+'/old-design?category=venue');
    await button('开始编排').waitFor();
    expect(await page.locator('[data-ideas] button').count()).toBe(0);
    await button('查看全部灵感').click();
    expect(await page.getByRole('dialog').innerText()).toContain('先选一个主选项');
    await button('关闭').click();
    await button('深海秘境').click();
    await button('加入').click();
    await expectImage('a');
    expect(await page.locator('[data-ideas] button').count()).toBe(4);
    for (const name of ['查看全部灵感','加入更多']) {
      await button(name).click();
      const panel=page.getByRole('dialog',{name:'推荐灵感'});
      expect(await panel.locator('a,[data-original-id]').count()).toBe(0);
      expect(await panel.getByRole('button').count()).toBe(5);
      await panel.getByRole('button',{name:'关闭'}).click();
    }
    const ids=()=>page.evaluate(()=>localStorage.getItem('verra.design.catalog.venue'));
    const original=await ids();
    await button('粉色花路').click();
    await expectImage('a-pink');
    const pink=await hero.getAttribute('src');
    await button('恢复').click();
    await expectImage('a');
    await field.fill('把过道两边的花换成粉色，桌花别动');
    await button('发送').click();
    await expectImage('a-pink');
    expect(await hero.getAttribute('src')).toBe(pink);
    await field.fill('天幕换成紫色，保留粉色花路');
    await field.press('Enter');
    await expectImage('a-mix');
    await button('通道花艺').click();
    await expectImage('b-pink');
    await button('对比标准图').click();
    await expectImage('b');
    await button('返回效果').click();
    await expectImage('b-pink');
    await button('撤销').click();
    await button('全厅正面').click();
    await expectImage('a-pink');
    await field.fill('换个教堂');
    await field.press('Enter');
    await page.getByText('请在主选项中切换场地').waitFor();
    expect(await field.inputValue()).toBe('换个教堂');
    expect(await ids()).toBe(original);
    for(const width of [375,1440]) {
      await page.setViewportSize({width,height:900});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
    await button('恢复').click();
    await expectImage('a');
    await page.route('**/a-violet.webp',route=>route.abort());
    await field.fill('紫色天幕');
    await field.press('Enter');
    await page.getByText(/图片加载失败/).first().waitFor();
    await expectImage('a');
    expect(await field.inputValue()).toBe('紫色天幕');
    expect(requests).toEqual([]);
  } finally {await page.close();}
},30000);

test('场地深链、历史多选和拖入灵感不改变原选择',async()=>{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  try {
    const path=server.url+'/old-design?category=venue';
    const id='design-deep-sea-10034811';
    const key='verra.design.catalog.venue';
    await page.goto(path);
    const other=(await (await page.request.get(server.url+'/api/design/catalog/venue')).json()).items.find(item=>item.id!==id);
    await page.evaluate(([key,other])=>{
      localStorage.setItem(key,JSON.stringify([other]));
      localStorage.setItem(key+'.summary',JSON.stringify({suggestions:[other]}));
    },[key,other.id]);
    await page.goto(path+'&venue='+id);
    await page.locator('[data-scene]').waitFor();
    expect(await page.locator('[data-ideas]').allTextContents()).not.toContain(other.name);
    await page.getByRole('button',{name:'粉色花路'}).dragTo(page.locator('[data-drop]'));
    await page.locator('[data-scene] img[src$="a-pink.webp"]').waitFor();
    expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual([id,other.id]);
    await page.reload();
    await page.getByText(/请选择一处场地/).first().waitFor();
    await page.getByRole('button',{name:'全部设计要素'}).click();
    await page.getByRole('button',{name:'预览此场地'}).click();
    await page.locator('[data-scene] img[src$="/a.webp"]').waitFor();
    await page.getByRole('button',{name:'清空',exact:true}).click();
    await page.getByRole('button',{name:'确认清空'}).click();
    expect(await page.locator('[data-scene]').count()).toBe(0);
    expect(await page.locator('[data-ideas] button').count()).toBe(0);
  } finally {await page.close();}
},30000);

test('标准图缺失可重试，切换场地后不接收旧厅迟到的图片',async()=>{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const button=name=>page.getByRole('button',{name,exact:true});
  let release;
  const delayed=new Promise(resolve=>{release=resolve;});
  try {
    await page.route('**/c.webp',route=>route.abort(),{times:1});
    await page.goto(server.url+'/old-design?category=venue&venue=design-deep-sea-10034811');
    await page.getByText('标准图加载失败').waitFor();
    expect(await page.locator('[data-scene]').count()).toBe(0);
    await button('重试').click();
    await page.locator('[data-scene]').waitFor();
    await page.route('**/a-pink.webp',async route=>{ await delayed; await route.continue().catch(()=>{}); });
    await button('粉色花路').click();
    await page.getByText(/正在更新全厅正面/).waitFor();
    await page.locator('[data-categories] button').nth(1).click();
    await button('加入').click();
    release();
    await page.getByText('当前场地暂无标准图或可用布置灵感').waitFor();
    expect(await page.locator('[data-scene]').count()).toBe(0);
    expect(await page.locator('[data-ideas] button').count()).toBe(0);
    await button('加入更多').click();
    expect(await page.getByRole('dialog').locator('a,img').count()).toBe(0);
  } finally {release();await page.close();}
},30000);


async function mobileScenePage(path='/design?category=venue&venue=chateau-de-la-pascalette') {
  const page = await browser.newPage({ viewport:{width:390,height:804}, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
  page.setDefaultTimeout(9000);
  await page.goto(server.url+path);
  const scene=page.frameLocator('iframe');
  await scene.locator('#startDesign').tap();
  await scene.locator('#quickList button').first().waitFor();
  return {page,scene};
}

function sceneKeyboard(page){
  const viewport=(height,offsetTop,event='resize')=>page.evaluate(([height,offsetTop,event])=>{
    const vv=window.visualViewport;
    Object.defineProperties(vv,{height:{configurable:true,value:height},offsetTop:{configurable:true,value:offsetTop}});
    if(event)vv.dispatchEvent(new Event(event));
  },[height,offsetTop,event]);
  const visible=(height,top)=>page.waitForFunction(([height,top])=>{
    const doc=document.querySelector('iframe').contentDocument;
    const panel=doc.querySelector('#ideaSheet').getBoundingClientRect();
    return Math.abs(panel.bottom-top-height)<2 && panel.top>=top-1 &&
      ['#intent','#submit'].every(id=>{
        const box=doc.querySelector(id).getBoundingClientRect();
        return box.height>0 && box.bottom<=top+height && box.top>=top;
      });
  },[height,top],{timeout:2400});
  return {viewport,visible};
}

test('场景键盘按顶层可见区域避让，输入法组字不提交，键盘收起恢复',async()=>{
  const {page,scene}=await mobileScenePage();
  const {viewport,visible}=sceneKeyboard(page);
  try {
    await scene.locator('#inputSlot').tap();
    const input=scene.getByRole('textbox',{name:'写下你的婚礼想法'});
    await input.fill('花园婚礼');
    await input.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true})));
    expect(await input.inputValue()).toBe('花园婚礼');
    for(const [height,offsetTop] of [[355,0],[282,63],[804,0]]){
      await viewport(height,offsetTop,offsetTop?'scroll':'resize');
      await visible(height,offsetTop);
    }
    expect(await input.inputValue()).toBe('花园婚礼');
  } finally {await page.close();}
},25000);

test('深海场景键盘点完成后重新聚焦和关闭重开，延迟更新视口也能保留草稿和发送按钮',async()=>{
  const {page,scene}=await mobileScenePage('/design');
  const field=scene.locator('#intent');
  const sheet=scene.locator('#ideaSheet');
  const {viewport,visible}=sceneKeyboard(page);
  // 让 focus 或 blur 的首帧先结束，再模拟没有补发 resize 事件的最终读数。
  const delayedViewport=async(height,top)=>{
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await viewport(height,top,null);
    await visible(height,top);
    expect(await field.inputValue()).toBe('蓝色海底婚礼');
  };
  try {
    await scene.locator('#inputSlot').tap();
    await field.fill('蓝色海底婚礼');
    await viewport(360,0);
    await visible(360,0);
    await field.blur();
    await viewport(804,0);
    await visible(804,0);
    await field.tap();
    // 可见高度仍是整屏时，先按刚才的实测空间摆放，避免键盘立即挡住输入框。
    await visible(360,0);
    await delayedViewport(302,44);
    await field.blur();
    await delayedViewport(804,0);
    await scene.locator('#closeSheet').tap();
    await sheet.waitFor({state:'hidden'});
    await scene.locator('#inputSlot').tap();
    await delayedViewport(328,21);
    expect(await field.evaluate(el=>el===el.ownerDocument.activeElement)).toBe(true);
  } finally {await page.close();}
},30000);

test('场景推荐点按即生效，收起和刷新都保留选择，没有采用浮条',async()=>{
  const {page,scene}=await mobileScenePage();
  try {
    const idea=scene.locator('#quickList button').filter({hasText:'明亮花园'}).first();
    await idea.tap();
    expect(await scene.locator('#pick').count()).toBe(0);
    expect(await idea.getAttribute('aria-pressed')).toBe('true');
    await scene.locator('#fold').tap();
    await page.reload();
    await scene.locator('#startDesign').tap();
    await idea.waitFor();
    expect(await idea.getAttribute('aria-pressed')).toBe('true');
    await scene.getByRole('button',{name:'返回列表'}).tap();
    await page.waitForURL(server.url+'/listing?category=venue');
  } finally {await page.close();}
},25000);
