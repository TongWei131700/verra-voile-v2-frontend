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
import { importCatalog } from '../db/import-catalog.mjs';

let postgres;
let folder;
let database;

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-review-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'review', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:review@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await importCatalog(pool, JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8')));
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('review cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('review cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('review cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('review cleanup rm', error); }
});

test('审核通过/驳回/同名冲突仅影响本板块正式目录', async () => {
  const { reviewDraft, readCatalog } = await import('../server/catalog-admin.ts');
  const metadata = { kind: 'concept', keywords: ['白色'], sources: [{ title: '来源', url: 'https://example.cn/a' }], reason: '理由', description: '描述' };
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata)
    VALUES ('venue','同名灵感','同名灵感','用户原话',$1),('dresses','同名灵感','同名灵感','用户原话',$1)`, [metadata]);
  const dressesBefore = await readCatalog('dresses');
  const approved = await reviewDraft('venue', {
    decision: 'approve', key: '同名灵感', mentions: 1, name: '同名灵感',
    image: 'https://example.cn/cover.jpg', local: '', country: '', description: '描述', styles: [],
  });
  assert.ok(approved.productId.startsWith('idea-'));
  const venueAfter = await readCatalog('venue');
  assert.ok(venueAfter.products.some(item => item.id === approved.productId));
  const dressesAfter = await readCatalog('dresses');
  assert.equal(dressesAfter.products.length, dressesBefore.products.length);
  assert.ok(!dressesAfter.products.some(item => item.id === approved.productId));
  assert.equal((await database.query(`SELECT status FROM inspiration_drafts WHERE category='dresses' AND normalized_name='同名灵感'`)).rows[0].status, 'pending');

  await assert.rejects(() => reviewDraft('dresses', {
    decision: 'approve', key: '同名灵感', mentions: 1, name: dressesBefore.products[0].name,
    image: 'https://example.cn/cover.jpg', styles: [],
  }), /同名商品/);
  assert.equal((await database.query(`SELECT status FROM inspiration_drafts WHERE category='dresses' AND normalized_name='同名灵感'`)).rows[0].status, 'pending');

  const rejected = await reviewDraft('dresses', { decision: 'reject', key: '同名灵感', mentions: 1 });
  assert.equal(rejected.productId, null);
  assert.equal((await database.query(`SELECT status, product_id FROM inspiration_drafts WHERE category='dresses' AND normalized_name='同名灵感'`)).rows[0].status, 'rejected');
  await assert.rejects(() => reviewDraft('venue', { decision: 'reject', key: '同名灵感', mentions: 99 }), /已变化/);
});
test('千问 -1 不限量仍计数，0 禁用，正数并发限额有效', async t => {
  const { provider } = await import('../server/inspiration/provider.ts');
  const saved = {...process.env};
  t.after(()=>{process.env=saved;});
  process.env.QWEN_BASE_URL='https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1';
  process.env.DASHSCOPE_API_KEY='test';
  const network=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"keywords":[],"exclude":[],"preferences":[]}'}}]}));
  const call=provider(new AbortController().signal,'budget-test');
  const spend=()=>call('intent',{});
  process.env.QWEN_DAILY_CALL_LIMIT='0';
  await assert.rejects(spend(),/limit/);
  process.env.QWEN_DAILY_CALL_LIMIT='-1';
  await spend();
  await spend();
  process.env.QWEN_DAILY_CALL_LIMIT='3';
  const attempts=await Promise.allSettled([spend(),spend()]);
  assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
  process.env.QWEN_DAILY_CALL_LIMIT='-1';
  await spend();
  process.env.QWEN_DAILY_CALL_LIMIT='0';
  await assert.rejects(spend(),/limit/);
  assert.equal(network.mock.callCount(),4);
  assert.equal((await database.query('SELECT calls FROM inspiration_budget WHERE day=current_date')).rows[0].calls,4);
});
