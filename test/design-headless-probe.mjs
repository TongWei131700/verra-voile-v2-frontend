// 诊断辅助：headless shell 下逐步复现 design 施皮茨用例，定位超时挂起点。
import { chromium } from 'playwright-core';
const exe = process.env.CHROME_EXECUTABLE_PATH || undefined;
const origin = process.env.PROBE_ORIGIN || 'http://127.0.0.1:3199';
const b = await chromium.launch({ executablePath: exe });
const page = await b.newPage({ viewport: { width: 516, height: 805 } });
await page.emulateMedia({ reducedMotion: 'reduce' });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.PROBE_THROTTLE || 1) });
page.setDefaultTimeout(8000);
const log = m => console.log('STEP', m);
try {
  await page.goto(origin + '/design?category=venue&style=chapel', { waitUntil: 'domcontentloaded' });
  log('goto');
  const response = page.waitForResponse(r => r.url().endsWith('/api/design/chapels/schloss-spiez'));
  await page.getByText('施皮茨城堡', { exact: true }).first().click();
  log('click');
  const panel = page.locator('dialog[aria-labelledby="detail-name"]');
  await panel.getByText('仪式空间', { exact: true }).waitFor();
  log('panel');
  const detail = await (await response).json();
  log('api');
  await panel.locator('[data-carousel] img:not([aria-hidden=true])').first().evaluate(img => img.decode());
  log('decode');
  const slide = i => page.waitForFunction(i => {
    const track = document.querySelector('dialog [data-carousel]');
    return Math.abs(track.scrollLeft - track.clientWidth * (i + 1)) < 1;
  }, i, { timeout: 10000 });
  await panel.getByRole('button', { name: '下一张', exact: true }).click();
  await slide(1); log('slide1');
  await panel.getByRole('button', { name: '上一张', exact: true }).click(); await slide(0); log('slide0');
  await panel.getByRole('button', { name: '上一张', exact: true }).click(); await slide(2); log('slide2');
  await panel.getByRole('button', { name: '下一张', exact: true }).click(); await slide(0); log('slide0b');
  const hero = panel.locator('[data-carousel]');
  const box = await hero.boundingBox();
  for (const direction of [-1, 1]) {
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + direction * 130, y, { steps: 8 });
    log('drag' + direction + ' mod=' + await hero.evaluate(el => Math.abs(el.scrollLeft % el.clientWidth)));
    await page.mouse.up();
    await slide(direction === -1 ? 1 : 0); log('drag-slide' + direction);
  }
  await panel.getByRole('button', { name: '下一张', exact: true }).click();
  await slide(1);
  log('mid-slide');
  await page.mouse.move(box.x + 240, box.y + 120);
  await page.mouse.down();
  const held = await hero.evaluate(el => el.scrollLeft);
  await page.mouse.move(box.x + 252, box.y + 120);
  log('held-delta=' + Math.abs(await hero.evaluate(el => el.scrollLeft) - held + 12));
  await page.mouse.move(box.x + 420, box.y + 120);
  await page.mouse.up();
  await slide(0); log('held-slide0');
  const closeButton = panel.getByRole('button', { name: '关闭详情' });
  const initialPosition = await closeButton.boundingBox();
  const gallery = panel.locator('section').filter({ has: page.getByRole('heading', { name: '图集' }) });
  await gallery.locator('h3').scrollIntoViewIfNeeded();
  const tiles = gallery.locator('button[aria-label^="查看第"]');
  await tiles.first().waitFor();
  log('tiles=' + await tiles.count());
  await panel.getByRole('button', { name: '查看第 1 张照片' }).click();
  await panel.locator('dialog img').evaluate(img => img.decode());
  log('photo-open');
  await page.keyboard.press('Escape');
  for (let i = 0; i < Math.ceil(detail.photos.length / 6); i++) {
    await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await gallery.getByRole('button', { name: '查看第 ' + Math.min((i + 1) * 6, detail.photos.length) + ' 张照片' }).waitFor();
    log('batch' + i);
  }
  await closeButton.click({ trial: true });
  log('trial-close');
  await gallery.locator('h3').scrollIntoViewIfNeeded();
  await gallery.getByRole('button', { name: '查看第 1 张照片' }).waitFor();
  log('back-top');
  await panel.getByRole('button', { name: '关闭详情' }).click();
  log('DONE');
} catch (error) {
  console.log('FAILED_AT', String(error.message).split('\n')[0]);
} finally { await b.close(); }
