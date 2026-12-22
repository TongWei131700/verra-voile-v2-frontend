// 0024 任务 4.3：路由级访问限制——普通用户、未登录、跨站写入与生产关闭策略。
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';

let postgres, folder, database, route, auth, adminToken;
const ORIGIN = 'http://127.0.0.1:3000';
const URL_BASE = ORIGIN + '/api/admin/discovery';

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-route-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'route', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:route@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  process.env.ADMIN_PASSWORD = 'test-admin-password-16';
  process.env.NODE_ENV = 'development';
  delete process.env.VENUE_DISCOVERY_ENABLED;
  delete process.env.APP_ORIGIN;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
  auth = await import('../server/admin-auth.ts');
  adminToken = auth.createAdminSession();
  route = await import('../app/api/admin/discovery/route.ts');
  const regions = await import('../server/discovery/regions.ts');
  await regions.importRegions(database);
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('route cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('route cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('route cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('route cleanup rm', error); }
});

const { NextRequest } = await import('next/server.js');
const get = (query, cookie) => new NextRequest(URL_BASE + '?' + query, { headers: cookie ? { cookie: 'verra_admin=' + cookie } : {} });
const post = (body, { cookie, origin, type } = {}) => new NextRequest(URL_BASE, {
  method: 'POST',
  headers: { host: '127.0.0.1:3000', 'content-type': type ?? 'application/json', ...(origin ? { origin } : {}), ...(cookie ? { cookie: 'verra_admin=' + cookie } : {}) },
  body: JSON.stringify(body),
});

test('生产环境与功能开关关闭：GET/POST 均 404，不触发写入', async t => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  process.env.NODE_ENV = 'production';
  assert.equal((await route.GET(get('view=overview', adminToken))).status, 404);
  assert.equal((await route.POST(post({ action: 'plan', enabled: true }, { cookie: adminToken, origin: ORIGIN }))).status, 404);
  process.env.NODE_ENV = 'development';
  process.env.VENUE_DISCOVERY_ENABLED = 'false';
  assert.equal((await route.GET(get('view=overview', adminToken))).status, 404);
  assert.equal((await route.POST(post({ action: 'plan', enabled: true }, { cookie: adminToken, origin: ORIGIN }))).status, 404);
  assert.equal((await database.query(`SELECT enabled FROM discovery_plans WHERE id='default'`)).rowCount, 0, '关闭时不得写入');
});

test('未登录与普通用户：GET/POST 均 401', async () => {
  assert.equal((await route.GET(get('view=overview'))).status, 401, '未登录');
  assert.equal((await route.GET(get('view=overview', 'forged.token.value'))).status, 401, '普通用户伪造令牌');
  assert.equal((await route.POST(post({ action: 'plan', enabled: true }, { origin: ORIGIN }))).status, 401);
  assert.equal((await route.POST(post({ action: 'plan', enabled: true }, { cookie: 'forged', origin: ORIGIN }))).status, 401);
});

test('跨站写入拒绝：Origin 不匹配 403，不触发外部调用或写入', async () => {
  const res = await route.POST(post({ action: 'plan', enabled: true }, { cookie: adminToken, origin: 'https://evil.example.com' }));
  assert.equal(res.status, 403);
  assert.equal((await database.query(`SELECT enabled FROM discovery_plans WHERE id='default'`)).rowCount, 0);
  // 缺失 Origin 同样拒绝
  assert.equal((await route.POST(post({ action: 'plan', enabled: true }, { cookie: adminToken }))).status, 403);
});

test('管理员合法访问：GET 视图 200，POST 同源动作生效，非法请求 400', async () => {
  const res = await route.GET(get('view=overview', adminToken));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.coverage && data.budget && data.preview);
  assert.equal((await route.GET(get('view=coverage', adminToken))).status, 200);
  assert.equal((await route.GET(get('view=hot&window=7', adminToken))).status, 200);
  assert.equal((await route.GET(get('view=runs', adminToken))).status, 200);
  assert.equal((await route.GET(get('view=sources', adminToken))).status, 200);
  assert.equal((await route.GET(get('view=place&id=bad', adminToken))).status, 400);
  assert.equal((await route.GET(get('view=nope', adminToken))).status, 400);
  // 同源 POST 启用计划
  const ok = await route.POST(post({ action: 'plan', enabled: true }, { cookie: adminToken, origin: ORIGIN }));
  assert.equal(ok.status, 200);
  assert.equal((await database.query(`SELECT enabled FROM discovery_plans WHERE id='default'`)).rows[0].enabled, true);
  // 非 JSON 内容类型拒绝
  assert.equal((await route.POST(post({ action: 'plan', enabled: false }, { cookie: adminToken, origin: ORIGIN, type: 'text/plain' }))).status, 400);
});