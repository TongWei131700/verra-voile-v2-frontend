// 0024 任务 2.3：官方名录、地方客流榜、运营公告适配器；转载、公示/正式、时段缺失、闭园、恢复、站点拒绝。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const adapters = await import('../server/discovery/adapters.ts');
const fixture = name => readFile(new URL('./fixtures/discovery/' + name + '.html', import.meta.url), 'utf8');
const url = 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/202412/t20241227_957450.html';

test('正式公告：19 家 5A 名单、省市景区三段、自治州与地区、文号日期', async () => {
  const result = adapters.runAdapter('announcement', await fixture('mct-notice'), url);
  assert.equal(result.kind, 'announcement');
  assert.equal(result.stage, 'official');
  assert.equal(result.publishedOn, '2024-12-27');
  assert.equal(result.docNumber, '文旅资源发〔2024〕100号');
  assert.equal(result.entries.length, 19);
  const hengshui = result.entries.find(e => e.name.includes('衡水湖'));
  assert.deepEqual([hengshui.province, hengshui.city], ['河北省', '衡水市']);
  const qianxinan = result.entries.find(e => e.name.includes('万峰林'));
  assert.deepEqual([qianxinan.province, qianxinan.city], ['贵州省', '黔西南州']);
  const aksu = result.entries.find(e => e.name.includes('托木尔'));
  assert.deepEqual([aksu.province, aksu.city], ['新疆维吾尔自治区', '阿克苏地区']);
  assert.ok(result.entries.every(e => e.rating === '5A'));
  assert.ok(result.excerpt.length > 0);
});

test('公示阶段：不得宣称正式评级，名单仍可解析', async () => {
  const result = adapters.runAdapter('announcement', await fixture('comment-notice'), url);
  assert.equal(result.kind, 'announcement');
  assert.equal(result.stage, 'comment');
  assert.equal(result.entries.length, 3);
  assert.equal(result.publishedOn, '2024-11-20');
});

test('客流榜（名单式）：北京五一前十、统计期推断、全市总量不得分摊', async () => {
  const result = adapters.runAdapter('heat', await fixture('beijing-heat'), 'https://whlyj.beijing.gov.cn/zwgk/xwzx/gzdt/202505/t20250506_4082746.html');
  assert.equal(result.kind, 'heat');
  assert.equal(result.agency, '北京市文化和旅游局');
  assert.equal(result.publishedOn, '2025-05-06');
  assert.equal(result.periodStart, '2025-05-01');
  assert.equal(result.periodEnd, '2025-05-05');
  assert.equal(result.listSize, 10);
  assert.equal(result.rankings[0].name, '王府井');
  assert.equal(result.rankings[8].name, '颐和园');
  assert.equal(result.rankings[9].name, '前门大街');
  assert.ok(result.rankings.every(r => r.value === undefined), '名单式榜单无单景点数值');
  assert.equal(result.totals[0].value, 1790.8);
  assert.equal(result.totals[0].scope, 'city');
  assert.ok(result.listId);
});

test('重复转载：同机构同统计期同名单只记一次（listId 一致）', async () => {
  const original = adapters.runAdapter('heat', await fixture('beijing-heat'), 'https://whlyj.beijing.gov.cn/a.html');
  const reprint = adapters.runAdapter('heat', await fixture('heat-reprint'), 'https://other-site.cn/news/b.html');
  assert.equal(reprint.kind, 'heat');
  assert.equal(reprint.listId, original.listId, '转载与原文 listId 必须一致');
  assert.equal(reprint.publishedOn, '2025-05-08');
  const different = adapters.runAdapter('heat', await fixture('heat-table'), 'https://ct.zj.gov.cn/c.html');
  assert.notEqual(different.listId, original.listId);
});

test('客流榜（数值表格）：显式统计期、名次、数值与单位、样本量', async () => {
  const result = adapters.runAdapter('heat', await fixture('heat-table'), 'https://ct.zj.gov.cn/c.html');
  assert.equal(result.kind, 'heat');
  assert.equal(result.periodStart, '2025-05-01');
  assert.equal(result.periodEnd, '2025-05-05');
  assert.equal(result.listSize, 12);
  assert.equal(result.rankings[0].name, '杭州西湖风景名胜区');
  assert.equal(result.rankings[0].value, 280.5);
  assert.equal(result.rankings[0].unit, '万人次');
  assert.equal(result.rankings[11].rank, 12);
  assert.equal(result.agency, '浙江省文化和旅游厅');
});

test('时段缺失：只有发布日期的材料不得推导统计期', async () => {
  const result = adapters.runAdapter('heat', await fixture('heat-noperiod'), 'https://example.gov.cn/d.html');
  assert.equal(result.kind, 'heat');
  assert.equal(result.periodStart, null);
  assert.equal(result.periodEnd, null);
  assert.equal(result.rankings.length, 0);
  assert.equal(result.totals[0].value, 500);
});

test('闭园与恢复：类型、地点、生效日期', async () => {
  const closure = adapters.runAdapter('closure', await fixture('closure'), 'https://example.gov.cn/e.html');
  assert.equal(closure.kind, 'closure');
  assert.equal(closure.placeName, '西湖风景名胜区');
  assert.equal(closure.effectiveOn, '2025-07-11');
  assert.equal(closure.publishedOn, '2025-07-10');
  const reopening = adapters.runAdapter('closure', await fixture('reopening'), 'https://example.gov.cn/f.html');
  assert.equal(reopening.kind, 'reopening');
  assert.equal(reopening.effectiveOn, '2025-07-16');
});

test('静态名录：等级与评定年份仅为基础资料', async () => {
  const result = adapters.runAdapter('listing', await fixture('list-static'), 'https://ct.zj.gov.cn/list.html');
  assert.equal(result.kind, 'listing');
  assert.equal(result.entries.length, 3);
  assert.equal(result.entries[0].name, '杭州西湖风景名胜区');
  assert.equal(result.entries[0].rating, '5A');
  assert.equal(result.entries[0].year, '2007');
  assert.equal(result.entries[0].city, '杭州市');
  assert.equal(result.entries[2].rating, '4A');
});

test('站点拒绝与结构失配：动态加密接口、登录页、未知适配器均隔离', async () => {
  const dynamic = adapters.runAdapter('listing', await fixture('mct-5a'), 'https://zwfw.mct.gov.cn/wycx/5ajlyjq/');
  assert.equal(dynamic.mismatch, true);
  assert.match(dynamic.reason, /动态|待适配/);
  const login = adapters.runAdapter('announcement', '<html><body>请登录</body></html>', url);
  assert.equal(login.mismatch, true);
  assert.match(login.reason, /拒绝|登录/);
  const unknown = adapters.runAdapter('nope', '<html><body>x</body></html>', url);
  assert.equal(unknown.mismatch, true);
  const emptyNotice = adapters.runAdapter('announcement', '<html><head><title>公告</title></head><body><main>无名单正文</main></body></html>', url);
  assert.equal(emptyNotice.mismatch, true);
});