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
