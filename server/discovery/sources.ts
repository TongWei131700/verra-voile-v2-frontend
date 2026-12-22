import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import { parse } from 'node-html-parser';
import { z } from 'zod';
import { AdminDataError } from '../admin-db';
import { download, plainPage, validateURL } from '../card-agent/material';

export type Transport = typeof download;
const PURPOSES = ['baseline', 'list', 'change', 'heat', 'lead'] as const;
const CYCLES = ['daily', 'weekly', 'monthly'] as const;

const sourceSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/, '来源标识须为小写字母数字短横线'),
  title: z.string().trim().min(1).max(200),
  agency: z.string().trim().min(1).max(200),
  allow: z.array(z.object({
    origin: z.string().min(1),
    pathPrefix: z.string().regex(/^\//, '路径前缀须以 / 开头'),
  })).min(1, '至少登记一个来源允许范围'),
  region: z.string().regex(/^\d{2}$/).nullable().default(null),
  purpose: z.string().refine(value => (PURPOSES as readonly string[]).includes(value), '无效用途'),
  minInterval: z.number().int().min(5, '单域名间隔至少 5 秒').default(5),
  updateCycle: z.string().refine(value => (CYCLES as readonly string[]).includes(value), '无效更新周期').default('daily'),
  parser: z.string().trim().min(1).max(60),
  parserVersion: z.number().int().min(1).default(1),
});
export type SourceInput = z.input<typeof sourceSchema>;
export type Source = {
  id: string; title: string; agency: string; allow: { origin: string; pathPrefix: string }[];
  region: string | null; purpose: string; minInterval: number; updateCycle: string;
  parser: string; parserVersion: number; lastSuccess: string | null; lastError: string | null;
  failures: number; disabled: boolean; etag: string | null; lastModified: string | null; lastCount: number | null;
};
const mapSource = (row: Record<string, unknown>): Source => ({
  id: row.id as string, title: row.title as string, agency: row.agency as string,
  allow: row.allow as Source['allow'], region: row.region as string | null, purpose: row.purpose as string,
  minInterval: row.min_interval as number, updateCycle: row.update_cycle as string,
  parser: row.parser as string, parserVersion: row.parser_version as number,
  lastSuccess: row.last_success as string | null, lastError: row.last_error as string | null,
  failures: row.failures as number, disabled: row.disabled as boolean,
  etag: row.etag as string | null, lastModified: row.last_modified as string | null, lastCount: row.last_count as number | null,
});

export async function registerSource(pool: Pool, input: unknown): Promise<Source> {
  const parsed = sourceSchema.safeParse(input);
  if (!parsed.success) throw new AdminDataError(parsed.error.issues[0].message);
  const data = parsed.data;
  const allow = data.allow.map(entry => {
    const url = validateURL(new URL(entry.pathPrefix, entry.origin).href);
    return { origin: url.origin, pathPrefix: entry.pathPrefix };
  });
  const { rows } = await pool.query(`INSERT INTO discovery_sources(id,title,agency,allow,region,purpose,min_interval,update_cycle,parser,parser_version)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title, agency=excluded.agency, allow=excluded.allow, region=excluded.region,
      purpose=excluded.purpose, min_interval=excluded.min_interval, update_cycle=excluded.update_cycle,
      parser=excluded.parser, parser_version=excluded.parser_version
    RETURNING *`,
    [data.id, data.title, data.agency, JSON.stringify(allow), data.region, data.purpose, data.minInterval, data.updateCycle, data.parser, data.parserVersion]);
  return mapSource(rows[0]);
}

export async function getSource(pool: Pool, id: string): Promise<Source> {
  const { rows } = await pool.query('SELECT * FROM discovery_sources WHERE id=$1', [id]);
  if (!rows.length) throw new AdminDataError('来源未登记：' + id, 404);
  return mapSource(rows[0]);
}

export async function listSources(pool: Pool, filter: { region?: string; purpose?: string } = {}) {
  const { rows } = await pool.query(`SELECT * FROM discovery_sources
    WHERE ($1::text IS NULL OR region=$1 OR region IS NULL) AND ($2::text IS NULL OR purpose=$2) ORDER BY id`,
    [filter.region ?? null, filter.purpose ?? null]);
  return rows.map(mapSource);
}

export async function setDisabled(pool: Pool, id: string, disabled: boolean, reason?: string) {
  await pool.query('UPDATE discovery_sources SET disabled=$2, last_error=CASE WHEN $2 THEN coalesce($3,last_error) ELSE NULL END WHERE id=$1',
    [id, disabled, reason ?? null]);
}

export function allowedUrl(source: Pick<Source, 'allow'>, raw: string) {
  const url = validateURL(raw);
  const ok = source.allow.some(entry => url.origin === new URL(entry.origin).origin && url.pathname.startsWith(entry.pathPrefix));
  if (!ok) throw new AdminDataError('链接超出来源允许范围');
  return url;
}

export function pageLinks(source: Pick<Source, 'allow'>, html: string, base: string) {
  const root = parse(html);
  const links: string[] = [];
  let next: string | undefined;
  for (const a of root.querySelectorAll('a[href]')) {
    let url: URL;
    try { url = allowedUrl(source, new URL(a.getAttribute('href')!, base).href); } catch { continue; }
    if (links.includes(url.href)) continue;
    if (links.length >= 50) break;
    links.push(url.href);
    const label = a.text.trim();
    if (!next && (/下一页|下页|next|›|»/i.test(label) || /[?&](page|p)=\d+|index_\d+/i.test(url.href))) next = url.href;
  }
  return { links, next };
}

export function contentFingerprint(html: string, url: string) {
  const { content } = plainPage(html, url);
  if (!content || /^(登录|请登录|sign in|login|enable javascript)/i.test(content)) throw Error('website');
  return createHash('sha256').update(content).digest('hex');
}

export async function recordSuccess(pool: Pool, id: string, patch: { etag?: string | null; lastModified?: string | null }) {
  await pool.query(`UPDATE discovery_sources SET failures=0, last_error=NULL, last_success=now(),
    etag=coalesce($2,etag), last_modified=coalesce($3,last_modified) WHERE id=$1`,
    [id, patch.etag ?? null, patch.lastModified ?? null]);
}

export async function recordFailure(pool: Pool, id: string, reason: string) {
  const isolate = reason === 'forbidden' || reason === 'blocked';
  const { rows } = await pool.query(`UPDATE discovery_sources SET failures=failures+1, last_error=$2,
    disabled = disabled OR $3 OR failures+1>=3 WHERE id=$1 RETURNING failures, disabled`, [id, reason, isolate]);
  return rows[0] as { failures: number; disabled: boolean };
}

// 解析数量骤降或结构失配时暂停该来源写入，禁止因抓取失败批量下架。
// 传 url 时按页比较（不同页面条目数天然不同）；不传 url 时按来源上次计数。
export async function noteParseCount(pool: Pool, id: string, count: number, url?: string) {
  if (url) {
    const row = (await pool.query('SELECT parse_count FROM discovery_pages WHERE source=$1 AND url=$2', [id, url])).rows[0];
    const last = row?.parse_count as number | null;
    if (last != null && last > 0 && count < last * 0.5) {
      await pool.query(`UPDATE discovery_sources SET disabled=true, last_error='解析数量骤降（'||$2||'→'||$3||'），已暂停写入待复核' WHERE id=$1`, [id, last, count]);
      return { paused: true };
    }
    await pool.query('UPDATE discovery_pages SET parse_count=$3 WHERE source=$1 AND url=$2', [id, url, count]);
    return { paused: false };
  }
  const row = (await pool.query('SELECT last_count FROM discovery_sources WHERE id=$1', [id])).rows[0];
  const last = row?.last_count as number | null;
  if (last != null && last > 0 && count < last * 0.5) {
    await pool.query(`UPDATE discovery_sources SET disabled=true, last_error='解析数量骤降（'||$2||'→'||$3||'），已暂停写入待复核' WHERE id=$1`, [id, last, count]);
    return { paused: true };
  }
  await pool.query('UPDATE discovery_sources SET last_count=$2 WHERE id=$1', [id, count]);
  return { paused: false };
}

export async function pauseSource(pool: Pool, id: string, reason: string) {
  await pool.query('UPDATE discovery_sources SET disabled=true, last_error=$2 WHERE id=$1', [id, reason]);
}

// 单域名串行、间隔达标、全局并发受限。defaultInterval 单位毫秒，测试可注入小值。
export class RateLimiter {
  private domains = new Map<string, { last: number; queue: Promise<unknown> }>();
  private active = 0;
  private waiters: (() => void)[] = [];
  constructor(private defaultInterval = 5000, private concurrency = 3,
    private sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
    private now: () => number = () => Date.now()) {}
  async run<T>(domain: string, minInterval: number, fn: () => Promise<T>): Promise<T> {
    const interval = Math.max(minInterval, this.defaultInterval);
    while (this.active >= this.concurrency) await new Promise<void>(resolve => this.waiters.push(resolve));
    this.active++;
    try {
      const entry = this.domains.get(domain) ?? { last: 0, queue: Promise.resolve() };
      const task = entry.queue.then(async () => {
        const wait = entry.last + interval - this.now();
        if (wait > 0) await this.sleep(wait);
        entry.last = this.now();
        return fn();
      });
      entry.queue = task.catch(() => {});
      this.domains.set(domain, entry);
      return await task;
    } finally {
      this.active--;
      this.waiters.shift()?.();
    }
  }
}
export const limiter = new RateLimiter();

type RobotsCache = Map<string, { rules: { allow: boolean; path: string }[]; crawlDelay: number | null; at: number }>;
const robotsCache: RobotsCache = new Map();

function parseRobots(text: string) {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[]; crawlDelay?: number }[] = [];
  let group: (typeof groups)[number] | undefined;
  let sawRule = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === 'user-agent') {
      if (!group || sawRule) { group = { agents: [], rules: [] }; groups.push(group); sawRule = false; }
      group.agents.push(value.toLowerCase());
    } else if (group && (field === 'disallow' || field === 'allow')) {
      group.rules.push({ allow: field === 'allow' || value === '', path: value });
      sawRule = true;
    } else if (group && field === 'crawl-delay') {
      group.crawlDelay = Number(value) || 0;
      sawRule = true;
    }
  }
  const specific = groups.filter(g => g.agents.some(a => a.includes('verravoile')));
  const chosen = specific.length ? specific : groups.filter(g => g.agents.includes('*'));
  const crawlDelay = Math.max(0, ...chosen.map(g => g.crawlDelay ?? 0));
  return { rules: chosen.flatMap(g => g.rules), crawlDelay: crawlDelay || null };
}

function robotsMatch(rules: { allow: boolean; path: string }[], path: string) {
  let best: { len: number; allow: boolean } | null = null;
  for (const rule of rules) {
    if (!path.startsWith(rule.path)) continue;
    if (!best || rule.path.length > best.len || (rule.path.length === best.len && rule.allow))
      best = { len: rule.path.length, allow: rule.allow };
  }
  return best ? best.allow : true;
}

export async function robotsRules(source: Pick<Source, 'id'>, url: string, signal: AbortSignal,
  transport: Transport = download, cache: RobotsCache = robotsCache) {
  const target = new URL(url);
  const cached = cache.get(target.origin);
  const evaluate = (rules: { allow: boolean; path: string }[], crawlDelay: number | null) => {
    const allowed = robotsMatch(rules, target.pathname);
    return { allowed, crawlDelay, reason: allowed ? undefined : 'robots' };
  };
  if (cached && Date.now() - cached.at < 3600000) return evaluate(cached.rules, cached.crawlDelay);
  try {
    const res = await transport(target.origin + '/robots.txt', false, signal, { text: true });
    const parsed = parseRobots(res.data.toString('utf8'));
    cache.set(target.origin, { ...parsed, at: Date.now() });
    return evaluate(parsed.rules, parsed.crawlDelay);
  } catch (error) {
    const code = error instanceof Error ? error.message : 'website';
    if (['forbidden', 'blocked', 'rate-limited'].includes(code)) return { allowed: false, crawlDelay: null, reason: code };
    return { allowed: true, crawlDelay: null, reason: undefined }; // 无可用 robots 视为无额外限制
  }
}

export type CollectResult = {
  unchanged?: 'etag' | 'fingerprint'; url: string; text?: string; html?: string;
  fingerprint?: string; etag?: string | null; lastModified?: string | null;
};

export async function collectPage(pool: Pool, source: Source, url: string, opts: {
  signal?: AbortSignal; transport?: Transport; limiter?: RateLimiter;
  spend?: () => void; robotsCache?: RobotsCache;
} = {}): Promise<CollectResult> {
  const transport = opts.transport ?? download;
  const gate = opts.limiter ?? limiter;
  const signal = opts.signal ?? AbortSignal.timeout(30000);
  const target = allowedUrl(source, url);
  if (source.disabled) throw new AdminDataError('来源已停用：' + (source.lastError ?? '人工关闭'));
  const robots = await robotsRules(source, target.href, signal, transport, opts.robotsCache);
  if (!robots.allowed) {
    const reason = robots.reason ?? 'robots';
    if (reason === 'forbidden' || reason === 'blocked') await recordFailure(pool, source.id, reason);
    throw Error(reason);
  }
  const interval = Math.max(source.minInterval * 1000, (robots.crawlDelay ?? 0) * 1000);
  return gate.run(target.hostname, interval, async () => {
    opts.spend?.();
    const headers: Record<string, string> = {};
    if (source.etag) headers['If-None-Match'] = source.etag;
    if (source.lastModified) headers['If-Modified-Since'] = source.lastModified;
    let page: Awaited<ReturnType<Transport>>;
    try {
      page = await transport(target.href, false, signal, { conditional: true, headers });
    } catch (error) {
      const code = error instanceof Error ? error.message : 'website';
      if (code !== 'rate-limited') await recordFailure(pool, source.id, code);
      throw error;
    }
    if (page.status === 304) {
      await pool.query('UPDATE discovery_pages SET fetched_at=now() WHERE source=$1 AND url=$2', [source.id, target.href]);
      await recordSuccess(pool, source.id, {});
      return { unchanged: 'etag', url: target.href };
    }
    let text: string;
    try {
      const parsed = plainPage(page.data.toString('utf8'), page.url);
      if (/^(登录|请登录|sign in|login|enable javascript)/i.test(parsed.content)) throw Error('website');
      text = parsed.content;
    }
    catch (error) {
      await recordFailure(pool, source.id, error instanceof Error ? error.message : 'website');
      throw error;
    }
    const fingerprint = createHash('sha256').update(text).digest('hex');
    const etag = (page.headers?.etag as string | undefined) ?? null;
    const lastModified = (page.headers?.['last-modified'] as string | undefined) ?? null;
    const prev = (await pool.query('SELECT fingerprint FROM discovery_pages WHERE source=$1 AND url=$2', [source.id, target.href])).rows[0];
    await pool.query(`INSERT INTO discovery_pages(source,url,fingerprint,etag,last_modified,status) VALUES($1,$2,$3,$4,$5,200)
      ON CONFLICT(source,url) DO UPDATE SET fingerprint=excluded.fingerprint, etag=excluded.etag,
        last_modified=excluded.last_modified, status=200, fetched_at=now()`,
      [source.id, target.href, fingerprint, etag, lastModified]);
    await recordSuccess(pool, source.id, { etag, lastModified });
    if (prev?.fingerprint === fingerprint) return { unchanged: 'fingerprint', url: target.href, text, fingerprint };
    return { url: page.url, text, html: page.data.toString('utf8'), fingerprint, etag, lastModified };
  });
}