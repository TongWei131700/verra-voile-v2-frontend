// 0024 任务 2.2：来源登记、允许范围、分页检查、条件请求、内容指纹、域名限速与解析异常隔离。
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';

let postgres, folder, database, sources;

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-sources-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'sources', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:sources@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
  sources = await import('../server/discovery/sources.ts');
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('sources cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('sources cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('sources cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('sources cleanup rm', error); }
});

const base = {
  id: 'mct-notice', title: '文旅部正式公告', agency: '文化和旅游部',
  allow: [{ origin: 'https://zwgk.mct.gov.cn', pathPrefix: '/zfxxgkml/zykf/' }],
  region: null, purpose: 'change', parser: 'announcement',
};
const html = body => `<html><head><title>测试</title></head><body><main>${body}</main></body></html>`;
const ok = (body, headers = {}) => ({ url: 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/a.html', data: Buffer.from(html(body)), status: 200, headers });

test('来源登记：非法域名/路径/间隔拒绝，合法登记幂等且保留运行状态', async () => {
  await assert.rejects(() => sources.registerSource(database, { ...base, allow: [{ origin: 'http://zwgk.mct.gov.cn', pathPrefix: '/' }] }), /HTTPS|公开/);
  await assert.rejects(() => sources.registerSource(database, { ...base, allow: [{ origin: 'https://localhost', pathPrefix: '/' }] }), /HTTPS|公开/);
  await assert.rejects(() => sources.registerSource(database, { ...base, allow: [{ origin: 'https://127.0.0.1', pathPrefix: '/' }] }), /HTTPS|公开/);
  await assert.rejects(() => sources.registerSource(database, { ...base, minInterval: 2 }), /间隔/);
  await assert.rejects(() => sources.registerSource(database, { ...base, purpose: 'anything' }), /用途/);
  await assert.rejects(() => sources.registerSource(database, { ...base, allow: [] }), /来源/);
  const saved = await sources.registerSource(database, base);
  assert.equal(saved.id, 'mct-notice');
  assert.equal(saved.minInterval, 5);
  await database.query(`UPDATE discovery_sources SET failures=2,last_error='旧错误' WHERE id='mct-notice'`);
  const again = await sources.registerSource(database, { ...base, title: '文旅部公告（更新）' });
  assert.equal(again.title, '文旅部公告（更新）');
  const row = (await database.query(`SELECT failures,last_error FROM discovery_sources WHERE id='mct-notice'`)).rows[0];
  assert.equal(row.failures, 2, '重新登记不得重置运行状态');
});

test('允许范围：仅白名单域名与路径前缀，拒绝凭证与非 HTTPS', async () => {
  const source = await sources.getSource(database, 'mct-notice');
  assert.ok(sources.allowedUrl(source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/202412/t.html'));
  assert.throws(() => sources.allowedUrl(source, 'https://zwgk.mct.gov.cn/other/path.html'), /范围/);
  assert.throws(() => sources.allowedUrl(source, 'https://evil.mct.gov.cn/zfxxgkml/zykf/a.html'), /范围/);
  assert.throws(() => sources.allowedUrl(source, 'https://other.gov.cn/zfxxgkml/zykf/a.html'), /范围/);
  assert.throws(() => sources.allowedUrl(source, 'https://user:pass@zwgk.mct.gov.cn/zfxxgkml/zykf/a.html'), /HTTPS|公开/);
  assert.throws(() => sources.allowedUrl(source, 'http://zwgk.mct.gov.cn/zfxxgkml/zykf/a.html'), /HTTPS|公开/);
});

test('分页检查：同站白名单链接与下一页识别，外站与越界链接剔除', () => {
  const source = { ...base, allow: base.allow };
  const page = html(`<a href="/zfxxgkml/zykf/202501/b.html">公告二</a>
    <a href="https://zwgk.mct.gov.cn/zfxxgkml/zykf/202501/c.html">公告三</a>
    <a href="https://other.gov.cn/zfxxgkml/zykf/x.html">外站</a>
    <a href="/other/d.html">越界</a>
    <a href="/zfxxgkml/zykf/index_2.html">下一页</a>`);
  const result = sources.pageLinks(source, page, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/index.html');
  assert.equal(result.links.length, 3);
  assert.ok(result.links.every(l => l.startsWith('https://zwgk.mct.gov.cn/zfxxgkml/zykf/')));
  assert.equal(result.next, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/index_2.html');
});

test('内容指纹：正文一致则指纹一致，脚本噪声不影响；登录页拒绝', () => {
  const a = sources.contentFingerprint(html('<p>景区名单正文</p><script>var t=1;</script>'), 'https://x.cn/a');
  const b = sources.contentFingerprint(html('<p>景区名单正文</p><script>var t=2;</script><!-- 转载时间不同 -->'), 'https://x.cn/a');
  const c = sources.contentFingerprint(html('<p>另一份正文</p>'), 'https://x.cn/a');
  assert.equal(a, b, '转载噪声不得改变指纹');
  assert.notEqual(a, c);
  assert.throws(() => sources.contentFingerprint('<html><body>请登录</body></html>', 'https://x.cn/a'), /website/);
});

test('条件请求与指纹：304 与重复内容不重复解析，ETag 持久化并回传', async () => {
  const calls = [];
  const transport = async (url, image, signal, options) => {
    if (url.endsWith('/robots.txt')) return { url, data: Buffer.from('User-agent: *\nAllow: /\n'), status: 200, headers: {} };
    calls.push({ url, headers: options?.headers ?? {} });
    if (calls.length === 1) return ok('<p>第一版正文</p>', { etag: '"v1"', 'last-modified': 'Mon, 01 Dec 2025 00:00:00 GMT' });
    if (calls.length === 2) return ok('<p>第一版正文</p>', { etag: '"v1"' }); // 内容相同
    return { url, data: Buffer.alloc(0), status: 304, headers: {} };
  };
  const source = await sources.getSource(database, 'mct-notice');
  const url = 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/a.html';
  const first = await sources.collectPage(database, source, url, { transport, limiter: new sources.RateLimiter(0, 3, async () => {}) });
  assert.equal(first.unchanged, undefined);
  assert.ok(first.fingerprint && first.text.includes('第一版正文'));
  const second = await sources.collectPage(database, await sources.getSource(database, 'mct-notice'), url, { transport, limiter: new sources.RateLimiter(0, 3, async () => {}) });
  assert.equal(second.unchanged, 'fingerprint', '相同内容指纹去重');
  assert.ok(calls[1].headers['If-None-Match'] === '"v1"', '第二次请求携带 ETag');
  const third = await sources.collectPage(database, await sources.getSource(database, 'mct-notice'), url, { transport, limiter: new sources.RateLimiter(0, 3, async () => {}) });
  assert.equal(third.unchanged, 'etag');
  const stored = (await database.query(`SELECT etag,fingerprint FROM discovery_pages WHERE source='mct-notice' AND url=$1`, [url])).rows[0];
  assert.equal(stored.etag, '"v1"');
  assert.ok(stored.fingerprint);
  const state = await sources.getSource(database, 'mct-notice');
  assert.ok(state.lastSuccess, '成功采集记录最近成功');
  assert.equal(state.failures, 0);
});

test('异常隔离：明确拒绝立即停用，连续失败三次隔离，成功重置，骤降暂停写入', async () => {
  await sources.registerSource(database, { ...base, id: 'iso-test', parser: 'announcement' });
  const deny = async () => { throw Error('forbidden'); };
  const source = await sources.getSource(database, 'iso-test');
  await assert.rejects(() => sources.collectPage(database, source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/x.html',
    { transport: deny, limiter: new sources.RateLimiter(0, 3, async () => {}) }), /forbidden/);
  assert.equal((await sources.getSource(database, 'iso-test')).disabled, true, '明确拒绝立即停用');
  await database.query(`UPDATE discovery_sources SET disabled=false,failures=0 WHERE id='iso-test'`);
  const broken = async () => { throw Error('website'); };
  for (let i = 0; i < 2; i++) {
    await assert.rejects(async () => sources.collectPage(database, await sources.getSource(database, 'iso-test'), 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/x.html',
      { transport: broken, limiter: new sources.RateLimiter(0, 3, async () => {}) }), /website/);
    assert.equal((await sources.getSource(database, 'iso-test')).disabled, false);
  }
  await assert.rejects(async () => sources.collectPage(database, await sources.getSource(database, 'iso-test'), 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/x.html',
    { transport: broken, limiter: new sources.RateLimiter(0, 3, async () => {}) }), /website/);
  const isolated = await sources.getSource(database, 'iso-test');
  assert.equal(isolated.disabled, true, '连续三次失败隔离');
  assert.ok(isolated.lastError);
  await database.query(`UPDATE discovery_sources SET disabled=false,failures=2 WHERE id='iso-test'`);
  await sources.recordSuccess(database, 'iso-test', {});
  assert.equal((await sources.getSource(database, 'iso-test')).failures, 0, '成功重置失败计数');
  // 解析数量骤降暂停写入
  await sources.noteParseCount(database, 'iso-test', 20);
  const drop = await sources.noteParseCount(database, 'iso-test', 3);
  assert.equal(drop.paused, true);
  assert.equal((await sources.getSource(database, 'iso-test')).disabled, true);
  await database.query(`UPDATE discovery_sources SET disabled=false WHERE id='iso-test'`);
  const stable = await sources.noteParseCount(database, 'iso-test', 22);
  assert.equal(stable.paused, false);
});

test('robots：禁止路径拒绝采集，crawl-delay 取更严值，robots 拒绝访问则停', async () => {
  await sources.registerSource(database, { ...base, id: 'robots-test' });
  const source = await sources.getSource(database, 'robots-test');
  const robotsText = 'User-agent: *\nDisallow: /zfxxgkml/zykf/private/\nCrawl-delay: 12\n';
  const transport = async (url, image, signal, options) => {
    if (url.endsWith('/robots.txt')) return { url, data: Buffer.from(robotsText), status: 200, headers: { 'content-type': 'text/plain' } };
    return ok('<p>正文</p>');
  };
  const limiter = new sources.RateLimiter(0, 3, async () => {});
  const cache = new Map();
  await assert.rejects(() => sources.collectPage(database, source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/private/a.html',
    { transport, limiter, robotsCache: cache }), /robots/);
  const allowed = await sources.collectPage(database, source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/public/a.html', { transport, limiter, robotsCache: cache });
  assert.ok(allowed.fingerprint);
  const rules = await sources.robotsRules(source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/public/a.html', new AbortController().signal, transport, cache);
  assert.equal(rules.crawlDelay, 12);
  const denyRobots = async url => { if (url.endsWith('/robots.txt')) throw Error('forbidden'); return ok('<p>正文</p>'); };
  await assert.rejects(() => sources.collectPage(database, source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/public/b.html',
    { transport: denyRobots, limiter, robotsCache: new Map() }), /forbidden/);
  assert.equal((await sources.getSource(database, 'robots-test')).disabled, true, 'robots 拒绝访问同样隔离来源');
});

test('域名限速：单域名串行且间隔达标，全局并发受限，跨域并行', async () => {
  const limiter = new sources.RateLimiter(40, 2);
  const events = [];
  const task = (domain, name, ms) => limiter.run(domain, 0, async () => {
    events.push(['start', name, Date.now()]);
    await new Promise(r => setTimeout(r, ms));
    events.push(['end', name, Date.now()]);
    return name;
  });
  const started = Date.now();
  const results = await Promise.all([task('a.cn', 'a1', 30), task('a.cn', 'a2', 10), task('b.cn', 'b1', 10), task('c.cn', 'c1', 10)]);
  assert.deepEqual(results.sort(), ['a1', 'a2', 'b1', 'c1']);
  const a1 = events.find(e => e[0] === 'start' && e[1] === 'a1');
  const a2 = events.find(e => e[0] === 'start' && e[1] === 'a2');
  const a1End = events.find(e => e[0] === 'end' && e[1] === 'a1');
  assert.ok(a2[2] >= a1End[2], '同域名不得并发');
  assert.ok(a2[2] - a1[2] >= 38, '同域名间隔至少 40ms');
  const running = name => events.filter(e => e[1] === name);
  assert.ok(running('b1').length === 2 && running('c1').length === 2);
  // 全局并发 2：a1 占用时 b1/c1 最多一个同时运行
  const bStart = events.find(e => e[0] === 'start' && e[1] === 'b1')[2];
  const cStart = events.find(e => e[0] === 'start' && e[1] === 'c1')[2];
  const aEnd = a1End[2];
  assert.ok(Math.max(bStart, cStart) >= Math.min(aEnd, started + 200), '全局并发约束生效');
});

test('预算回调：每次实际抓取扣减一次，超限不抓取不写入', async () => {
  await sources.registerSource(database, { ...base, id: 'budget-test' });
  let spent = 0;
  const transport = async () => ok('<p>预算正文</p>');
  const source = await sources.getSource(database, 'budget-test');
  const limiter = new sources.RateLimiter(0, 3, async () => {});
  await sources.collectPage(database, source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/budget.html',
    { transport, limiter, spend: () => { spent++; } });
  assert.equal(spent, 1);
  const before = await database.query(`SELECT count(*)::int AS n FROM discovery_pages WHERE source='budget-test'`);
  await assert.rejects(() => sources.collectPage(database, source, 'https://zwgk.mct.gov.cn/zfxxgkml/zykf/budget2.html',
    { transport, limiter, spend: () => { throw Error('limit'); } }), /limit/);
  const after = await database.query(`SELECT count(*)::int AS n FROM discovery_pages WHERE source='budget-test'`);
  assert.equal(after.rows[0].n, before.rows[0].n, '超限不得写入');
});