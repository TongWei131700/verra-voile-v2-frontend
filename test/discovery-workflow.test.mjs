// 0024 任务 3.2：只读工具、结构化抽取、地点证据核验、别名合并与冲突复核；未经校验的链接和字段不得提交。
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';

let postgres, folder, database, places, workflow, sources, regions, fast;
const html = {};

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-wf-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'wf', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:wf@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await pool.end();
  pg.types.setTypeParser(1082, v => v); // DATE 返回字符串，避免时区偏移
  database = (await import('../server/admin-db.ts')).writer();
  places = await import('../server/discovery/places.ts');
  workflow = await import('../server/discovery/workflow.ts');
  sources = await import('../server/discovery/sources.ts');
  regions = await import('../server/discovery/regions.ts');
  fast = new sources.RateLimiter(0, 3, async () => {});
  await regions.importRegions(database);
  for (const name of ['mct-notice', 'comment-notice', 'beijing-heat', 'heat-reprint', 'heat-noperiod', 'list-static', 'list-nocity', 'mct-5a', 'closure', 'reopening', 'assist'])
    html[name] = await readFile(new URL('./fixtures/discovery/' + name + '.html', import.meta.url), 'utf8');
  const reg = (id, origin, pathPrefix, purpose, parser, region) => sources.registerSource(database,
    { id, title: id, agency: '测试机构', allow: [{ origin, pathPrefix }], purpose, parser, region });
  await reg('mct-notice', 'https://zwgk.mct.gov.cn', '/zfxxgkml/zykf/', 'change', 'announcement', null);
  await reg('bj-heat', 'https://whlyj.beijing.gov.cn', '/zwgk/', 'heat', 'heat', '11');
  await reg('reprint-src', 'https://other-site.cn', '/news/', 'heat', 'heat', '11');
  await reg('zj-list', 'https://ct.zj.gov.cn', '/', 'list', 'listing', '33');
  await reg('nocity-src', 'https://nocity.gov.cn', '/', 'list', 'listing', '33');
  await reg('mct-5a', 'https://zwfw.mct.gov.cn', '/wycx/', 'list', 'listing', null);
  await reg('closure-src', 'https://closure.gov.cn', '/', 'change', 'closure', '33');
  await reg('assist-src', 'https://assist.gov.cn', '/', 'change', 'announcement', '33');
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('wf cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('wf cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('wf cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('wf cleanup rm', error); }
});

const pageMap = {
  'https://zwgk.mct.gov.cn/zfxxgkml/zykf/notice.html': 'mct-notice',
  'https://zwgk.mct.gov.cn/zfxxgkml/zykf/comment.html': 'comment-notice',
  'https://whlyj.beijing.gov.cn/zwgk/heat.html': 'beijing-heat',
  'https://whlyj.beijing.gov.cn/zwgk/noperiod.html': 'heat-noperiod',
  'https://other-site.cn/news/reprint.html': 'heat-reprint',
  'https://ct.zj.gov.cn/list.html': 'list-static',
  'https://nocity.gov.cn/list.html': 'list-nocity',
  'https://zwfw.mct.gov.cn/wycx/5ajlyjq/': 'mct-5a',
  'https://closure.gov.cn/closure.html': 'closure',
  'https://closure.gov.cn/reopening.html': 'reopening',
  'https://assist.gov.cn/assist.html': 'assist',
};
const transport = async (url) => {
  if (url.endsWith('/robots.txt')) return { url, data: Buffer.from('User-agent: *\nAllow: /\n'), status: 200, headers: {} };
  const name = pageMap[url];
  if (!name) throw Error('website');
  return { url, data: Buffer.from(html[name]), status: 200, headers: {} };
};
const ctxOf = (overrides = {}) => {
  const spent = { pages: 0, models: 0 };
  const checkpoints = [];
  return {
    spent, checkpoints,
    ctx: {
      runId: randomUUID(), signal: new AbortController().signal,
      checkpoint: async patch => { checkpoints.push(patch); },
      spendPage: async () => { spent.pages++; return true; },
      spendModel: async () => { spent.models++; return true; },
      ...overrides,
    },
  };
};
const task = (scope) => ({ id: randomUUID(), region: scope.region ?? '11', kind: 'catalog', scope });

test('地点身份：外部标识优先、名称+地域合并、别名、跨区单实体、异地同名不合并', async () => {
  const a = await places.resolvePlace(database, { kind: 'attraction', name: '西湖风景名胜区', regions: ['3301'], sourceId: 'zj-list', externalId: 'x1' });
  assert.equal(a.reused, false);
  const b = await places.resolvePlace(database, { kind: 'attraction', name: '西湖', regions: ['3301'], sourceId: 'zj-list', externalId: 'x1' });
  assert.equal(b.id, a.id, '外部标识优先合并');
  assert.equal(b.reused, true);
  const c = await places.resolvePlace(database, { kind: 'attraction', name: '灵隐寺', regions: ['3301'], aliases: ['灵隐'] });
  const d = await places.resolvePlace(database, { kind: 'attraction', name: '灵隐', regions: ['3301'] });
  assert.equal(d.id, c.id, '别名合并');
  const cross = await places.resolvePlace(database, { kind: 'attraction', name: '跨区景区', regions: ['3301', '3410'] });
  const crossAgain = await places.resolvePlace(database, { kind: 'attraction', name: '跨区景区', regions: ['3410'] });
  assert.equal(crossAgain.id, cross.id, '跨区单实体');
  const links = await database.query('SELECT region FROM discovery_place_regions WHERE place=$1 ORDER BY region', [cross.id]);
  assert.deepEqual(links.rows.map(r => r.region), ['3301', '3410']);
  const hz = await places.resolvePlace(database, { kind: 'attraction', name: '同名公园', regions: ['3301'] });
  const gz = await places.resolvePlace(database, { kind: 'attraction', name: '同名公园', regions: ['4401'] });
  assert.notEqual(gz.id, hz.id, '异地同名各自保留');
});

test('地点身份：仅同名/坐标接近不足以合并，省内歧义进入冲突复核，父子关系保留', async () => {
  await places.resolvePlace(database, { kind: 'attraction', name: '歧义公园', regions: ['3301'] });
  await places.resolvePlace(database, { kind: 'attraction', name: '歧义公园', regions: ['3302'] });
  const conflict = await places.resolvePlace(database, { kind: 'attraction', name: '歧义公园', regions: ['33'] });
  assert.equal(conflict.conflict, true, '省内多地同名歧义进入人工核实');
  const row = (await database.query('SELECT status FROM discovery_places WHERE id=$1', [conflict.id])).rows[0];
  assert.equal(row.status, 'conflict');
  const near = await places.resolvePlace(database, { kind: 'attraction', name: '公园甲', regions: ['3301'], coords: { lat: 30, lng: 120, system: 'WGS84' } });
  const other = await places.resolvePlace(database, { kind: 'attraction', name: '公园乙', regions: ['3301'], coords: { lat: 30.0001, lng: 120.0001, system: 'WGS84' } });
  assert.notEqual(other.id, near.id, '坐标接近不合并');
  const child = await places.resolvePlace(database, { kind: 'attraction', name: '子景点', regions: ['3301'], parent: near.id });
  const parentRow = (await database.query('SELECT parent FROM discovery_places WHERE id=$1', [child.id])).rows[0];
  assert.equal(parentRow.parent, near.id, '复合景区父子关系');
});

test('只读工具：仅登记来源与任务范围，拒绝任意 URL 与写操作', async () => {
  const bj = await sources.getSource(database, 'bj-heat');
  const zj = await sources.getSource(database, 'zj-list');
  const call = workflow.withReadTools({ region: '11', sources: [bj] }, async () => ({ text: '正文' }));
  const ok = await call('read', { sourceId: 'bj-heat', url: 'https://whlyj.beijing.gov.cn/zwgk/heat.html' });
  assert.ok(ok);
  await assert.rejects(() => call('read', { sourceId: 'unknown', url: 'https://whlyj.beijing.gov.cn/zwgk/heat.html' }), /登记|范围/);
  await assert.rejects(() => call('read', { sourceId: 'zj-list', url: 'https://ct.zj.gov.cn/list.html' }), /范围/);
  await assert.rejects(() => call('read', { sourceId: 'bj-heat', url: 'https://evil.cn/x.html' }), /范围/);
  await assert.rejects(() => call('write', { sourceId: 'bj-heat' }), /只读/);
});

test('执行任务：正式公告建地点与证据，重复内容不重复建卡，公示不宣称正式评级', async () => {
  const committed = [];
  const { ctx, spent } = ctxOf();
  const summary = await workflow.executeTask(task({ sourceIds: ['mct-notice'], urls: ['https://zwgk.mct.gov.cn/zfxxgkml/zykf/notice.html'] }), ctx,
    { limiter: fast, transport, commit: async c => { committed.push(...c); return c.length; } });
  assert.equal(summary.scanned, 1);
  assert.equal(summary.evidence, 19);
  assert.equal(summary.created, 19);
  assert.equal(spent.pages, 1);
  const hs = (await database.query(`SELECT p.id FROM discovery_places p JOIN discovery_place_regions r ON r.place=p.id WHERE p.name='衡水湖旅游景区' AND r.region='1311'`)).rows;
  assert.equal(hs.length, 1, '景点关联到衡水市而非默认省会');
  const ev = (await database.query(`SELECT stage,kind FROM discovery_evidence WHERE source='mct-notice' LIMIT 1`)).rows[0];
  assert.equal(ev.stage, 'official');
  assert.equal(ev.kind, 'rating');
  // 重跑相同内容
  const second = await workflow.executeTask(task({ sourceIds: ['mct-notice'], urls: ['https://zwgk.mct.gov.cn/zfxxgkml/zykf/notice.html'] }), ctxOf().ctx,
    { limiter: fast, transport, commit: async c => c.length });
  assert.equal(second.created, 0);
  assert.equal(second.evidence, 0);
  assert.ok(second.reused >= 1, '相同内容指纹去重');
  // 公示
  const comment = await workflow.executeTask(task({ sourceIds: ['mct-notice'], urls: ['https://zwgk.mct.gov.cn/zfxxgkml/zykf/comment.html'] }), ctxOf().ctx,
    { limiter: fast, transport, commit: async c => { committed.push(...c); return c.length; } });
  assert.ok(comment.evidence >= 3);
  const stage = (await database.query(`SELECT DISTINCT stage FROM discovery_evidence WHERE url LIKE '%comment.html'`)).rows.map(r => r.stage);
  assert.deepEqual(stage, ['comment']);
  assert.ok(committed.every(c => c.stage !== 'official' || !c.url.includes('comment')), '公示不得宣称正式评级');
});

test('执行任务：仅标省的来源不默认挂省会，缺市县证据被拦截', async () => {
  const committed = [];
  const summary = await workflow.executeTask(task({ region: '33', sourceIds: ['nocity-src'], urls: ['https://nocity.gov.cn/list.html'] }), ctxOf().ctx,
    { limiter: fast, transport, commit: async c => { committed.push(...c); return c.length; } });
  assert.ok(summary.blocked >= 2, '缺市县证据拦截');
  assert.equal(committed.length, 0, '未经补证不得提交制卡');
  const placesRows = (await database.query(`SELECT city FROM discovery_places WHERE name IN ('甲省级景区','乙省级景区')`)).rows;
  assert.ok(placesRows.every(p => !p.city || p.city !== '杭州市'), '不得默认挂省会');
});

test('执行任务：客流榜证据带统计期，转载只记一次，时段缺失仅观测，总量不分摊', async () => {
  const { ctx } = ctxOf();
  const summary = await workflow.executeTask(task({ sourceIds: ['bj-heat'], urls: ['https://whlyj.beijing.gov.cn/zwgk/heat.html'] }), ctx, { transport, limiter: fast });
  assert.equal(summary.evidence, 10);
  const ev = (await database.query(`SELECT period_start,period_end,rank,list_size,agency FROM discovery_evidence WHERE source='bj-heat' AND kind='heat' ORDER BY rank LIMIT 1`)).rows[0];
  assert.equal(String(ev.period_start).slice(0, 10), '2025-05-01');
  assert.equal(ev.rank, 1);
  assert.equal(ev.list_size, 10);
  assert.equal(ev.agency, '北京市文化和旅游局');
  // 转载（不同来源域名，相同 listId）
  const reprint = await workflow.executeTask(task({ sourceIds: ['reprint-src'], urls: ['https://other-site.cn/news/reprint.html'] }), ctxOf().ctx, { transport, limiter: fast });
  assert.equal(reprint.evidence, 0, '同一榜单只记一次');
  assert.ok(reprint.reused >= 1);
  // 时段缺失
  const noperiod = await workflow.executeTask(task({ sourceIds: ['bj-heat'], urls: ['https://whlyj.beijing.gov.cn/zwgk/noperiod.html'] }), ctxOf().ctx, { transport, limiter: fast });
  const heatCount = (await database.query(`SELECT count(*)::int AS n FROM discovery_evidence WHERE url LIKE '%noperiod.html' AND kind='heat'`)).rows[0].n;
  assert.equal(heatCount, 0, '无统计期不得推导热度');
  const obs = (await database.query(`SELECT kind,value,place FROM discovery_evidence WHERE url LIKE '%noperiod.html'`)).rows;
  assert.ok(obs.some(o => o.kind === 'observation' && Number(o.value) === 500 && o.place === null), '全市总量仅作观测不分摊到景点');
});

test('执行任务：闭园优先于热度，暂停新卡并提醒复核，恢复后解除', async () => {
  const committed = [];
  const commit = async c => { committed.push(...c); return c.length; };
  await workflow.executeTask(task({ region: '33', sourceIds: ['closure-src'], urls: ['https://closure.gov.cn/closure.html'] }), ctxOf().ctx, { limiter: fast, transport, commit });
  const closed = (await database.query(`SELECT p.id,p.status FROM discovery_places p JOIN discovery_place_regions r ON r.place=p.id WHERE p.name='西湖风景名胜区' AND r.region='33'`)).rows[0];
  assert.equal(closed.status, 'closed');
  assert.ok(committed.every(c => c.placeId !== closed.id), '闭园景点不得提交新卡');
  const evKind = (await database.query(`SELECT kind FROM discovery_evidence WHERE source='closure-src' AND url LIKE '%closure.html'`)).rows[0].kind;
  assert.equal(evKind, 'closure');
  await workflow.executeTask(task({ region: '33', sourceIds: ['closure-src'], urls: ['https://closure.gov.cn/reopening.html'] }), ctxOf().ctx, { limiter: fast, transport, commit });
  assert.equal((await database.query(`SELECT status FROM discovery_places WHERE id=$1`, [closed.id])).rows[0].status, 'active');
});

test('模型辅助：规则可解析不调模型；失配才辅助且逐字核验；伪造摘录/未采集链接/预算不足均拦截', async () => {
  // 动态加密接口：不请模型，直接隔离
  const dynamic = await workflow.executeTask(task({ sourceIds: ['mct-5a'], urls: ['https://zwfw.mct.gov.cn/wycx/5ajlyjq/'] }), ctxOf().ctx,
    { limiter: fast, transport, model: async () => { throw Error('不应调用'); } });
  assert.equal(dynamic.calls, 0);
  assert.equal((await sources.getSource(database, 'mct-5a')).disabled, true);
  // 规则失配但内容可解析 → 模型辅助一次
  const validModel = async () => ({ items: [{ name: '测试景区', kind: 'attraction', city: '杭州市', excerpt: '测试景区位于杭州', url: 'https://assist.gov.cn/assist.html' }] });
  const { ctx, spent } = ctxOf();
  const assisted = await workflow.executeTask(task({ region: '33', sourceIds: ['assist-src'], urls: ['https://assist.gov.cn/assist.html'] }), ctx,
    { limiter: fast, transport, model: validModel });
  assert.equal(assisted.calls, 1);
  assert.equal(spent.models, 1);
  assert.ok(assisted.created >= 1);
  // 伪造摘录
  const fakeModel = async () => ({ items: [{ name: '伪造景区', kind: 'attraction', excerpt: '这段原文不存在', url: 'https://assist.gov.cn/assist.html' }] });
  await database.query(`DELETE FROM discovery_pages WHERE source='assist-src'`);
  const fake = await workflow.executeTask(task({ region: '33', sourceIds: ['assist-src'], urls: ['https://assist.gov.cn/assist.html'] }), ctxOf().ctx,
    { limiter: fast, transport, model: fakeModel });
  assert.ok(fake.blocked >= 1);
  assert.equal((await database.query(`SELECT count(*)::int AS n FROM discovery_places WHERE name='伪造景区'`)).rows[0].n, 0);
  // 未采集链接
  const badUrlModel = async () => ({ items: [{ name: '测试景区', kind: 'attraction', excerpt: '测试景区位于杭州', url: 'https://evil.cn/x.html' }] });
  await database.query(`DELETE FROM discovery_pages WHERE source='assist-src'`);
  const badUrl = await workflow.executeTask(task({ region: '33', sourceIds: ['assist-src'], urls: ['https://assist.gov.cn/assist.html'] }), ctxOf().ctx,
    { limiter: fast, transport, model: badUrlModel });
  assert.ok(badUrl.blocked >= 1);
  // 模型预算不足
  await database.query(`DELETE FROM discovery_pages WHERE source='assist-src'`);
  const { ctx: noBudget } = ctxOf({ spendModel: async () => false });
  const limited = await workflow.executeTask(task({ region: '33', sourceIds: ['assist-src'], urls: ['https://assist.gov.cn/assist.html'] }), noBudget,
    { limiter: fast, transport, model: async () => { throw Error('不应调用'); } });
  assert.equal(limited.calls, 0);
  assert.ok(limited.blocked >= 1);
});

test('运行摘要与断点：记录扫描/证据/新增/复用/拦截/失败/调用与进度', async () => {
  const { ctx, checkpoints, spent } = ctxOf();
  const summary = await workflow.executeTask(task({ region: '33', sourceIds: ['zj-list'], urls: ['https://ct.zj.gov.cn/list.html'] }), ctx, { transport, limiter: fast });
  for (const key of ['scanned', 'evidence', 'created', 'reused', 'updated', 'blocked', 'failed', 'calls'])
    assert.ok(key in summary, '摘要缺少 ' + key);
  assert.equal(summary.scanned, 1);
  assert.equal(summary.evidence, 3);
  assert.ok(checkpoints.length >= 1, '执行过程保存断点');
  assert.equal(spent.pages, 1, '页面预算独立扣减');
});