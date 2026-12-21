// 诊断辅助：headless 下复现 home-scroll tap 用例，记录指针/点击事件是否被 preventDefault。
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
const p = await b.newPage({ viewport: { width: 515, height: 804 }, hasTouch: true, reducedMotion: 'reduce' });
p.setDefaultTimeout(3000);
const origin = process.env.PROBE_ORIGIN || 'http://127.0.0.1:3199/verravoile';
await p.goto(origin + '/#13');
const link = p.locator('[data-photo] a');
await p.locator('[data-photo="travel-photo"] a').waitFor();
const box = await link.boundingBox();
const client = await p.context().newCDPSession(p);
for (const [i, dy] of [0, 24, 60, 100].entries()) {
  await client.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 - dy }] });
}
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await p.waitForFunction(() => location.hash === '#14');
for (const category of ['venue', 'wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']) {
  await p.keyboard.press('ArrowRight');
  await p.locator('[data-photo="' + category + '"] a').waitFor();
  if (category !== 'travel-photo') await p.keyboard.press('ArrowRight');
}
await p.waitForFunction(() => {
  const el = document.querySelector('[data-photo="travel-photo"]');
  const t = el?.style.transform;
  const s = el?.dataset.settled === t;
  if (el) el.dataset.settled = t ?? '';
  return s;
}, null, { polling: 150 });
await p.evaluate(() => {
  window.__ev = [];
  const el = document.querySelector('[data-photo="travel-photo"] a');
  for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend'])
    el.addEventListener(type, e => window.__ev.push(type + ':prevented=' + e.defaultPrevented + ':detail=' + e.detail), true);
});
await link.tap();
await p.waitForTimeout(1500);
console.log('events', await p.evaluate(() => window.__ev));
console.log('url', p.url());
await b.close();
