// 0024 任务 3.1：计划、独立执行器、队列、租约、断点、暂停、重试与预算，不依赖页面轮询。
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

let postgres, folder, database, scheduler, worker;

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-sched-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'sched', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:sched@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
  scheduler = await import('../server/discovery/scheduler.ts');
  worker = await import('../server/discovery/worker.ts');
  const regions = await import('../server/discovery/regions.ts');
  await regions.importRegions(database);
  await scheduler.savePlan(database, { enabled: false, config: {} });
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('sched cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('sched cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('sched cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('sched cleanup rm', error); }
});

// 2026-12-22 是周二。北京时间构造用 UTC 偏移换算。
const bj = (y, mo, d, h, mi = 0) => new Date(Date.UTC(y, mo - 1, d, h - 8, mi));

test('北京时间计划：每日 03:00 热点、周一 04:00 目录、每月首日区划', () => {
  const config = scheduler.defaultConfig;
  const tue0330 = bj(2026, 12, 22, 3, 30);
  assert.deepEqual(scheduler.dueSchedules(config, tue0330, {}).map(d => d.kind), ['heat']);
  assert.deepEqual(scheduler.dueSchedules(config, bj(2026, 12, 22, 2, 59), {}), []);
  // 2026-12-21 周一
  assert.deepEqual(scheduler.dueSchedules(config, bj(2026, 12, 21, 4, 30), {}).map(d => d.kind).sort(), ['catalog', 'heat']);
  assert.deepEqual(scheduler.dueSchedules(config, bj(2026, 12, 22, 4, 30), {}).map(d => d.kind), ['heat'], '非周一不校对目录');
  // 2027-01-01 周五，每月首日
  assert.deepEqual(scheduler.dueSchedules(config, bj(2027, 1, 1, 5, 0), {}).map(d => d.kind).sort(), ['audit', 'heat']);
  // 已运行当日不重复触发
  const done = { heat: '2026-12-22', catalog: '2026-12-21', audit: '2027-01-01' };
  assert.deepEqual(scheduler.dueSchedules(config, tue0330, done), []);
  assert.deepEqual(scheduler.dueSchedules(config, bj(2027, 1, 1, 5, 0), { heat: '2027-01-01', catalog: '2026-12-28', audit: '2027-01-01' }), []);
});

test('重启补跑：只补最近一次错过的计划，不回填历史积压', async () => {
  const config = scheduler.defaultConfig;
  // 上次热点成功在 5 天前，现在已是当天 10:00 → 只补当天一个热点槽
  const now = bj(2026, 12, 22, 10, 0);
  const last = { heat: '2026-12-17' };
  const due = scheduler.dueSchedules(config, now, last);
  assert.equal(due.length, 1);
  assert.equal(due[0].kind, 'heat');
  assert.ok(due[0].scheduledFor.startsWith('2026-12-22T03:00'), '补跑槽位为当日 03:00');
});

test('轮转优先级：无候选地区优先、久未更新优先、游标推进、全国可配置', async () => {
  const config = { ...scheduler.defaultConfig, rotateBatch: 3 };
  const first = await scheduler.pickRegions(database, config, 0);
  assert.equal(first.length, 3);
  assert.deepEqual(first.map(r => r.code), ['11', '12', '13'], '初始按代码序轮转');
  // 给北京造一个地点，使其优先级下降
  const place = randomUUID();
  await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name) VALUES($1,'city','北京市','北京市')`, [place]);
  await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,'1101')`, [place]);
  const next = await scheduler.pickRegions(database, config, 0);
  assert.ok(!next.some(r => r.code === '11'), '已有候选的地区让位');
  const rotated = await scheduler.pickRegions(database, config, 3);
  assert.deepEqual(rotated.map(r => r.code), ['15', '21', '22'], '游标推进到下一批（北京已有候选让位后重排）');
  const all = await scheduler.pickRegions(database, { ...config, rotateBatch: 40 }, 0);
  assert.equal(all.length, 34, '全部 34 省级地区可配置执行');
});

test('队列与租约：竞争不重复认领，过期租约回收保留断点，过期执行器不能写入', async () => {
  const t1 = randomUUID(), t2 = randomUUID();
  const now = new Date();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,scheduled_for) VALUES($1,'33','baseline',$3),($2,'51','baseline',$3)`, [t1, t2, now]);
  const a = await scheduler.claimTask(database, randomUUID(), now);
  const b = await scheduler.claimTask(database, randomUUID(), now);
  assert.ok(a && b);
  assert.notEqual(a.task.id, b.task.id, '两个执行器不得认领同一任务');
  assert.equal(a.task.state, 'running');
  assert.ok(a.runId, '认领即创建运行记录');
  assert.equal(await scheduler.claimTask(database, randomUUID(), now), null, '队列已空');
  // 断点保存
  await scheduler.checkpoint(database, a.task.id, a.task.lease, { cursor: 5, done: ['西湖'] });
  await scheduler.checkpoint(database, a.task.id, a.task.lease, { cursor: 8 });
  const cp = (await database.query('SELECT checkpoint FROM discovery_tasks WHERE id=$1', [a.task.id])).rows[0].checkpoint;
  assert.equal(cp.cursor, 8);
  assert.deepEqual(cp.done, ['西湖'], '断点合并保留');
  // 心跳过期回收
  await database.query(`UPDATE discovery_tasks SET heartbeat=now()-interval '10 minutes' WHERE id=$1`, [a.task.id]);
  const reclaimed = await scheduler.reclaimExpired(database, new Date(), 120);
  assert.ok(reclaimed.includes(a.task.id));
  const row = (await database.query('SELECT state,lease,checkpoint FROM discovery_tasks WHERE id=$1', [a.task.id])).rows[0];
  assert.equal(row.state, 'queued');
  assert.equal(row.lease, null);
  assert.equal(row.checkpoint.cursor, 8, '回收保留断点');
  // 过期执行器写入被拒绝
  assert.equal(await scheduler.finishTask(database, a.task.id, a.task.lease, { state: 'done', now: new Date() }), false);
  assert.equal(await scheduler.heartbeat(database, a.task.id, a.task.lease, new Date()), null);
  // 新租约可正常完成
  const c = await scheduler.claimTask(database, randomUUID(), new Date());
  assert.equal(c.task.id, a.task.id);
  assert.equal(await scheduler.finishTask(database, c.task.id, c.task.lease, { state: 'done', now: new Date(), summary: { scanned: 3, created: 1 } }), true);
  const run = (await database.query('SELECT summary,finished_at FROM discovery_runs WHERE id=$1', [c.runId])).rows[0];
  assert.equal(run.summary.scanned, 3);
  assert.ok(run.finished_at);
});

test('暂停、恢复、取消：暂停后心跳失效，取消不得再写入', async () => {
  const id = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind) VALUES($1,'44','heat')`, [id]);
  const claim = await scheduler.claimTask(database, randomUUID(), new Date());
  assert.equal(claim.task.id, id);
  await scheduler.pauseTask(database, id);
  assert.equal((await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [id])).rows[0].state, 'paused');
  assert.equal(await scheduler.heartbeat(database, id, claim.task.lease, new Date()), null, '暂停后心跳失效');
  assert.equal(await scheduler.finishTask(database, id, claim.task.lease, { state: 'done', now: new Date() }), false);
  await scheduler.resumeTask(database, id);
  const again = await scheduler.claimTask(database, randomUUID(), new Date());
  assert.equal(again.task.id, id);
  await scheduler.cancelTask(database, id);
  assert.equal((await database.query('SELECT state,lease FROM discovery_tasks WHERE id=$1', [id])).rows[0].state, 'cancelled');
  assert.equal(await scheduler.finishTask(database, id, again.task.lease, { state: 'done', now: new Date() }), false);
});

test('重试与退避：指数退避最多两次，429 遵守 Retry-After，超限不再重试', async () => {
  const id = randomUUID();
  const now = new Date();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,state,attempts,error) VALUES($1,'33','heat','failed',1,'website')`, [id]);
  assert.equal(await scheduler.retryTask(database, id, { now }), true);
  let row = (await database.query('SELECT state,scheduled_for,attempts FROM discovery_tasks WHERE id=$1', [id])).rows[0];
  assert.equal(row.state, 'queued');
  const delay1 = (new Date(row.scheduled_for) - now) / 1000;
  assert.ok(delay1 >= 59 && delay1 <= 61, '首次退避约 60 秒');
  await database.query(`UPDATE discovery_tasks SET state='failed',attempts=2 WHERE id=$1`, [id]);
  await scheduler.retryTask(database, id, { now });
  row = (await database.query('SELECT scheduled_for FROM discovery_tasks WHERE id=$1', [id])).rows[0];
  const delay2 = (new Date(row.scheduled_for) - now) / 1000;
  assert.ok(delay2 >= 119 && delay2 <= 121, '二次退避约 120 秒');
  await database.query(`UPDATE discovery_tasks SET state='failed',attempts=3 WHERE id=$1`, [id]);
  assert.equal(await scheduler.retryTask(database, id, { now }), false, '最多两次重试');
  // 429 Retry-After
  const id2 = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,state,attempts) VALUES($1,'51','heat','failed',1)`, [id2]);
  await scheduler.retryTask(database, id2, { now, retryAfter: 300 });
  const row2 = (await database.query('SELECT scheduled_for FROM discovery_tasks WHERE id=$1', [id2])).rows[0];
  assert.ok(Math.abs((new Date(row2.scheduled_for) - now) / 1000 - 300) < 2);
});

test('预算：北京日界、原子扣减、并发不超额、页面与模型独立、不足延期', async () => {
  const config = scheduler.defaultConfig;
  const late = bj(2026, 12, 22, 23, 59);
  const early = bj(2026, 12, 23, 0, 1);
  assert.equal(scheduler.beijing(late).dateStr, '2026-12-22');
  assert.equal(scheduler.beijing(early).dateStr, '2026-12-23');
  assert.equal(await scheduler.spendPage(database, late, 3), true);
  assert.equal(await scheduler.spendPage(database, late, 3), true);
  assert.equal(await scheduler.spendPage(database, late, 3), true);
  assert.equal(await scheduler.spendPage(database, late, 3), false, '超额拒绝');
  assert.equal(await scheduler.spendPage(database, early, 3), true, '跨北京日界重置');
  assert.equal(await scheduler.spendModel(database, late, 2), true, '模型预算独立');
  assert.equal(await scheduler.spendModel(database, late, 2), true);
  assert.equal(await scheduler.spendModel(database, late, 2), false);
  // 并发原子性
  const day = '2026-12-24';
  const results = await Promise.all(Array.from({ length: 10 }, () => scheduler.spendPage(database, bj(2026, 12, 24, 12, 0), 3)));
  assert.equal(results.filter(Boolean).length, 3, '并发下恰好扣减到上限');
  const state = await scheduler.budgetState(database, bj(2026, 12, 24, 12, 0), config);
  assert.equal(state.pages, 3);
  assert.equal(state.pageLimit, 500);
  assert.equal(state.modelLimit, 30);
  // 预算不足延期到下一周期
  const id = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,state,attempts) VALUES($1,'33','heat','failed',1)`, [id]);
  await scheduler.retryTask(database, id, { now: bj(2026, 12, 24, 12, 0), budgetExhausted: true });
  const row = (await database.query('SELECT scheduled_for FROM discovery_tasks WHERE id=$1', [id])).rows[0];
  assert.ok(new Date(row.scheduled_for) > bj(2026, 12, 25, 2, 0), '延期到下一周期而非立即重试');
});

test('独立执行器：不依赖页面轮询，按计划认领执行并记录运行摘要', async () => {
  // 抑制当日补跑：登记三类今日已完成运行
  const today = scheduler.beijing(new Date()).dateStr;
  for (const kind of ['heat', 'catalog', 'audit']) {
    const id = randomUUID();
    await database.query(`INSERT INTO discovery_tasks(id,region,kind,state,scheduled_for,finished_at) VALUES($1,'11',$2,'done',$3,$3)`, [id, kind, new Date()]);
    await database.query(`INSERT INTO discovery_runs(id,task,region,summary,finished_at) VALUES($1,$2,'11','{}',now())`, [randomUUID(), id]);
  }
  const id = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind,scope) VALUES($1,'33','baseline','{"city":"3301"}')`, [id]);
  await scheduler.savePlan(database, { enabled: true, config: { tickMs: 10 } });
  const executed = [];
  const controller = new AbortController();
  const running = worker.runWorker(database, {
    signal: controller.signal, tickMs: 10,
    executor: async (task, ctx) => {
      executed.push(task.id);
      await ctx.checkpoint({ step: 'collected' });
      assert.ok(await ctx.spendPage(), '执行器可扣减页面预算');
      return { scanned: 2, evidence: 1, created: 1, reused: 0, updated: 0, blocked: 0, failed: 0, calls: 0 };
    },
  });
  await new Promise(r => setTimeout(r, 300));
  controller.abort();
  await running;
  assert.ok(executed.includes(id), '执行器独立认领并执行任务');
  const row = (await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [id])).rows[0];
  assert.equal(row.state, 'done');
  const run = (await database.query(`SELECT summary FROM discovery_runs WHERE task=$1 ORDER BY started_at DESC LIMIT 1`, [id])).rows[0];
  assert.equal(run.summary.created, 1);
  // 关闭计划后不再认领
  await scheduler.savePlan(database, { enabled: false, config: { tickMs: 10 } });
  const id2 = randomUUID();
  await database.query(`INSERT INTO discovery_tasks(id,region,kind) VALUES($1,'51','baseline')`, [id2]);
  const controller2 = new AbortController();
  const running2 = worker.runWorker(database, { signal: controller2.signal, tickMs: 10, executor: async () => ({}) });
  await new Promise(r => setTimeout(r, 150));
  controller2.abort();
  await running2;
  assert.equal((await database.query('SELECT state FROM discovery_tasks WHERE id=$1', [id2])).rows[0].state, 'queued', '停用后不执行');
});