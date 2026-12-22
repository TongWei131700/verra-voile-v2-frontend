// 0024 任务 3.4：复用 0023 制卡与 0022 审核；独立来源、私有预览、图片依据、差异更新、原商品关联、幂等入库。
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
import { importCatalog } from '../db/import-catalog.mjs';

let postgres, folder, database, cards, catalogAdmin, regions;

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-cards-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'cards', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:cards@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await importCatalog(pool, JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8')));
  await pool.end();
  pg.types.setTypeParser(1082, v => v);
  database = (await import('../server/admin-db.ts')).writer();
  cards = await import('../server/discovery/cards.ts');
  catalogAdmin = await import('../server/catalog-admin.ts');
  regions = await import('../server/discovery/regions.ts');
  await regions.importRegions(database);
  await database.query(`INSERT INTO discovery_sources(id,title,agency,allow,purpose,parser) VALUES('disc','发现来源','测试机构','[]','list','announcement')`);
  await database.query(`INSERT INTO discovery_runs(id,region,summary) VALUES('00000000-0000-0000-0000-000000000001','11','{}')`);
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('cards cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('cards cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('cards cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('cards cleanup rm', error); }
});

const RUN = '00000000-0000-0000-0000-000000000001';
const mkPlace = async (name, opts = {}) => {
  const id = randomUUID();
  await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,city,status,product_id) VALUES($1,$2,$3,$4,$5,$6,$7)`,
    [id, opts.kind ?? 'attraction', name, name, opts.city ?? null, opts.status ?? 'active', opts.productId ?? null]);
  await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,$2)`, [id, opts.region ?? '3301']);
  await database.query(`INSERT INTO discovery_evidence(id,place,source,url,kind,fingerprint,excerpt) VALUES($1,$2,'disc','https://example.cn/'||$3||'/'||$4,'listing',$4,'摘录')`, [randomUUID(), id, name, id]);
  return id;
};
const cand = (placeId, name, over = {}) => ({ placeId, name, kind: 'attraction', city: '杭州', url: 'https://example.cn/x', excerpt: name, stage: 'official', ...over });
const seedProduct = async (id, name, local) => {
  await database.query(`INSERT INTO catalog_edits(category,data,revision) VALUES('venue',jsonb_build_object('products',jsonb_build_object($1::text,jsonb_build_object('name',$2::text,'local',$3::text,'country','中国','image','https://example.cn/i.jpg','description','d','styles','[]'::jsonb)),'styles','{}'::jsonb),1)
    ON CONFLICT(category) DO UPDATE SET data=jsonb_set(catalog_edits.data,('{products,'||$1||'}')::text[],jsonb_build_object('name',$2::text,'local',$3::text,'country','中国','image','https://example.cn/i.jpg','description','d','styles','[]'::jsonb))`, [id, name, local]);
};

test('新增候选：独立来源标记、私有占位、关联地点与运行，不计用户提及', async () => {
  const place = await mkPlace('新增景点甲');
  const result = await cards.commitCandidates(database, [cand(place, '新增景点甲')], { runId: RUN });
  assert.equal(result.created, 1);
  const draft = (await database.query(`SELECT * FROM inspiration_drafts WHERE discovery_place=$1`, [place])).rows[0];
  assert.equal(draft.category, 'admin');
  assert.equal(draft.suggested_category, 'venue');
  assert.equal(draft.discovery_run, RUN);
  assert.equal(draft.mentions, 1);
  assert.equal(draft.metadata.illustrative, true, '缺合规封面私有占位');
  assert.equal(draft.metadata.inputKind, 'discovery', '独立来源标记');
  assert.ok(draft.metadata.sources.some(s => s.url === 'https://example.cn/x'));
  assert.equal((await database.query('SELECT draft_key FROM discovery_places WHERE id=$1', [place])).rows[0].draft_key, draft.normalized_name);
});

test('幂等入库：重复候选不建第二张、不增提及', async () => {
  const place = await mkPlace('幂等景点');
  await cards.commitCandidates(database, [cand(place, '幂等景点')], { runId: RUN });
  const again = await cards.commitCandidates(database, [cand(place, '幂等景点')], { runId: RUN });
  assert.equal(again.created, 0);
  assert.equal(again.duplicated, 1);
  assert.equal((await database.query('SELECT count(*)::int AS n FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0].n, 1);
  assert.equal((await database.query('SELECT mentions FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0].mentions, 1);
});

test('查重：正式商品、用户待审、手动制卡明确重复只补来源关联', async () => {
  await seedProduct('idea-xihu', '西湖', '杭州');
  const p1 = await mkPlace('西湖', { city: '杭州' });
  const r1 = await cards.commitCandidates(database, [cand(p1, '西湖', { city: '杭州' })], { runId: RUN });
  assert.equal(r1.duplicated, 1);
  assert.equal(r1.created, 0);
  assert.equal((await database.query(`SELECT count(*)::int AS n FROM inspiration_drafts WHERE name='西湖'`)).rows[0].n, 0);
  // 用户待审
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,mentions) VALUES('venue','灵隐寺','灵隐寺','用户原话','{}',3)`);
  const p2 = await mkPlace('灵隐寺');
  const r2 = await cards.commitCandidates(database, [cand(p2, '灵隐寺')], { runId: RUN });
  assert.equal(r2.duplicated, 1);
  assert.equal((await database.query(`SELECT mentions FROM inspiration_drafts WHERE normalized_name='灵隐寺' AND category='venue'`)).rows[0].mentions, 3, '不修改用户提及');
  // 手动制卡
  const batch = randomUUID();
  await database.query(`INSERT INTO card_batches(id,kind,fingerprint) VALUES($1,'text','fp')`, [batch]);
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,batch_id) VALUES('admin','手动景点','手动景点','素材','{}',$1)`, [batch]);
  const p3 = await mkPlace('手动景点');
  const r3 = await cards.commitCandidates(database, [cand(p3, '手动景点')], { runId: RUN });
  assert.equal(r3.duplicated, 1);
  assert.equal((await database.query(`SELECT count(*)::int AS n FROM inspiration_drafts WHERE normalized_name='手动景点'`)).rows[0].n, 1);
});

test('已驳回不自动复活', async () => {
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,status) VALUES('admin','曾驳回景点','曾驳回景点','证据','{}','rejected')`);
  const place = await mkPlace('曾驳回景点');
  const result = await cards.commitCandidates(database, [cand(place, '曾驳回景点')], { runId: RUN });
  assert.equal(result.rejected, 1);
  assert.equal(result.created, 0);
  assert.equal((await database.query(`SELECT status FROM inspiration_drafts WHERE normalized_name='曾驳回景点'`)).rows[0].status, 'rejected');
});

test('异地同名：补充城市限定显示名，原商品不受影响', async () => {
  await seedProduct('idea-xihu2', '西湖', '杭州');
  const place = await mkPlace('西湖', { city: '惠州', region: '4413' });
  const result = await cards.commitCandidates(database, [cand(place, '西湖', { city: '惠州' })], { runId: RUN });
  assert.equal(result.created, 1);
  const draft = (await database.query('SELECT name FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0];
  assert.equal(draft.name, '惠州西湖', '城市限定显示名');
  assert.equal((await database.query(`SELECT data->'products'->'idea-xihu2'->>'name' AS name FROM catalog_edits WHERE category='venue'`)).rows[0].name, '西湖');
});

test('差异更新：实质变化提交更新建议，仅热度变化不建卡，正式商品不被覆盖', async () => {
  await seedProduct('idea-upd', '旧名景区', '杭州');
  const place = await mkPlace('旧名景区', { city: '杭州', productId: 'idea-upd' });
  const result = await cards.commitCandidates(database, [cand(place, '新名景区', { city: '杭州' })], { runId: RUN });
  assert.equal(result.updated, 1);
  const draft = (await database.query(`SELECT metadata FROM inspiration_drafts WHERE discovery_place=$1 AND metadata ? 'update'`, [place])).rows[0];
  assert.equal(draft.metadata.update.productId, 'idea-upd');
  assert.equal(draft.metadata.update.before.name, '旧名景区');
  assert.equal(draft.metadata.update.after.name, '新名景区');
  assert.equal((await database.query(`SELECT data->'products'->'idea-upd'->>'name' AS name FROM catalog_edits WHERE category='venue'`)).rows[0].name, '旧名景区', '正式商品不被自动覆盖');
  // 仅热度变化（名称地点状态一致）→ 不建卡
  const heatOnly = await cards.commitCandidates(database, [cand(place, '旧名景区', { city: '杭州' })], { runId: RUN });
  assert.equal(heatOnly.created, 0);
  assert.equal(heatOnly.updated, 0);
  assert.equal(heatOnly.duplicated, 1);
});

test('单次制卡上限 12 张，闭园地点拦截', async () => {
  const many = [];
  for (let i = 0; i < 15; i++) many.push(cand(await mkPlace('批量景点' + i), '批量景点' + i));
  const result = await cards.commitCandidates(database, many, { runId: RUN, cardLimit: 12 });
  assert.equal(result.created, 12);
  const closed = await mkPlace('闭园景点', { status: 'closed' });
  const blocked = await cards.commitCandidates(database, [cand(closed, '闭园景点')], { runId: RUN });
  assert.equal(blocked.blocked, 1);
  assert.equal(blocked.created, 0);
});

test('批量清空边界：仅待审移驳回，地点主档/观测/正式商品不受影响', async () => {
  const place = await mkPlace('清空景点');
  await cards.commitCandidates(database, [cand(place, '清空景点')], { runId: RUN });
  const draft = (await database.query('SELECT normalized_name AS key, mentions FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0];
  const placesBefore = (await database.query('SELECT count(*)::int AS n FROM discovery_places')).rows[0].n;
  const evidenceBefore = (await database.query('SELECT count(*)::int AS n FROM discovery_evidence')).rows[0].n;
  await catalogAdmin.rejectDrafts([{ category: 'admin', key: draft.key, mentions: draft.mentions }]);
  assert.equal((await database.query('SELECT status FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0].status, 'rejected');
  assert.equal((await database.query('SELECT count(*)::int AS n FROM discovery_places')).rows[0].n, placesBefore);
  assert.equal((await database.query('SELECT count(*)::int AS n FROM discovery_evidence')).rows[0].n, evidenceBefore);
});

test('未审批对公开目录不可见；审核通过后入库并关联原地点', async () => {
  const place = await mkPlace('审核景点');
  await cards.commitCandidates(database, [cand(place, '审核景点')], { runId: RUN });
  const before = await catalogAdmin.readCatalog('venue');
  assert.ok(!before.products.some(p => p.name === '审核景点'), '待审不入公开目录');
  const draft = (await database.query('SELECT normalized_name AS key, mentions FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0];
  const approved = await catalogAdmin.reviewDraft('admin', {
    decision: 'approve', targetCategory: 'venue', key: draft.key, mentions: draft.mentions,
    name: '审核景点', image: 'https://example.cn/cover.jpg', local: '杭州', country: '中国', description: '描述', styles: [], revision: before.revision,
  });
  assert.ok(approved.productId.startsWith('idea-'));
  await cards.syncApprovedPlaces(database);
  assert.equal((await database.query('SELECT product_id FROM discovery_places WHERE id=$1', [place])).rows[0].product_id, approved.productId);
  const after = await catalogAdmin.readCatalog('venue');
  assert.ok(after.products.some(p => p.id === approved.productId));
});

test('5.3 删除测试商品：用户数据与手动制卡不受影响，公开目录不再展示', async () => {
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,mentions) VALUES('venue','用户原话景点','用户原话景点','用户原话','{}',5)`);
  const batch = randomUUID();
  await database.query(`INSERT INTO card_batches(id,kind,fingerprint) VALUES($1,'text','fp53')`, [batch]);
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,batch_id) VALUES('admin','手动制卡景点','手动制卡景点','素材','{}',$1)`, [batch]);
  const place = await mkPlace('删除测试景点');
  await cards.commitCandidates(database, [cand(place, '删除测试景点')], { runId: RUN });
  const draft = (await database.query('SELECT normalized_name AS key, mentions FROM inspiration_drafts WHERE discovery_place=$1', [place])).rows[0];
  const catalog = await catalogAdmin.readCatalog('venue');
  const approved = await catalogAdmin.reviewDraft('admin', {
    decision: 'approve', targetCategory: 'venue', key: draft.key, mentions: draft.mentions,
    name: '删除测试景点', image: 'https://example.cn/c.jpg', local: '杭州', country: '中国', description: 'd', styles: [], revision: catalog.revision,
  });
  await cards.syncApprovedPlaces(database);
  assert.ok((await catalogAdmin.readCatalog('venue')).products.some(p => p.id === approved.productId));
  const current = await catalogAdmin.readCatalog('venue');
  await catalogAdmin.writeCatalog('venue', { kind: 'products', id: approved.productId, operation: 'delete', revision: current.revision });
  assert.ok(!(await catalogAdmin.readCatalog('venue')).products.some(p => p.id === approved.productId), '删除后公开目录不再展示');
  assert.equal((await database.query(`SELECT mentions FROM inspiration_drafts WHERE normalized_name='用户原话景点'`)).rows[0].mentions, 5, '用户提及不受影响');
  assert.equal((await database.query(`SELECT status FROM inspiration_drafts WHERE normalized_name='手动制卡景点'`)).rows[0].status, 'pending', '手动制卡不受影响');
  assert.equal((await database.query('SELECT count(*)::int AS n FROM discovery_places WHERE id=$1', [place])).rows[0].n, 1, '地点主档保留');
});