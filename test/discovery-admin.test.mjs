// 0024 任务 4.1/4.2/4.3：场地发现视图、计划控制、配额、批次审核边界与访问守卫（离线服务级）。
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';

let postgres, folder, database, service, auth, regions;
const RUN = '00000000-0000-0000-0000-000000000002';
const daysAgo = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-admin-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'admin', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:admin@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  process.env.ADMIN_PASSWORD = 'test-admin-password-16';
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await pool.end();
  pg.types.setTypeParser(1082, v => v);
  database = (await import('../server/admin-db.ts')).writer();
  service = await import('../server/discovery/service.ts');
  auth = await import('../server/admin-auth.ts');
  regions = await import('../server/discovery/regions.ts');
  await regions.importRegions(database);
  await database.query(`INSERT INTO discovery_sources(id,title,agency,allow,purpose,parser,region) VALUES('adm-src','北京客流','北京市文化和旅游局','[{"origin":"https://example.gov.cn","pathPrefix":"/"}]','heat','heat','11')`);
  const runTask = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,state,finished_at) VALUES($1,'11','heat','done',now())`, [runTask]);
  await database.query(`INSERT INTO discovery_runs(id,task,region,summary,finished_at) VALUES($1,$2,'11',$3,now())`, [RUN, runTask, JSON.stringify({ scanned: 2, evidence: 3, created: 1, reused: 1, updated: 0, blocked: 0, failed: 0, calls: 0 })]);
  // 热点地点 + 窗口内榜单证据
  const hot = randomUUID();
  await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,city,status) VALUES($1,'attraction','热点景点','热点景点','北京','active')`, [hot]);
  await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,'1101')`, [hot]);
  await database.query(`INSERT INTO discovery_evidence(id,place,source,url,kind,fingerprint,period_start,period_end,rank,list_size,agency,scope,list_id,excerpt) VALUES($1,$2,'adm-src','https://example.gov.cn/h','heat','fp-h',$3,$4,1,10,'北京市文化和旅游局','全市','L1','热点景点原文')`, [randomUUID(), hot, daysAgo(5), daysAgo(1)]);
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,suggested_category,discovery_place,discovery_run) VALUES('admin','热点景点','热点景点','证据','{"inputKind":"discovery"}','venue',$1,$2)`, [hot, RUN]);
  // 名录地点（无热度）
  const listed = randomUUID();
  await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,city) VALUES($1,'attraction','名录景点','名录景点','北京')`, [listed]);
  await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,'1101')`, [listed]);
  await database.query(`INSERT INTO discovery_evidence(id,place,source,url,kind,fingerprint,excerpt) VALUES($1,$2,'adm-src','https://example.gov.cn/l','listing','fp-l','名录原文')`, [randomUUID(), listed]);
  globalThis.__hot = hot; globalThis.__listed = listed;
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('admin cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('admin cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('admin cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('admin cleanup rm', error); }
});

test('功能开关与访问守卫：生产关闭、开关关闭、未登录与普通用户拒绝', async t => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  process.env.NODE_ENV = 'development'; delete process.env.VENUE_DISCOVERY_ENABLED;
  assert.equal(service.featureEnabled(), true);
  process.env.VENUE_DISCOVERY_ENABLED = 'false';
  assert.equal(service.featureEnabled(), false, '开关关闭');
  process.env.NODE_ENV = 'production'; delete process.env.VENUE_DISCOVERY_ENABLED;
  assert.equal(service.featureEnabled(), false, '生产环境保持关闭');
  process.env.NODE_ENV = 'test';
  assert.equal(service.featureEnabled(), false);
  // 会话守卫：未登录/普通用户伪造令牌拒绝，管理员令牌有效
  assert.equal(auth.validAdminSession(undefined), false);
  assert.equal(auth.validAdminSession('forged-token'), false);
  assert.equal(auth.validAdminSession('9999999999.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'), false);
  const token = auth.createAdminSession();
  assert.equal(auth.validAdminSession(token), true);
});

test('总览视图：计划/配额/覆盖/来源/运行/热点/预览齐备，预览不采集不调模型', async () => {
  const data = await service.overview(database, { window: 30 });
  for (const key of ['feature', 'plan', 'budget', 'coverage', 'sources', 'runs', 'hot', 'preview'])
    assert.ok(key in data, '缺少 ' + key);
  assert.equal(data.plan.enabled, false, '默认不采集');
  assert.equal(data.budget.pageLimit, 500);
  assert.equal(data.budget.modelLimit, 30);
  assert.match(data.preview.note, /不采集|不调用模型/);
  assert.ok(data.coverage.provinces.length === 34);
  assert.ok(data.sources.some(s => s.id === 'adm-src'));
});

test('覆盖视图：分级城市、缺口与达标口径，下钻到城市', async () => {
  const cov = await service.overview(database, { province: '11' });
  const bj = cov.coverage.provinces.find(p => p.code === '11');
  assert.equal(bj.tier1.target, 1);
  assert.equal(bj.tier1.cities[0].name, '北京市');
  assert.ok(bj.tier1.cities[0].attractions.gap >= 0);
});

test('热点视图：窗口筛选、地区筛选、证据与入选依据、空状态', async () => {
  const hot = await service.hotView(database, { window: 30 });
  const card = hot.places.find(p => p.name === '热点景点');
  assert.ok(card, '热点景点应在列表');
  assert.equal(card.tags.hot, true);
  assert.equal(card.tags.method, '来源榜单');
  assert.equal(card.rank, 1);
  assert.ok(card.evidence.some(e => e.kind === 'heat'));
  assert.equal(card.province, '北京市');
  const listed = hot.places.find(p => p.name === '名录景点');
  assert.equal(listed.tags.listing, true);
  assert.equal(listed.tags.hot, false, '名录不自动标热门');
  // 7 天窗口仍命中（统计期止 1 天前）；地区筛选
  assert.ok((await service.hotView(database, { window: 7 })).places.some(p => p.name === '热点景点'));
  assert.equal((await service.hotView(database, { province: '33' })).places.length, 0, '浙江无数据空状态');
});

test('运行记录与来源视图：摘要字段、来源状态', async () => {
  const runs = await service.recentRuns(database);
  assert.ok(runs.some(r => r.id === RUN));
  const sources = await import('../server/discovery/sources.ts');
  const list = await sources.listSources(database);
  assert.ok(list.some(s => s.id === 'adm-src' && s.purpose === 'heat'));
});

test('地点详情：历次观测、别名、关联地区、审核记录与更新对照、子景点', async () => {
  const detail = await service.placeDetail(database, globalThis.__hot);
  assert.equal(detail.place.name, '热点景点');
  assert.ok(detail.evidence.length >= 1);
  assert.ok(detail.regions.some(r => r.region === '1101'));
  assert.ok(detail.drafts.some(d => d.discovery_run === RUN));
  await assert.rejects(() => service.placeDetail(database, randomUUID()), /不存在/);
});

test('计划控制：启用/暂停、立即试跑、任务暂停/恢复/取消/重跑、参数校验', async () => {
  await service.action(database, { action: 'plan', enabled: true });
  assert.equal((await service.overview(database)).plan.enabled, true);
  await service.action(database, { action: 'plan', enabled: false });
  assert.equal((await service.overview(database)).plan.enabled, false);
  // 立即试跑（隔离候选仅入待审）
  const run = await service.action(database, { action: 'run', region: '11', kind: 'baseline' });
  const task = (await database.query('SELECT region,kind,scope,state FROM discovery_tasks WHERE id=$1', [run.id])).rows[0];
  assert.equal(task.region, '11');
  assert.equal(task.scope.trial, true);
  assert.equal(task.state, 'queued');
  await service.action(database, { action: 'pause', id: run.id });
  assert.equal((await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [run.id])).rows[0].state, 'paused');
  await service.action(database, { action: 'resume', id: run.id });
  assert.equal((await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [run.id])).rows[0].state, 'queued');
  await service.action(database, { action: 'cancel', id: run.id });
  assert.equal((await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [run.id])).rows[0].state, 'cancelled');
  // 重跑失败任务
  const failed = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,state,attempts,error) VALUES($1,'33','heat','failed',1,'website')`, [failed]);
  await service.action(database, { action: 'retry', id: failed });
  assert.equal((await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [failed])).rows[0].state, 'queued');
  // 参数校验
  await assert.rejects(() => service.action(database, { action: 'run', region: 'xyz' }), /地区/);
  await assert.rejects(() => service.action(database, { action: 'pause', id: 'bad' }), /编号/);
  await assert.rejects(() => service.action(database, { action: 'plan', enabled: 'yes' }), /启用/);
  await assert.rejects(() => service.action(database, { action: 'nope' }), /未知/);
});

test('来源登记/停用动作与审核同步', async () => {
  await service.action(database, { action: 'source', source: { id: 'new-src', title: '新来源', agency: '机构', allow: [{ origin: 'https://new.gov.cn', pathPrefix: '/' }], purpose: 'list', parser: 'listing', region: '33' } });
  assert.ok((await service.overview(database)).sources.some(s => s.id === 'new-src'));
  await service.action(database, { action: 'source', id: 'new-src', disable: true, reason: '人工停用' });
  const src = (await service.overview(database)).sources.find(s => s.id === 'new-src');
  assert.equal(src.disabled, true);
  // 审核同步：approved 草稿关联回地点
  await database.query(`UPDATE inspiration_drafts SET status='approved',product_id='idea-sync' WHERE discovery_place=$1`, [globalThis.__hot]);
  await service.action(database, { action: 'sync' });
  assert.equal((await database.query('SELECT product_id FROM discovery_places WHERE id=$1', [globalThis.__hot])).rows[0].product_id, 'idea-sync');
});