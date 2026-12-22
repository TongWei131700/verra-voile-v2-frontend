import { beijing } from './scheduler';

// 热度判定为纯函数：相同输入重放结果一致；now 显式注入，不读取系统时钟。
export type EvidenceRow = {
  place: string | null; kind: string; stage?: string | null;
  period_start: string | null; period_end: string | null; published_on?: string | null; fetched_at?: string | null;
  value?: number | null; unit?: string | null; rank?: number | null; list_size?: number | null;
  agency?: string | null; scope?: string | null; list_id?: string | null; url: string; source: string;
};
export type HeatConfig = { growthPct: number; growthNet: number; minSamples: number; topFraction: number };
export const defaultHeatConfig: HeatConfig = { growthPct: 20, growthNet: 1000, minSamples: 10, topFraction: 0.1 };
export type WindowDays = 7 | 30 | 90;

const day = (value: string | Date | null | undefined) => value ? String(value).slice(0, 10) : null;
const unitFactor = (unit?: string | null) => unit === '万人次' || unit === '万人' ? 10000 : 1;
const dayCount = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
const holidays: [string, string, string][] = [['05-01', '05-05', '五一'], ['10-01', '10-07', '国庆'], ['01-01', '01-01', '元旦']];
const periodKind = (start: string | null, end: string | null) => {
  if (!start || !end) return 'unknown';
  const md = (d: string) => d.slice(5);
  for (const [s, e, name] of holidays) if (md(start) === s && md(end) === e) return name;
  return 'regular';
};
const byPeriodDesc = (a: EvidenceRow, b: EvidenceRow) =>
  (day(b.period_end) ?? '').localeCompare(day(a.period_end) ?? '') || a.url.localeCompare(b.url);

export type Growth = { comparable: boolean; pct?: number; net?: number; reason?: string };
// 同机构、同指标、同对象范围、可比日期类型和相同天数的两期正数客流才计算涨幅。
export function growthOf(cur: EvidenceRow, prev: EvidenceRow, config: HeatConfig = defaultHeatConfig): Growth {
  if (cur.value == null || prev.value == null || prev.value <= 0 || cur.value <= 0) return { comparable: false, reason: '前期为零或缺值' };
  if (cur.agency !== prev.agency) return { comparable: false, reason: '机构不同' };
  if (cur.scope !== prev.scope) return { comparable: false, reason: '样本范围改变' };
  if ((cur.unit ?? '') !== (prev.unit ?? '')) return { comparable: false, reason: '指标不同' };
  if (!cur.period_start || !cur.period_end || !prev.period_start || !prev.period_end) return { comparable: false, reason: '缺统计期' };
  if (dayCount(cur.period_start, cur.period_end) !== dayCount(prev.period_start, prev.period_end)) return { comparable: false, reason: '天数不同' };
  if (periodKind(cur.period_start, cur.period_end) !== periodKind(prev.period_start, prev.period_end)) return { comparable: false, reason: '日期类型不可比' };
  const pct = Math.round((cur.value - prev.value) / prev.value * 100);
  const net = Math.round((cur.value - prev.value) * unitFactor(cur.unit));
  return { comparable: true, pct, net };
}

export type HeatTags = {
  listing: boolean; hot: boolean; rising: boolean; fresh: boolean; closed: boolean;
  lastValid: string | null; growth: Growth | null; rank: number | null; samples: number | null; method: string | null;
};
export function classifyHeat(input: {
  evidence: EvidenceRow[]; now: Date; windowDays?: WindowDays;
  placeStatus?: 'active' | 'closed' | 'conflict'; config?: HeatConfig;
  computedHot?: { hot: boolean; samples: number; method: string; rank?: number };
}): HeatTags {
  const { evidence, now } = input;
  const windowDays = input.windowDays ?? 30;
  const config = input.config ?? defaultHeatConfig;
  const today = beijing(now).dateStr;
  const windowStart = beijing(new Date(now.getTime() - windowDays * 86400000)).dateStr;
  const inWindow = (e: EvidenceRow) => !!e.period_end && e.period_end <= today && e.period_end >= windowStart;
  const heatValid = evidence.filter(e => e.kind === 'heat' && inWindow(e));
  const listing = evidence.some(e => e.kind === 'listing' || ((e.kind === 'rating' || e.kind === 'announcement') && e.stage === 'official'));
  const closed = input.placeStatus === 'closed';
  let hot = false, rank: number | null = null, samples: number | null = null, method: string | null = null;
  if (!closed) {
    const ranked = heatValid.filter(e => e.rank != null && (e.list_size ?? 0) >= 1).sort(byPeriodDesc);
    if (ranked.length) {
      hot = true;
      rank = Math.min(...ranked.map(e => e.rank!));
      samples = ranked[0].list_size ?? null;
      method = '来源榜单';
    } else if (input.computedHot?.hot) {
      hot = true;
      rank = input.computedHot.rank ?? null;
      samples = input.computedHot.samples;
      method = input.computedHot.method;
    }
  }
  let rising = false, growth: Growth | null = null;
  if (!closed) {
    const valued = heatValid.filter(e => e.value != null && e.value > 0).sort(byPeriodDesc);
    const cur = valued[0];
    if (cur) {
      const prev = evidence.filter(e => e.kind === 'heat' && e.value != null && e.period_end && cur.period_end && e.period_end < cur.period_end).sort(byPeriodDesc)[0];
      if (prev) {
        growth = growthOf(cur, prev, config);
        rising = growth.comparable && (growth.pct ?? 0) >= config.growthPct && (growth.net ?? 0) >= config.growthNet;
      }
    }
  }
  const heatAll = evidence.filter(e => e.kind === 'heat' && e.period_end).map(e => day(e.period_end)!).sort();
  const lastValid = heatAll.length ? heatAll[heatAll.length - 1] : null;
  const fresh = listing && !hot && evidence.some(e => (e.kind === 'listing' || e.kind === 'rating') && day(e.fetched_at) != null && day(e.fetched_at)! >= windowStart);
  return { listing, hot, rising, fresh, closed, lastValid, growth, rank, samples, method };
}

// 自行计算热门：同机构同口径同单位至少 10 个同类样本且取前 10%，展示样本量与计算方法。
export function computeHotRanking(rows: EvidenceRow[], now: Date, windowDays: WindowDays = 30, config: HeatConfig = defaultHeatConfig) {
  const today = beijing(now).dateStr;
  const windowStart = beijing(new Date(now.getTime() - windowDays * 86400000)).dateStr;
  const valid = rows.filter(e => e.kind === 'heat' && e.value != null && e.period_end && e.period_end <= today && e.period_end >= windowStart);
  const groups = new Map<string, EvidenceRow[]>();
  for (const e of valid) {
    const key = [e.agency ?? '', e.scope ?? '', e.unit ?? ''].join('|');
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }
  const result = new Map<string, { hot: boolean; samples: number; method: string; rank: number }>();
  for (const group of groups.values()) {
    if (group.length < config.minSamples) continue;
    const sorted = [...group].sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || (a.place ?? '').localeCompare(b.place ?? ''));
    const topN = Math.max(1, Math.ceil(sorted.length * config.topFraction));
    sorted.slice(0, topN).forEach((e, i) => {
      if (e.place) result.set(e.place, { hot: true, samples: sorted.length, method: '独立计算前10%', rank: i + 1 });
    });
  }
  return result;
}

// 跨地区口径不一致时不生成全国绝对排名。
export function nationalRanking(groups: { region: string; name: string; agency: string; scope: string; unit: string; value: number }[]) {
  const criteria = new Set(groups.map(g => [g.agency, g.scope, g.unit].join('|')));
  if (criteria.size > 1) return { incomparable: true as const };
  const ranked = [...groups].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  return { ranked };
}

// 默认按统计期倒序、榜内名次和独立证据数量排序；确定性比较器保证重放一致。
export function sortHot<T extends { period_end: string | null; rank?: number | null; evidenceCount?: number; name: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    (day(b.period_end) ?? '').localeCompare(day(a.period_end) ?? '') ||
    (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) ||
    (b.evidenceCount ?? 0) - (a.evidenceCount ?? 0) ||
    a.name.localeCompare(b.name));
}