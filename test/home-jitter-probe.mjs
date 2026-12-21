// 诊断辅助：桌面真实页面逐帧监测 lite 开关与主图位置跳变（小位移后突现大位移=snap）。
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.goto('http://127.0.0.1:3000/#3');
await p.waitForTimeout(1500);
await p.evaluate(() => {
  window.__events = [];
  const prev = new Map();
  const tick = () => {
    const sky = document.querySelector('[data-sky]');
    for (const el of document.querySelectorAll('[data-photo]')) {
      const m = /translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(el.style.transform || '');
      if (!m) continue;
      const x = +m[1], y = +m[2];
      const old = prev.get(el.dataset.photo);
      if (old) {
        const d = Math.hypot(x - old.x, y - old.y);
        if (d > 40 && old.delta < 12) window.__events.push(`SNAP ${el.dataset.photo} ${Math.round(d)}px after ${old.delta.toFixed(1)}px at ${Math.round(performance.now())}ms`);
        prev.set(el.dataset.photo, { x, y, delta: d });
      } else prev.set(el.dataset.photo, { x, y, delta: 0 });
    }
    const lite = sky?.dataset.lite ?? '';
    if (window.__lite !== undefined && window.__lite !== lite) window.__events.push(`LITE FLIP ${window.__lite}->${lite}`);
    window.__lite = lite;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
for (let i = 0; i < 8; i++) {
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(1100);
}
const events = await p.evaluate(() => window.__events);
console.log(events.length ? events.join('\n') : 'NO FLIP / NO SNAP');
await b.close();
