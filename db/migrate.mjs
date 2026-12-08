import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

export async function migrate(pool) {
  const files = (await readdir(new URL('./migrations/', import.meta.url))).filter(name => /^\d+_.+\.sql$/.test(name)).sort();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(570204)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const name of files) {
      const previous = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (previous.rowCount) continue;
      await client.query(await readFile(new URL('./migrations/' + name, import.meta.url), 'utf8'));
      await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function run(operation) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try { await operation(pool); }
  finally { await pool.end(); }
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) await run(migrate);
