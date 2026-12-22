import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

export const defaultConfig = {
  pageLimit: 500, modelLimit: 30, cardLimit: 12, concurrency: 3,
  heatHour: 3, catalogHour: 4, catalogDow: 1, auditDay: 1,
  retryMax: 2, backoffBase: 60, leaseTimeout: 120, tickMs: 5000, rotateBatch: 3,
  rotationCursor: 0,
};
export type Config = typeof defaultConfig;

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short',
});
const dowMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };
export function beijing(now: Date) {
  const parts = Object.fromEntries(fmt.formatToParts(now).map(p => [p.type, p.value]));
  return {
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
    year: Number(parts.year), month: Number(parts.month), day: Number(parts.day),
    hour: Number(parts.hour) % 24, minute: Number(parts.minute), dow: dowMap[parts.weekday] ?? 0,
  };
}

export type Due = { kind: 'heat' | 'catalog' | 'audit'; scheduledFor: string };
// 重启只补最近一次错过的计划：仅当日槽位，不回填历史积压。
export function dueSchedules(config: Config, now: Date, last: Record<string, string | undefined>): Due[] {
  const b = beijing(now);
  const due: Due[] = [];
  const slot = (hour: number) => `${b.dateStr}T${String(hour).padStart(2, '0')}:00:00+08:00`;
  if (b.hour >= config.heatHour && last.heat !== b.dateStr) due.push({ kind: 'heat', scheduledFor: slot(config.heatHour) });
  if (b.dow === config.catalogDow && b.hour >= config.catalogHour && last.catalog !== b.dateStr)
    due.push({ kind: 'catalog', scheduledFor: slot(config.catalogHour) });
  if (b.day === config.auditDay && b.hour >= config.heatHour && last.audit !== b.dateStr)
    due.push({ kind: 'audit', scheduledFor: slot(config.heatHour) });
  return due;
}

export async function lastRunDates(pool: Pool) {
  const { rows } = await pool.query(`SELECT kind, max(finished_at) AS last FROM discovery_tasks
    WHERE state='done' AND finished_at IS NOT NULL GROUP BY kind`);
  const last: Record<string, string> = {};
  for (const row of rows) last[row.kind] = beijing(new Date(row.last)).dateStr;
  return last;
}

export async function getPlan(pool: Pool) {
  const { rows } = await pool.query(`SELECT enabled, config FROM discovery_plans WHERE id='default'`);
  if (!rows.length) return { enabled: false, config: { ...defaultConfig } };
  return { enabled: rows[0].enabled as boolean, config: { ...defaultConfig, ...rows[0].config } as Config };
}

export async function savePlan(pool: Pool, plan: { enabled: boolean; config: Partial<Config> }) {
  const config = { ...defaultConfig, ...plan.config };
  await pool.query(`INSERT INTO discovery_plans(id,enabled,config,updated_at) VALUES('default',$1,$2,now())
    ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled, config=excluded.config, updated_at=now()`,
    [plan.enabled, JSON.stringify(config)]);
  return { enabled: plan.enabled, config };
}

// 轮转省份：无候选优先、久未更新优先，游标推进；全部 34 省级地区第一版即可执行。
export async function pickRegions(pool: Pool, config: Config, cursor: number) {
  const { rows } = await pool.query(`WITH prov AS (
      SELECT code FROM discovery_regions
      WHERE version=(SELECT version FROM discovery_versions ORDER BY imported_at DESC LIMIT 1) AND level='province'),
    stats AS (
      SELECT p.code,
        (SELECT count(*) FROM discovery_places pl
          JOIN discovery_place_regions r ON r.place=pl.id
          JOIN discovery_regions c ON c.code=r.region AND c.parent=p.code) AS places,
        coalesce((SELECT max(finished_at) FROM discovery_tasks WHERE region=p.code AND state='done'), 'epoch'::timestamptz) AS last_done
      FROM prov p)
    SELECT code FROM stats ORDER BY (places=0) DESC, last_done ASC, code LIMIT $1 OFFSET $2`,
    [config.rotateBatch, cursor]);
  return rows as { code: string }[];
}

export async function enqueueDue(pool: Pool, config: Config, now: Date) {
  const due = dueSchedules(config, now, await lastRunDates(pool));
  if (!due.length) return 0;
  let cursor = config.rotationCursor ?? 0;
  let created = 0;
  for (const slot of due) {
    const regions = await pickRegions(pool, config, cursor);
    for (const region of regions) {
      const exists = await pool.query(`SELECT 1 FROM discovery_tasks WHERE region=$1 AND kind=$2
        AND state IN ('queued','running','paused') AND created_at>now()-interval '1 day'`, [region.code, slot.kind]);
      if (exists.rowCount) continue;
      await pool.query('INSERT INTO discovery_tasks(id,region,kind,scheduled_for) VALUES($1,$2,$3,$4)',
        [randomUUID(), region.code, slot.kind, slot.scheduledFor]);
      created++;
    }
    cursor = (cursor + config.rotateBatch) % 34;
  }
  await pool.query(`UPDATE discovery_plans SET config=jsonb_set(config,'{rotationCursor}',$2::jsonb) WHERE id='default'`,
    [String(cursor)]);
  return created;
}

export type Claimed = { task: Record<string, any>; runId: string };
export async function claimTask(pool: Pool, lease: string, now: Date): Promise<Claimed | null> {
  // 库内 now() 带微秒、JS Date 仅毫秒；同毫秒内创建的任务截断后比较，避免被误判为未来排期。
  const { rows } = await pool.query(`UPDATE discovery_tasks SET state='running', lease=$1, heartbeat=$2, started_at=$2, attempts=attempts+1
    WHERE id=(SELECT id FROM discovery_tasks WHERE state='queued'
      AND date_trunc('milliseconds', scheduled_for) <= date_trunc('milliseconds', $2::timestamptz)
      ORDER BY scheduled_for, created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING *`, [lease, now]);
  if (!rows.length) return null;
  const task = rows[0];
  const runId = randomUUID();
  await pool.query('INSERT INTO discovery_runs(id,task,region,started_at) VALUES($1,$2,$3,$4)', [runId, task.id, task.region, now]);
  return { task, runId };
}

export async function heartbeat(pool: Pool, id: string, lease: string, now: Date) {
  const { rows } = await pool.query(`UPDATE discovery_tasks SET heartbeat=$3
    WHERE id=$1 AND lease=$2 AND state='running' RETURNING id, state, checkpoint`, [id, lease, now]);
  return rows[0] ?? null;
}

export async function checkpoint(pool: Pool, id: string, lease: string, patch: Record<string, unknown>) {
  const { rows } = await pool.query(`UPDATE discovery_tasks SET checkpoint=checkpoint||$3::jsonb
    WHERE id=$1 AND lease=$2 AND state='running' RETURNING checkpoint`, [id, lease, JSON.stringify(patch)]);
  return rows[0]?.checkpoint ?? null;
}

export async function finishTask(pool: Pool, id: string, lease: string,
  outcome: { state: 'done' | 'failed'; error?: string; summary?: Record<string, unknown>; now: Date }) {
  const { rowCount } = await pool.query(`UPDATE discovery_tasks SET state=$3, error=$4, finished_at=$5, lease=NULL
    WHERE id=$1 AND lease=$2 AND state='running'`, [id, lease, outcome.state, outcome.error ?? null, outcome.now]);
  if (!rowCount) return false;
  await pool.query('UPDATE discovery_runs SET summary=$2, finished_at=$3 WHERE task=$1 AND finished_at IS NULL',
    [id, JSON.stringify(outcome.summary ?? {}), outcome.now]);
  return true;
}

export async function pauseTask(pool: Pool, id: string) {
  await pool.query(`UPDATE discovery_tasks SET state='paused' WHERE id=$1 AND state IN ('queued','running')`, [id]);
}
export async function resumeTask(pool: Pool, id: string) {
  await pool.query(`UPDATE discovery_tasks SET state='queued', lease=NULL, scheduled_for=now() WHERE id=$1 AND state='paused'`, [id]);
}
export async function cancelTask(pool: Pool, id: string) {
  await pool.query(`UPDATE discovery_tasks SET state='cancelled', lease=NULL WHERE id=$1 AND state IN ('queued','running','paused')`, [id]);
}

export async function reclaimExpired(pool: Pool, now: Date, timeoutSec: number) {
  const { rows } = await pool.query(`UPDATE discovery_tasks SET state='queued', lease=NULL
    WHERE state='running' AND heartbeat < $1::timestamptz - make_interval(secs=>$2) RETURNING id`, [now, timeoutSec]);
  return rows.map(r => r.id as string);
}

function nextCycleDelay(now: Date, config: Config) {
  const b = beijing(now);
  const addDays = b.hour >= config.heatHour ? 1 : 0;
  const target = Date.UTC(b.year, b.month - 1, b.day + addDays, config.heatHour - 8, 0, 0);
  return Math.max(60, Math.ceil((target - now.getTime()) / 1000));
}

// 临时故障指数退避最多两次；429 遵守 Retry-After；预算不足排队至下一周期。
export async function retryTask(pool: Pool, id: string, opts: { now: Date; retryAfter?: number; budgetExhausted?: boolean }) {
  const row = (await pool.query(`SELECT attempts FROM discovery_tasks WHERE id=$1 AND state='failed'`, [id])).rows[0];
  if (!row || row.attempts > defaultConfig.retryMax) return false;
  const delay = opts.budgetExhausted ? nextCycleDelay(opts.now, defaultConfig)
    : opts.retryAfter ?? defaultConfig.backoffBase * 2 ** (row.attempts - 1);
  const scheduledFor = new Date(opts.now.getTime() + delay * 1000);
  const { rowCount } = await pool.query(`UPDATE discovery_tasks SET state='queued', error=NULL, lease=NULL, scheduled_for=$2
    WHERE id=$1 AND state='failed' AND attempts<=$3`, [id, scheduledFor, defaultConfig.retryMax]);
  return (rowCount ?? 0) > 0;
}

export async function spendPage(pool: Pool, now: Date, limit: number) {
  const day = beijing(now).dateStr;
  const { rowCount } = await pool.query(`INSERT INTO discovery_budget(day,pages) VALUES($1,1)
    ON CONFLICT(day) DO UPDATE SET pages=discovery_budget.pages+1 WHERE discovery_budget.pages<$2 RETURNING pages`, [day, limit]);
  return (rowCount ?? 0) > 0;
}
export async function spendModel(pool: Pool, now: Date, limit: number) {
  const day = beijing(now).dateStr;
  const { rowCount } = await pool.query(`INSERT INTO discovery_budget(day,model_calls) VALUES($1,1)
    ON CONFLICT(day) DO UPDATE SET model_calls=discovery_budget.model_calls+1 WHERE discovery_budget.model_calls<$2 RETURNING model_calls`, [day, limit]);
  return (rowCount ?? 0) > 0;
}
export async function budgetState(pool: Pool, now: Date, config: Config) {
  const day = beijing(now).dateStr;
  const row = (await pool.query('SELECT pages, model_calls FROM discovery_budget WHERE day=$1', [day])).rows[0];
  const pages = row?.pages ?? 0, modelCalls = row?.model_calls ?? 0;
  return { day, pages, modelCalls, pageLimit: config.pageLimit, modelLimit: config.modelLimit,
    remainingPages: Math.max(0, config.pageLimit - pages), remainingModel: Math.max(0, config.modelLimit - modelCalls) };
}