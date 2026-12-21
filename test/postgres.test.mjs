import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, test } from '@jest/globals';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';
import { importCatalog } from '../db/import-catalog.mjs';

const name = 'tdd_' + randomBytes(6).toString('hex');
let admin;
let database;

beforeAll(async () => {
  if (process.env.VERRA_TEST_DATABASE !== 'isolated' || !process.env.DATABASE_URL) {
    throw new Error('Run npm test to provision an isolated PostgreSQL database');
  }
  const config = { connectionString: process.env.DATABASE_URL };
  admin = new pg.Pool(config);
  await admin.query(`CREATE SCHEMA ${name}`);
  database = new pg.Pool({ ...config, options: '-c search_path=' + name });
});
afterAll(async () => {
  await database?.end();
  await admin?.query(`DROP SCHEMA IF EXISTS ${name} CASCADE`);
  await admin?.end();
});

test('DB-01/02/03 重跑迁移和正式目录导入保持 ID，坏批次原子回滚', async () => {
  const catalog = JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8'));
  await migrate(database);
  await migrate(database);
  await importCatalog(database, catalog);
  const revision = async () => BigInt((await database.query('SELECT revision FROM catalog_revision')).rows[0].revision);
  const before = await revision();
  const initial = await database.query('SELECT id, name FROM venues ORDER BY id');
  await importCatalog(database, catalog);
  expect((await database.query('SELECT id, name FROM venues ORDER BY id')).rows).toEqual(initial.rows);

  const committed = await revision();
  expect(committed).toBeGreaterThan(before);
  const invalid = structuredClone(catalog);
  invalid.styles[0].venues[0].name = '应回滚的名字';
  invalid.styles[0].venues[1].photos = ['file:///invalid'];
  await expect(importCatalog(database, invalid)).rejects.toThrow('Invalid catalog image');
  expect((await database.query('SELECT id, name FROM venues ORDER BY id')).rows).toEqual(initial.rows);
  expect(await revision()).toBe(committed);
  await expect(database.query('INSERT INTO venue_styles(slug,name,description,compact_description,summary,icon_key,hero_url,position,is_default) SELECT slug || \'-dup\',name,description,compact_description,summary,icon_key,hero_url,99,true FROM venue_styles WHERE is_default')).rejects.toMatchObject({ code: '23505' });
});

test('DB-04 灵感草稿兼容旧数据，请求去重、预算与审核冲突受约束', async () => {
  await migrate(database);
  const draftSql = `INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata)
    VALUES('flowers',$1,$2,$3,$4)
    ON CONFLICT(category,normalized_name) DO UPDATE SET mentions=inspiration_drafts.mentions+1,
      updated_at=now(),request_text=excluded.request_text,metadata=excluded.metadata
    WHERE inspiration_drafts.status='pending'
    RETURNING mentions,name,metadata,status`;
  const old = await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text)
    VALUES('flowers','旧草稿','旧草稿','旧请求') RETURNING metadata,status,mentions`);
  expect(old.rows[0]).toEqual({ metadata: null, status: 'pending', mentions: 1 });
  const merged = await database.query(draftSql, ['旧草稿', '旧草稿', '新请求', { kind: 'concept', keywords: ['铃兰'] }]);
  expect(merged.rows[0]).toMatchObject({ mentions: 2, name: '旧草稿', status: 'pending' });
  expect(merged.rows[0].metadata).toEqual({ kind: 'concept', keywords: ['铃兰'] });
  await database.query(draftSql, ['旧草稿', '旧草稿', '第三次请求', { kind: 'concept' }]);
  await database.query(`UPDATE inspiration_drafts SET status='approved', reviewed_at=now(), product_id='idea-test'
    WHERE category='flowers' AND normalized_name='旧草稿'`);
  const ignored = await database.query(draftSql, ['旧草稿', '不应覆盖', '不应覆盖', { kind: 'concept' }]);
  expect(ignored.rowCount).toBe(0);
  expect((await database.query(`SELECT name, mentions FROM inspiration_drafts
    WHERE category='flowers' AND normalized_name='旧草稿'`)).rows[0]).toEqual({ name: '旧草稿', mentions: 3 });

  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text)
    VALUES('flowers','待审','待审','请求')`);
  const conflict = await database.query(`UPDATE inspiration_drafts SET status='approved', reviewed_at=now(), product_id='idea-x'
    WHERE category='flowers' AND normalized_name='待审' AND mentions=99 AND status='pending'`);
  expect(conflict.rowCount).toBe(0);
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE inspiration_drafts SET status='approved', reviewed_at=now(), product_id='idea-x'
      WHERE category='flowers' AND normalized_name='待审' AND mentions=1 AND status='pending'`);
    await client.query('ROLLBACK');
  } finally { client.release(); }
  expect((await database.query(`SELECT status, product_id FROM inspiration_drafts
    WHERE category='flowers' AND normalized_name='待审'`)).rows[0]).toEqual({ status: 'pending', product_id: null });

  const session = '00000000-0000-4000-8000-000000000001';
  const request = '7be92ff1-a79b-4003-9675-b68840cf5782';
  const claimSql = `INSERT INTO inspiration_requests(session_id,request_id,fingerprint)
    VALUES($1,$2,'hash') ON CONFLICT DO NOTHING RETURNING 1`;
  expect((await database.query(claimSql, [session, request])).rowCount).toBe(1);
  expect((await database.query(claimSql, [session, request])).rowCount).toBe(0);
  expect((await database.query(claimSql, ['00000000-0000-4000-8000-000000000002', request])).rowCount).toBe(1);
  await database.query(`INSERT INTO inspiration_requests(session_id,request_id,fingerprint,created_at)
    VALUES($1,'00000000-0000-4000-8000-000000000003','old',now()-interval '31 minutes')`, [session]);
  await database.query("DELETE FROM inspiration_requests WHERE created_at<now()-interval '30 minutes'");
  expect((await database.query('SELECT count(*)::int AS count FROM inspiration_requests WHERE request_id=$1',
    ['00000000-0000-4000-8000-000000000003'])).rows[0].count).toBe(0);

  const spend = `INSERT INTO inspiration_budget(day,calls) VALUES(current_date,1)
    ON CONFLICT(day) DO UPDATE SET calls=inspiration_budget.calls+1
    WHERE inspiration_budget.calls<$1 RETURNING calls`;
  expect((await database.query(spend, [2])).rows[0].calls).toBe(1);
  expect((await database.query(spend, [2])).rows[0].calls).toBe(2);
  expect((await database.query(spend, [2])).rowCount).toBe(0);
});