// 0024 任务 3.3：7/30/90 天热度、可比涨幅、过期撤标、跨区域限制与重放一致性。
import { test } from 'node:test';
import assert from 'node:assert/strict';

const heat = await import('../server/discovery/heat.ts');
const NOW = new Date('2026-12-22T12:00:00+08:00');
const daysAgo = n => new Date(NOW.getTime() - n * 86400000).toISOString().slice(0, 10);
const ev = (over = {}) => ({
  place: 'p1', kind: 'heat', stage: null, period_start: daysAgo(25), period_end: daysAgo(20),
  published_on: daysAgo(19), fetched_at: daysAgo(19), value: null, unit: null,
  rank: 1, list_size: 10, agency: '北京市文化和旅游局', scope: '全市', list_id: 'l1', url: 'https://a.cn/1', source: 's1', ...over,
});

test('窗口：默认 30 天，可切 7/90；以统计期结束日计算', () => {
  const e = [ev()]; // period_end 20 天前
  assert.equal(heat.classifyHeat({ evidence: e, now: NOW }).hot, true);
  assert.equal(heat.classifyHeat({ evidence: e, now: NOW, windowDays: 7 }).hot, false);
  assert.equal(heat.classifyHeat({ evidence: e, now: NOW, windowDays: 90 }).hot, true);
  assert.equal(heat.classifyHeat({ evidence: [ev({ period_end: daysAgo(5) })], now: NOW, windowDays: 7 }).hot, true);
  assert.equal(heat.classifyHeat({ evidence: [ev({ period_end: daysAgo(95) })], now: NOW, windowDays: 90 }).hot, false);
});

test('无效材料：未来日期、缺统计期、仅全市总量不得推导景点热度', () => {
  assert.equal(heat.classifyHeat({ evidence: [ev({ period_end: daysAgo(-5) })], now: NOW }).hot, false, '未来日期');
  assert.equal(heat.classifyHeat({ evidence: [ev({ period_end: null, period_start: null })], now: NOW }).hot, false, '缺统计期');
  assert.equal(heat.classifyHeat({ evidence: [ev({ kind: 'observation', rank: null, list_size: null, value: 1790.8, unit: '万人次' })], now: NOW }).hot, false, '仅总量观测');
  assert.equal(heat.classifyHeat({ evidence: [ev({ kind: 'observation', rank: null, list_size: null, value: 50, unit: '万人次' })], now: NOW }).hot, false, '单景点独立客流仅观测');
});

test('近期热门：窗口内来源明确榜单入选；独立计算需≥10 同类样本且前 10%', () => {
  assert.equal(heat.classifyHeat({ evidence: [ev({ rank: 3, list_size: 10 })], now: NOW }).hot, true);
  const rows = [];
  for (let i = 0; i < 12; i++) rows.push(ev({ place: 'p' + i, rank: null, list_size: null, value: 100 - i * 5, unit: '万人次', list_id: 'calc' }));
  const computed = heat.computeHotRanking(rows, NOW, 30);
  assert.equal(computed.get('p0').hot, true, '前 10% 命中');
  assert.equal(computed.get('p0').samples, 12);
  assert.match(computed.get('p0').method, /前10%|top/);
  assert.equal(computed.get('p5')?.hot ?? false, false, '非前 10% 不标热门');
  const few = rows.slice(0, 8);
  assert.equal(heat.computeHotRanking(few, NOW, 30).get('p0')?.hot ?? false, false, '样本不足 10 不独立计算');
});

test('可比涨幅：同机构同口径同天数两期正数才计算，门槛 20% 且净增 1000 人次', () => {
  const prev = ev({ period_start: '2025-05-01', period_end: '2025-05-05', value: 100, unit: '万人次', rank: null, list_size: null, list_id: 'prev' });
  const cur = ev({ period_start: '2026-05-01', period_end: '2026-05-05', value: 130, unit: '万人次', rank: null, list_size: null, list_id: 'cur' });
  const g = heat.growthOf(cur, prev);
  assert.equal(g.comparable, true);
  assert.equal(g.pct, 30);
  assert.equal(g.net, 300000);
  const result = heat.classifyHeat({ evidence: [prev, cur], now: new Date('2026-05-20T12:00:00+08:00'), windowDays: 30 });
  assert.equal(result.rising, true);
  // 低于涨幅门槛
  assert.equal(heat.growthOf({ ...cur, value: 110 }, prev).pct, 10);
  assert.equal(heat.classifyHeat({ evidence: [prev, { ...cur, value: 110 }], now: new Date('2026-05-20T12:00:00+08:00'), windowDays: 30 }).rising, false);
  // 低于净增门槛（人次）
  const smallPrev = { ...prev, value: 1000, unit: '人次' };
  const smallCur = { ...cur, value: 1300, unit: '人次' };
  assert.equal(heat.growthOf(smallCur, smallPrev).net, 300);
  assert.equal(heat.classifyHeat({ evidence: [smallPrev, smallCur], now: new Date('2026-05-20T12:00:00+08:00'), windowDays: 30 }).rising, false);
});

test('不可比：前期为零、不同节日、样本改变、天数不同、机构不同', () => {
  const base = ev({ period_start: '2026-05-01', period_end: '2026-05-05', value: 130, unit: '万人次', rank: null, list_size: null });
  assert.equal(heat.growthOf(base, { ...base, value: 0, period_start: '2025-05-01', period_end: '2025-05-05' }).comparable, false, '前期为零');
  assert.equal(heat.growthOf(base, { ...base, period_start: '2025-10-01', period_end: '2025-10-07', value: 100 }).comparable, false, '不同节日');
  assert.equal(heat.growthOf(base, { ...base, period_start: '2025-05-01', period_end: '2025-05-05', value: 100, scope: '全省' }).comparable, false, '样本范围改变');
  assert.equal(heat.growthOf(base, { ...base, period_start: '2025-05-01', period_end: '2025-05-07', value: 100 }).comparable, false, '天数不同');
  assert.equal(heat.growthOf(base, { ...base, period_start: '2025-05-01', period_end: '2025-05-05', value: 100, agency: '其他机构' }).comparable, false, '机构不同');
});

test('过期撤标与历史：超窗自动撤热门，保留上次有效时间；闭园优先于热度', () => {
  const old = ev({ period_end: daysAgo(60), list_id: 'old' });
  const result = heat.classifyHeat({ evidence: [old], now: NOW, windowDays: 30 });
  assert.equal(result.hot, false, '超窗撤标');
  assert.equal(result.lastValid, daysAgo(60), '保留上次有效时间');
  const closed = heat.classifyHeat({ evidence: [ev()], now: NOW, placeStatus: 'closed' });
  assert.equal(closed.closed, true);
  assert.equal(closed.hot, false, '闭园优先于热度');
  assert.equal(closed.rising, false);
});

test('基础名录与新增： official 名录计基础，公示不计；新发现可作基础候选不自动贴热门', () => {
  assert.equal(heat.classifyHeat({ evidence: [ev({ kind: 'listing', rank: null, list_size: null })], now: NOW }).listing, true);
  assert.equal(heat.classifyHeat({ evidence: [ev({ kind: 'rating', stage: 'official', rank: null, list_size: null })], now: NOW }).listing, true);
  assert.equal(heat.classifyHeat({ evidence: [ev({ kind: 'rating', stage: 'comment', rank: null, list_size: null })], now: NOW }).listing, false, '公示不得宣称正式收录');
  const fresh = heat.classifyHeat({ evidence: [ev({ kind: 'listing', rank: null, list_size: null, fetched_at: daysAgo(3) })], now: NOW });
  assert.equal(fresh.fresh, true);
  assert.equal(fresh.hot, false, '新发现不自动贴热门');
});

test('跨区域限制：口径不一致不生成全国绝对排名；同口径可排', () => {
  const a = { region: '11', name: '甲', agency: '北京文旅局', scope: '全市', unit: '万人次', value: 100 };
  const b = { region: '33', name: '乙', agency: '浙江文旅厅', scope: '全省', unit: '万人次', value: 200 };
  assert.equal(heat.nationalRanking([a, b]).incomparable, true);
  const c = { ...b, agency: '北京文旅局', scope: '全市' };
  const ranked = heat.nationalRanking([a, c]);
  assert.ok(Array.isArray(ranked.ranked));
  assert.equal(ranked.ranked[0].name, '乙', '同口径按客流降序');
});

test('重放一致性：相同输入结果一致，排序确定', () => {
  const e = [ev({ list_id: 'a' }), ev({ period_end: daysAgo(10), rank: 2, list_id: 'b' }), ev({ kind: 'listing', rank: null, list_size: null, list_id: 'c' })];
  const r1 = heat.classifyHeat({ evidence: e, now: NOW });
  const r2 = heat.classifyHeat({ evidence: [...e].reverse(), now: NOW });
  assert.deepEqual(r1, r2, '输入顺序无关，重放一致');
  const rows = [
    { name: '甲', period_end: daysAgo(10), rank: 2, evidenceCount: 1 },
    { name: '乙', period_end: daysAgo(5), rank: 1, evidenceCount: 2 },
    { name: '丙', period_end: daysAgo(5), rank: 1, evidenceCount: 3 },
  ];
  const s1 = heat.sortHot(rows).map(r => r.name);
  const s2 = heat.sortHot([...rows].reverse()).map(r => r.name);
  assert.deepEqual(s1, s2);
  assert.deepEqual(s1, ['丙', '乙', '甲'], '统计期倒序→名次→独立证据数');
});