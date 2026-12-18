import { Pool } from 'pg';
import { createCache } from './public-cache';

let pool: Pool | undefined;

export function database() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  return pool ??= new Pool({ connectionString, max: 8, connectionTimeoutMillis: 3000, statement_timeout: 5000 });
}

let retryRevisionAt = 0;
const read = createCache();
const stats = { reads: 0, misses: 0, revisionMs: 0, loadMs: 0, peakWaiting: 0 };

export async function cachedPublic<T>(key: string, minutes: number, load: () => Promise<T>): Promise<T> {
  if (process.env.PUBLIC_CACHE_DISABLED === '1' || Date.now() < retryRevisionAt) return load();
  const pool = database();
  const started = performance.now();
  const pending = pool.query('SELECT revision FROM catalog_revision');
  stats.peakWaiting = Math.max(stats.peakWaiting, pool.waitingCount);
  const result = await pending.catch((error: { code?: string }) => {
    if (error.code !== '42P01' && error.code !== '42501') throw error;
    retryRevisionAt = Date.now() + 60_000;
    console.warn('Public cache unavailable. Check migration 004 and SELECT permission.', error.code);
    return null;
  });
  const revision = result?.rows[0]?.revision;
  if (revision == null) return load();
  stats.revisionMs += performance.now() - started;
  stats.reads++;
  try {
    return await read(key, revision, minutes * 60_000, async () => {
      stats.misses++;
      const start = performance.now();
      try { return await load(); }
      finally { stats.loadMs += performance.now() - start; }
    });
  } finally {
    if (stats.reads >= 100) {
      console.info('public-cache', { ...stats, hitRate: 1 - stats.misses / stats.reads });
      stats.reads = stats.misses = stats.revisionMs = stats.loadMs = stats.peakWaiting = 0;
    }
  }
}
