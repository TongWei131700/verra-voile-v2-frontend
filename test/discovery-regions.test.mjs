// 0024 任务 2.1：地域清单、简繁别名、直辖市、自治州、县域、港澳台、跨省与行政变更。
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

let postgres, folder, database, regions;

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-regions-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'regions', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:regions@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await importCatalog(pool, JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8')));
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
  regions = await import('../server/discovery/regions.ts');
  await regions.importRegions(database);
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('regions cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('regions cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('regions cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('regions cleanup rm', error); }
});

test('地域清单：34 省级地区、版本化导入幂等、分级城市齐全', async () => {
  const catalog = regions.loadRegions();
  assert.equal(catalog.regions.length, 34);
  assert.ok(catalog.version && catalog.checkedOn && catalog.source);
  const codes = catalog.regions.map(r => r.code);
  assert.equal(new Set(codes).size, 34);
  // 内地 31 + 港澳台 3
  for (const code of ['11','12','13','14','15','21','22','23','31','32','33','34','35','36','37','41','42','43','44','45','46','50','51','52','53','54','61','62','63','64','65','71','81','82'])
    assert.ok(codes.includes(code), '缺少省级地区 ' + code);
  const again = await regions.importRegions(database);
  assert.equal(again.provinces, 34);
  const count = await database.query('SELECT count(*)::int AS n FROM discovery_regions');
  const first = await database.query('SELECT count(*)::int AS n FROM discovery_versions');
  assert.equal(first.rows[0].n, 1, '重复导入不得新增版本');
  // 浙江 11 地级市全部在列，杭州宁波一级
  const zj = await database.query(`SELECT code,name,tier FROM discovery_regions WHERE parent='33' ORDER BY code`);
  assert.equal(zj.rows.length, 11);
  assert.equal(zj.rows.find(r => r.name === '杭州市').tier, 1);
  assert.equal(zj.rows.find(r => r.name === '宁波市').tier, 1);
  assert.equal(zj.rows.find(r => r.name === '温州市').tier, 2);
  // 四川 18 市 + 3 自治州
  const sc = await database.query(`SELECT level,count(*)::int AS n FROM discovery_regions WHERE parent='51' GROUP BY level`);
  assert.equal(sc.rows.find(r => r.level === 'city').n, 18);
  assert.equal(sc.rows.find(r => r.level === 'prefecture').n, 3);
  assert.ok(count.rows[0].n > 350, '全国地级目标应超过 350 个');
});

test('简繁别名与简称：繁体全名、单字简称、后缀剥离均可解析', async () => {
  for (const [input, code] of [
    ['廣州市', '4401'], ['內蒙古', '15'], ['烏魯木齊', '6501'], ['黑龍江省', '23'],
    ['貴陽', '5201'], ['麗江', '5307'], ['陝西', '61'], ['廣東', '44'],
    ['粤', '44'], ['浙', '33'], ['蜀', '51'], ['杭州市', '3301'], ['杭州', '3301'],
    ['北京市', '11'], ['北京', '1101'], ['延边州', '2224'], ['黔西南州', '5223'],
    ['凉山州', '5134'], ['西双版纳', '5328'], ['大兴安岭', '2327'], ['阿里', '5425'],
  ]) {
    const found = await regions.resolveRegion(database, input);
    assert.ok(found, '无法解析 ' + input);
    assert.equal(found.code, code, input + ' 应解析为 ' + code + '，实际 ' + found.code);
  }
  assert.equal(await regions.resolveRegion(database, '不存在的地方'), null);
  assert.equal(await regions.resolveRegion(database, ''), null);
});

test('直辖市：单城市目标，不重复制造省市同名卡', async () => {
  for (const code of ['11', '12', '31', '50']) {
    const cities = await database.query(`SELECT code,name,tier FROM discovery_regions WHERE parent=$1`, [code]);
    assert.equal(cities.rows.length, 1, code + ' 直辖市只允许一个城市目标');
    assert.equal(cities.rows[0].tier, 1);
  }
  const cov = await regions.coverage(database);
  const bj = cov.provinces.find(p => p.code === '11');
  assert.equal(bj.tier1.target, 1);
  assert.equal(bj.tier1.cities.length, 1);
  assert.equal(bj.tier1.cities[0].name, '北京市');
});

test('自治州/盟/地区：驻地作为二级城市目标，别名保留', async () => {
  const ls = await regions.resolveRegion(database, '凉山彝族自治州');
  assert.equal(ls.level, 'prefecture');
  assert.equal(ls.seat, '西昌市');
  const cov = await regions.coverage(database);
  const sc = cov.provinces.find(p => p.code === '51');
  const liangshan = sc.tier2.cities.find(c => c.code === '5134');
  assert.ok(liangshan, '凉山州应在二级目标中');
  assert.equal(liangshan.name, '西昌市', '自治州目标名使用驻地');
  const xl = await database.query(`SELECT seat FROM discovery_regions WHERE code='1525'`);
  assert.equal(xl.rows[0].seat, '锡林浩特市');
  const ali = await database.query(`SELECT seat FROM discovery_regions WHERE code='5425'`);
  assert.equal(ali.rows[0].seat, '噶尔县');
});

test('县域与省直管：海南文昌、河南济源、湖北神农架按县域层级', async () => {
  for (const [name, level] of [['文昌市', 'county'], ['济源市', 'county'], ['神农架林区', 'county'], ['仙桃市', 'county']]) {
    const row = await database.query(`SELECT level FROM discovery_regions WHERE name=$1`, [name]);
    assert.equal(row.rows[0]?.level, level, name + ' 层级错误');
  }
});

test('港澳台：本地层级映射，不强套地级市结构', async () => {
  const hk = await database.query(`SELECT name,level,tier FROM discovery_regions WHERE parent='81' ORDER BY code`);
  assert.ok(hk.rows.some(r => r.level === 'destination' && r.tier === 1), '香港应有目的地级目标');
  assert.ok(hk.rows.some(r => r.level === 'district' && r.name === '九龙'));
  const mo = await database.query(`SELECT level FROM discovery_regions WHERE parent='82'`);
  assert.ok(mo.rows.some(r => r.level === 'destination'));
  const tw = await database.query(`SELECT level,count(*)::int AS n FROM discovery_regions WHERE parent='71' GROUP BY level`);
  assert.ok(tw.rows.find(r => r.level === 'city').n >= 9, '台湾当地城市映射');
  assert.ok(tw.rows.find(r => r.level === 'county').n >= 10, '台湾县域映射');
  const taipei = await regions.resolveRegion(database, '台北');
  assert.equal(taipei.code, '7101');
});

test('行政变更：旧代码旧名映射到新地区，未知旧码拒绝', async () => {
  const old = await regions.resolveRegion(database, '3712');
  assert.equal(old.code, '3701', '莱芜旧码应映射到济南');
  const oldName = await regions.resolveRegion(database, '莱芜市');
  assert.equal(oldName.code, '3701');
  const rkz = await regions.resolveRegion(database, '日喀则地区');
  assert.equal(rkz.code, '5402');
  assert.equal(await regions.resolveRegion(database, '9999'), null);
  const changes = await database.query('SELECT count(*)::int AS n FROM discovery_region_changes');
  assert.ok(changes.rows[0].n >= 4);
});

test('跨省景点：一个实体关联多个地区，各地分别计数但实体唯一', async () => {
  const place = randomUUID();
  await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,city) VALUES($1,'attraction','测试跨区景区','测试跨区景区','杭州市')`, [place]);
  await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,'3301'),($1,'3410')`, [place]);
  await database.query(`INSERT INTO discovery_sources(id,title,agency,allow,purpose,parser) VALUES('test-cross','测试','测试机构','[]','list','test')`);
  await database.query(`INSERT INTO discovery_evidence(id,place,source,url,kind,fingerprint,excerpt) VALUES($1,$2,'test-cross','https://example.cn/a','listing','fp-cross','原文摘录')`, [randomUUID(), place]);
  const cov = await regions.coverage(database);
  const hz = cov.provinces.find(p => p.code === '33').tier1.cities.find(c => c.code === '3301');
  const hs = cov.provinces.find(p => p.code === '34').tier2.cities.find(c => c.code === '3410');
  assert.equal(hz.attractions.valid, 1);
  assert.equal(hs.attractions.valid, 1);
  const entities = await database.query(`SELECT count(*)::int AS n FROM discovery_places WHERE normalized_name='测试跨区景区'`);
  assert.equal(entities.rows[0].n, 1, '跨区景区只保留一个实体');
});

test('覆盖统计：驳回、删除、无证据、重复不计数；缺口保留', async () => {
  const city = randomUUID();
  await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,city,draft_key) VALUES($1,'city','宁波市','宁波市','宁波','宁波市')`, [city]);
  await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,'3302')`, [city]);
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,discovery_place) VALUES('admin','宁波市','宁波市','证据','{}',$1)`, [city]);
  // 五个景点：有效 2（有证据）、驳回 1、无证据 1、重复 1
  const mk = async (name, opts = {}) => {
    const id = randomUUID();
    await database.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,city,status,draft_key,product_id) VALUES($1,'attraction',$2,$3,'宁波',$4,$5,$6)`,
      [id, name, name, opts.status ?? 'active', opts.draftKey ?? null, opts.productId ?? null]);
    await database.query(`INSERT INTO discovery_place_regions(place,region) VALUES($1,'3302')`, [id]);
    if (opts.evidence) await database.query(`INSERT INTO discovery_evidence(id,place,source,url,kind,fingerprint,excerpt) VALUES($1,$2,'test-cross','https://example.cn/'||$3||'/'||$4,'listing',$4,'摘录')`, [randomUUID(), id, name, id]);
    if (opts.draftStatus) await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,status,discovery_place) VALUES('admin',$1,$2,'证据','{}',$3,$4)`, [name, name, opts.draftStatus, id]);
    return id;
  };
  await mk('天一阁', { evidence: true });
  await mk('东钱湖', { evidence: true });
  await mk('被驳回景点', { evidence: true, draftStatus: 'rejected', draftKey: '被驳回景点' });
  await mk('无证据景点', {});
  await mk('天一阁', { evidence: true }); // 同名重复
  const cov = await regions.coverage(database);
  const nb = cov.provinces.find(p => p.code === '33').tier1.cities.find(c => c.code === '3302');
  assert.equal(nb.cityCard, 'pending', '城市卡待审状态');
  assert.equal(nb.attractions.valid, 2, '驳回/无证据/重复不计数');
  assert.equal(nb.attractions.target, 5);
  assert.equal(nb.attractions.gap, 3);
  assert.equal(cov.provinces.find(p => p.code === '33').started, true);
  assert.equal(cov.provinces.find(p => p.code === '63').started, false, '无卡地区不算已启动');
  assert.ok(cov.checkedOn && cov.version, '覆盖率分母与核查日期同屏');
  // 城市卡入库后 approved；商品删除后不计数
  await database.query(`UPDATE inspiration_drafts SET status='approved',product_id='idea-test-nb' WHERE normalized_name='宁波市'`);
  await database.query(`UPDATE discovery_places SET product_id='idea-test-nb',draft_key=NULL WHERE id=$1`, [city]);
  await database.query(`INSERT INTO catalog_edits(category,data,revision) VALUES('venue',jsonb_build_object('products',jsonb_build_object('idea-test-nb',jsonb_build_object('name','宁波市'))),1) ON CONFLICT(category) DO UPDATE SET data=excluded.data`);
  const cov2 = await regions.coverage(database);
  assert.equal(cov2.provinces.find(p => p.code === '33').tier1.cities.find(c => c.code === '3302').cityCard, 'approved');
  await database.query(`UPDATE catalog_edits SET data=jsonb_set(data,'{products,idea-test-nb}','null') WHERE category='venue'`);
  const cov3 = await regions.coverage(database);
  assert.equal(cov3.provinces.find(p => p.code === '33').tier1.cities.find(c => c.code === '3302').cityCard, 'none', '已删除商品不计数');
});

test('清单校验：重复代码、缺驻地自治州、非法层级拒绝导入', () => {
  const base = regions.loadRegions();
  const dup = structuredClone(base);
  dup.regions[2].children.push({ ...dup.regions[2].children[0] });
  assert.throws(() => regions.validateRegions(dup), /重复/);
  const noSeat = structuredClone(base);
  const prefecture = noSeat.regions.find(r => r.code === '51').children.find(c => c.level === 'prefecture');
  delete prefecture.seat;
  assert.throws(() => regions.validateRegions(noSeat), /驻地/);
  const badLevel = structuredClone(base);
  badLevel.regions[0].children[0].level = 'town';
  assert.throws(() => regions.validateRegions(badLevel), /层级/);
});