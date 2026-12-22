import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { AdminDataError } from '../admin-db';
import { coverage, resolveRegion } from './regions';
import { listSources, registerSource, setDisabled, type SourceInput } from './sources';
import { budgetState, cancelTask, defaultConfig, dueSchedules, getPlan, lastRunDates, pauseTask, pickRegions, resumeTask, retryTask, savePlan, type Config } from './scheduler';
import { classifyHeat, computeHotRanking, sortHot, type EvidenceRow, type WindowDays } from './heat';
import { syncApprovedPlaces } from './cards';

// 功能开关默认关闭，正式环境保持关闭。
export function featureEnabled() {
  return process.env.NODE_ENV === 'development' && process.env.VENUE_DISCOVERY_ENABLED !== 'false';
}

export async function recentRuns(pool: Pool, limit = 40) {
  const { rows } = await pool.query(`SELECT r.id, r.region, r.summary, r.started_at, r.finished_at,
      t.kind, t.state, t.error, t.attempts, t.scheduled_for
    FROM discovery_runs r JOIN discovery_tasks t ON t.id=r.task
    ORDER BY r.started_at DESC LIMIT $1`, [limit]);
  return rows;
}

export async function planPreview(pool: Pool, config: Config, now: Date) {
  const due = dueSchedules(config, now, await lastRunDates(pool));
  const regions = await pickRegions(pool, config, config.rotationCursor ?? 0);
  const sources = await listSources(pool);
  const active = sources.filter(s => !s.disabled);
  return {
    due, regions,
    estimatedPages: active.length * Math.max(1, config.rotateBatch),
    pageLimit: config.pageLimit, modelLimit: config.modelLimit, cardLimit: config.cardLimit,
    activeSources: active.length, totalSources: sources.length,
    note: '预览仅展示范围与配额，不采集、不调用模型。',
  };
}

export type HotCard = {
  placeId: string; name: string; kind: string; city: string | null; status: string;
  regions: string[]; province: string | null; tags: ReturnType<typeof classifyHeat>;
  evidence: EvidenceRow[]; evidenceCount: number; periodEnd: string | null; rank: number | null;
};

export async function hotView(pool: Pool, opts: { window?: WindowDays; province?: string; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const windowDays = opts.window ?? 30;
  const { rows } = await pool.query(`SELECT p.id AS place_id, p.name, p.kind, p.city, p.status,
      pr.region, e.kind, e.stage, e.period_start, e.period_end, e.published_on, e.fetched_at,
      e.value, e.unit, e.rank, e.list_size, e.agency, e.scope, e.list_id, e.url, e.source, e.excerpt
    FROM discovery_places p
    JOIN discovery_place_regions pr ON pr.place=p.id
    JOIN discovery_evidence e ON e.place=p.id
    WHERE e.kind IN ('heat','listing','rating','announcement','observation')`);
  const byPlace = new Map<string, { name: string; kind: string; city: string | null; status: string; regions: Set<string>; evidence: EvidenceRow[] }>();
  const allHeat: EvidenceRow[] = [];
  for (const row of rows) {
    const entry = byPlace.get(row.place_id) ?? { name: row.name, kind: row.kind, city: row.city, status: row.status, regions: new Set<string>(), evidence: [] as EvidenceRow[] };
    entry.regions.add(row.region);
    const e: EvidenceRow = {
      place: row.place_id, kind: row.kind, stage: row.stage, period_start: row.period_start, period_end: row.period_end,
      published_on: row.published_on, fetched_at: row.fetched_at, value: row.value == null ? null : Number(row.value),
      unit: row.unit, rank: row.rank, list_size: row.list_size, agency: row.agency, scope: row.scope,
      list_id: row.list_id, url: row.url, source: row.source,
    };
    entry.evidence.push(e);
    if (e.kind === 'heat') allHeat.push(e);
    byPlace.set(row.place_id, entry);
  }
  const computed = computeHotRanking(allHeat, now, windowDays);
  const cards: HotCard[] = [];
  for (const [placeId, entry] of byPlace) {
    const regions = [...entry.regions].sort();
    if (opts.province && !regions.some(r => r.startsWith(opts.province!))) continue;
    const provinceCode = regions.find(r => /^\d{2}$/.test(r)) ?? regions[0]?.slice(0, 2) ?? null;
    const province = provinceCode ? (await resolveRegion(pool, provinceCode))?.name ?? null : null;
    const tags = classifyHeat({ evidence: entry.evidence, now, windowDays, placeStatus: entry.status as any, computedHot: computed.get(placeId) });
    const heatRows = entry.evidence.filter(e => e.kind === 'heat' && e.period_end).sort((a, b) => (b.period_end ?? '').localeCompare(a.period_end ?? ''));
    cards.push({
      placeId, name: entry.name, kind: entry.kind, city: entry.city, status: entry.status, regions, province, tags,
      evidence: entry.evidence, evidenceCount: new Set(entry.evidence.map(e => e.list_id ?? e.url)).size,
      periodEnd: heatRows[0]?.period_end ?? null, rank: tags.rank,
    });
  }
  const sorted = sortHot(cards.map(c => ({ ...c, period_end: c.periodEnd, evidenceCount: c.evidenceCount })));
  return { window: windowDays, generatedAt: now.toISOString(), places: sorted };
}

export async function placeDetail(pool: Pool, id: string) {
  const place = (await pool.query('SELECT * FROM discovery_places WHERE id=$1', [id])).rows[0];
  if (!place) throw new AdminDataError('地点不存在', 404);
  const regions = (await pool.query(`SELECT r.region, c.name, c.level FROM discovery_place_regions r
    LEFT JOIN discovery_regions c ON c.code=r.region AND c.version=(SELECT version FROM discovery_versions ORDER BY imported_at DESC LIMIT 1)
    WHERE r.place=$1 ORDER BY r.region`, [id])).rows;
  const evidence = (await pool.query('SELECT * FROM discovery_evidence WHERE place=$1 ORDER BY fetched_at DESC LIMIT 100', [id])).rows;
  const drafts = (await pool.query('SELECT category,normalized_name AS key,name,status,mentions,product_id,metadata,discovery_run,updated_at,reviewed_at FROM inspiration_drafts WHERE discovery_place=$1 ORDER BY updated_at DESC', [id])).rows;
  const children = (await pool.query('SELECT id,name,kind,status FROM discovery_places WHERE parent=$1', [id])).rows;
  const external = (await pool.query('SELECT source,external_id FROM discovery_external_ids WHERE place=$1', [id])).rows;
  return { place, regions, evidence, drafts, children, external };
}

export async function overview(pool: Pool, opts: { window?: WindowDays; province?: string; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const plan = await getPlan(pool);
  return {
    feature: featureEnabled(),
    plan: { enabled: plan.enabled, config: plan.config },
    budget: await budgetState(pool, now, plan.config),
    coverage: await coverage(pool),
    sources: await listSources(pool),
    runs: await recentRuns(pool),
    hot: await hotView(pool, { window: opts.window, province: opts.province, now }),
    preview: await planPreview(pool, plan.config, now),
  };
}

// 管理动作：计划启停、立即运行/试跑、暂停/恢复/取消/重跑、来源登记/停用、审核同步。
export async function action(pool: Pool, body: Record<string, unknown>) {
  const kind = body.action;
  if (kind === 'plan') {
    if (typeof body.enabled !== 'boolean') throw new AdminDataError('启用参数无效');
    const config = { ...defaultConfig, ...(body.config as Partial<Config> ?? {}) };
    return savePlan(pool, { enabled: body.enabled, config });
  }
  if (kind === 'run') {
    const region = typeof body.region === 'string' ? body.region : null;
    if (!region || !/^\d{2}$/.test(region)) throw new AdminDataError('请选择省级地区');
    const taskKind = ['baseline', 'heat', 'catalog', 'audit'].includes(body.kind as string) ? body.kind as string : 'baseline';
    const id = randomUUID();
    const scope = { trial: true, sourceIds: body.sourceIds, urls: body.urls };
    await pool.query('INSERT INTO discovery_tasks(id,region,kind,scope,scheduled_for) VALUES($1,$2,$3,$4,now())',
      [id, region, taskKind, JSON.stringify(scope)]);
    return { id };
  }
  if (kind === 'pause' || kind === 'resume' || kind === 'cancel') {
    const id = typeof body.id === 'string' ? body.id : '';
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new AdminDataError('任务编号无效');
    if (kind === 'pause') await pauseTask(pool, id);
    else if (kind === 'resume') await resumeTask(pool, id);
    else await cancelTask(pool, id);
    return { id };
  }
  if (kind === 'retry') {
    const id = typeof body.id === 'string' ? body.id : '';
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new AdminDataError('任务编号无效');
    const ok = await retryTask(pool, id, { now: new Date() });
    if (!ok) throw new AdminDataError('任务不可重跑（已达重试上限或状态已变化）', 409);
    return { id };
  }
  if (kind === 'source') {
    if (body.disable !== undefined) {
      if (typeof body.id !== 'string') throw new AdminDataError('来源编号无效');
      await setDisabled(pool, body.id, !!body.disable, typeof body.reason === 'string' ? body.reason : undefined);
      return { id: body.id };
    }
    return registerSource(pool, body.source as SourceInput);
  }
  if (kind === 'sync') {
    await syncApprovedPlaces(pool);
    return { ok: true };
  }
  throw new AdminDataError('未知操作');
}