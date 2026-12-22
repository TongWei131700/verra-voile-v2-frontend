import { readFileSync } from 'node:fs';
import type { Pool } from 'pg';
import { z } from 'zod';
import { normalizeName } from '../../utils/inspiration';

// 繁体→简体字符表，仅覆盖地域清单用字；别名匹配前先转换，再走 normalizeName。
const pairs = '內内遼辽寧宁龍龙蘇苏東东廣广壯壮區区慶庆貴贵雲云陝陕肅肃維维爾尔灣湾門门頭头關关陽阳遠远欽钦賀贺來来亞亚瓊琼萬万貢贡瀘泸綿绵賓宾達达資资壩坝涼凉盤盘義义順顺畢毕節节銅铜麗丽臨临滄沧紅红雙双納纳頗颇薩萨則则寶寶雞鸡漢汉蘭兰銀银張张隴陇黃黄樹树吳吴衛卫烏乌魯鲁齊齐瑪玛莊庄島岛鄲郸長长晉晋運运呂吕倫伦貝贝彥彦興兴錫锡瀋沈撫抚錦锦營营鐵铁嶺岭蘆芦邊边鮮鲜濱滨鶴鹤崗岗鴨鸭綏绥無无鹽盐揚扬鎮镇遷迁溫温紹绍華华蕪芜馬马廈厦巖岩鄉乡鷹鹰贛赣饒饶濟济棗枣煙烟濰潍澤泽鄭郑開开頂顶許许峽峡駐驻荊荆岡冈隨随潛潜農农懷怀婁娄園园蓮莲連连環环凱凯勻匀庫库圖图樂乐';
const traditional = new Map<string, string>();
for (let i = 0; i < pairs.length; i += 2) traditional.set(pairs[i], pairs[i + 1]);
export function simplified(text: string) {
  return [...text].map(ch => traditional.get(ch) ?? ch).join('');
}
const key = (text: string) => normalizeName(simplified(text));

const LEVELS = ['city', 'prefecture', 'county', 'district', 'destination'] as const;
const childSchema = z.object({
  code: z.string().regex(/^\d{4}$/, '地区代码须为四位数字'),
  name: z.string().min(2),
  level: z.string().refine(value => (LEVELS as readonly string[]).includes(value), '无效层级').default('city'),
  tier: z.number().int().min(1).max(2).default(2),
  seat: z.string().min(2).optional(),
  aliases: z.array(z.string().min(1)).default([]),
});
const provinceSchema = z.object({
  code: z.string().regex(/^\d{2}$/, '省级代码须为两位数字'),
  name: z.string().min(2),
  aliases: z.array(z.string().min(1)).default([]),
  children: z.array(childSchema).min(1),
});
const catalogSchema = z.object({
  version: z.string().min(1),
  source: z.string().min(1),
  checkedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  regions: z.array(provinceSchema).length(34, '首版必须覆盖 34 个省级地区'),
  changes: z.array(z.object({
    version: z.string().min(1), fromCode: z.string().min(1), fromName: z.string().min(1),
    toCode: z.string().min(1), toName: z.string().min(1), note: z.string().optional(),
  })).default([]),
});
export type RegionCatalog = z.infer<typeof catalogSchema>;
export type RegionChild = z.infer<typeof childSchema>;

export function validateRegions(input: unknown): RegionCatalog {
  const catalog = catalogSchema.parse(input);
  const codes = new Set<string>();
  for (const province of catalog.regions) {
    if (codes.has(province.code)) throw Error('地区代码重复：' + province.code);
    codes.add(province.code);
    for (const child of province.children) {
      if (codes.has(child.code)) throw Error('地区代码重复：' + child.code);
      codes.add(child.code);
      if (child.level === 'prefecture' && !child.seat) throw Error('自治州/盟/地区必须配置驻地：' + child.name);
      if (child.tier === 1 && child.level === 'county') throw Error('县域不得列为一级优先：' + child.name);
    }
  }
  for (const change of catalog.changes) {
    if (!codes.has(change.toCode)) throw Error('行政变更目标不在清单内：' + change.toCode);
  }
  return catalog;
}

export function loadRegions(): RegionCatalog {
  const raw = JSON.parse(readFileSync(new URL('../../db/data/venue-regions.json', import.meta.url), 'utf8'));
  return validateRegions(raw);
}

export async function importRegions(pool: Pool) {
  const catalog = loadRegions();
  await pool.query(`INSERT INTO discovery_versions(version,source,checked_on) VALUES($1,$2,$3)
    ON CONFLICT(version) DO UPDATE SET source=excluded.source, checked_on=excluded.checked_on`,
    [catalog.version, catalog.source, catalog.checkedOn]);
  let cities = 0, tier1 = 0, tier2 = 0, counties = 0;
  for (const province of catalog.regions) {
    await pool.query(`INSERT INTO discovery_regions(version,code,name,level,parent,tier,aliases)
      VALUES($1,$2,$3,'province',NULL,2,$4)
      ON CONFLICT(version,code) DO UPDATE SET name=excluded.name, aliases=excluded.aliases`,
      [catalog.version, province.code, province.name, JSON.stringify(province.aliases)]);
    for (const child of province.children) {
      await pool.query(`INSERT INTO discovery_regions(version,code,name,level,parent,tier,seat,aliases)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT(version,code) DO UPDATE SET name=excluded.name, level=excluded.level, parent=excluded.parent,
          tier=excluded.tier, seat=excluded.seat, aliases=excluded.aliases`,
        [catalog.version, child.code, child.name, child.level, province.code, child.tier, child.seat ?? null, JSON.stringify(child.aliases)]);
      if (child.level === 'city' || child.level === 'prefecture' || child.level === 'destination') {
        cities++;
        if (child.tier === 1) tier1++; else tier2++;
      }
      if (child.level === 'county') counties++;
    }
  }
  for (const change of catalog.changes) {
    await pool.query(`INSERT INTO discovery_region_changes(version,from_code,from_name,to_code,to_name,note)
      VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(version,from_code) DO UPDATE SET from_name=excluded.from_name, to_code=excluded.to_code,
        to_name=excluded.to_name, note=excluded.note`,
      [catalog.version, change.fromCode, change.fromName, change.toCode, change.toName, change.note ?? null]);
  }
  return { version: catalog.version, provinces: catalog.regions.length, cities, tier1, tier2, counties, changes: catalog.changes.length };
}

const suffixes = ['壮族自治区', '回族自治区', '维吾尔自治区', '特别行政区', '自治区', '自治州', '地区', '林区', '省', '市', '盟', '县', '区'];
const strip = (name: string) => {
  for (const suffix of suffixes) if (name.endsWith(suffix) && name.length > suffix.length + 1) return name.slice(0, -suffix.length);
  return name;
};

export type ResolvedRegion = { code: string; name: string; level: string; tier: number; parent: string | null; seat: string | null; aliases: string[] };

export async function resolveRegion(pool: Pool, input: string, version?: string): Promise<ResolvedRegion | null> {
  const text = (input ?? '').trim();
  if (!text) return null;
  const v = version ?? (await pool.query('SELECT version FROM discovery_versions ORDER BY imported_at DESC LIMIT 1')).rows[0]?.version;
  if (!v) return null;
  const { rows } = await pool.query(`SELECT code,name,level,tier,parent,seat,aliases FROM discovery_regions WHERE version=$1`, [v]);
  const regions: ResolvedRegion[] = rows.map(r => ({ ...r, aliases: r.aliases ?? [] }));
  const byCode = new Map(regions.map(r => [r.code, r]));
  // 全称命中优先省级行政区；简称/别名命中优先城市实体（如「北京」指城市卡目标）。
  const match = (predicate: (r: ResolvedRegion) => boolean, preferProvince = false) => {
    const found = regions.filter(predicate);
    if (preferProvince) return found.find(r => r.level === 'province') ?? found[0] ?? null;
    return found.find(r => r.level !== 'province') ?? found[0] ?? null;
  };
  if (/^\d{2}$/.test(text)) {
    const direct = byCode.get(text);
    if (direct) return direct;
  } else if (/^\d{4}$/.test(text)) {
    const direct = byCode.get(text);
    if (direct) return direct;
  } else if (/^\d{6}$/.test(text)) {
    const direct = byCode.get(text.slice(0, 4)) ?? byCode.get(text.slice(0, 2));
    if (direct) return direct;
  }
  const k = key(text);
  const exact = match(r => key(r.name) === k, true);
  if (exact) return exact;
  const alias = match(r => r.aliases.some(a => key(a) === k));
  if (alias) return alias;
  const stripped = match(r => key(strip(r.name)) === k || r.aliases.some(a => key(strip(a)) === k));
  if (stripped) return stripped;
  // 行政变更：旧代码或旧名映射到现行地区。
  const changes = await pool.query('SELECT from_code,from_name,to_code FROM discovery_region_changes WHERE version=$1', [v]);
  const change = changes.rows.find(c => c.from_code === text || key(c.from_name) === k);
  if (change) return byCode.get(change.to_code) ?? null;
  return null;
}

export type CityCoverage = {
  code: string; name: string; regionName: string; level: string;
  cityCard: 'none' | 'pending' | 'approved';
  attractions: { valid: number; target: number; gap: number };
};
export type ProvinceCoverage = {
  code: string; name: string; started: boolean; achieved: boolean;
  tier1: { target: number; cities: CityCoverage[] };
  tier2: { target: number; cities: CityCoverage[] };
};
export const ATTRACTION_TARGET = 5;

export async function coverage(pool: Pool, version?: string) {
  const v = version ?? (await pool.query('SELECT version FROM discovery_versions ORDER BY imported_at DESC LIMIT 1')).rows[0]?.version;
  if (!v) return { version: null, checkedOn: null, provinces: [], totals: { provinces: 0, tier1: 0, tier2: 0, cityCards: 0, attractions: 0 } };
  const meta = (await pool.query('SELECT checked_on FROM discovery_versions WHERE version=$1', [v])).rows[0];
  const provinces = (await pool.query(`SELECT code,name FROM discovery_regions WHERE version=$1 AND level='province' ORDER BY code`, [v])).rows;
  const targets = (await pool.query(`SELECT code,name,level,tier,parent,coalesce(seat,name) AS target_name
    FROM discovery_regions WHERE version=$1 AND level IN ('city','prefecture','destination') ORDER BY tier,code`, [v])).rows;
  // 城市卡：正式商品优先，其次待审草稿；驳回、删除、冲突不计数。
  const cards = (await pool.query(`SELECT pr.region,
      CASE WHEN pl.product_id IS NOT NULL AND (SELECT data->'products'->>pl.product_id FROM catalog_edits WHERE category='venue') IS NOT NULL THEN 'approved'
           WHEN d.status='approved' AND d.product_id IS NOT NULL AND (SELECT data->'products'->>d.product_id FROM catalog_edits WHERE category='venue') IS NOT NULL THEN 'approved'
           WHEN d.status='pending' THEN 'pending'
           ELSE 'none' END AS card
    FROM discovery_places pl
    JOIN discovery_place_regions pr ON pr.place=pl.id
    LEFT JOIN inspiration_drafts d ON d.category='admin' AND d.normalized_name=pl.draft_key
    WHERE pl.kind='city' AND pl.status<>'conflict'`)).rows;
  const cardRank = { approved: 2, pending: 1, none: 0 } as Record<string, number>;
  const bestCard = new Map<string, string>();
  for (const row of cards) {
    const prev = bestCard.get(row.region) ?? 'none';
    if (cardRank[row.card] > cardRank[prev]) bestCard.set(row.region, row.card);
  }
  // 有效景点：有证据、非冲突、未驳回、商品未删除；同名去重。
  const attractions = (await pool.query(`SELECT pr.region, count(DISTINCT pl.normalized_name)::int AS valid
    FROM discovery_places pl
    JOIN discovery_place_regions pr ON pr.place=pl.id
    WHERE pl.kind='attraction' AND pl.status<>'conflict'
      AND EXISTS (SELECT 1 FROM discovery_evidence e WHERE e.place=pl.id)
      AND NOT EXISTS (SELECT 1 FROM inspiration_drafts d WHERE d.category='admin' AND d.normalized_name=pl.draft_key AND d.status='rejected')
      AND (pl.product_id IS NULL OR (SELECT data->'products'->>pl.product_id FROM catalog_edits WHERE category='venue') IS NOT NULL)
    GROUP BY pr.region`)).rows;
  const validByRegion = new Map(attractions.map(r => [r.region, r.valid as number]));
  const result: ProvinceCoverage[] = provinces.map(p => ({
    code: p.code, name: p.name, started: false, achieved: false,
    tier1: { target: 0, cities: [] }, tier2: { target: 0, cities: [] },
  }));
  const byProvince = new Map(result.map(p => [p.code, p]));
  for (const t of targets) {
    const province = byProvince.get(t.parent);
    if (!province) continue;
    const valid = validByRegion.get(t.code) ?? 0;
    const cityCard = (bestCard.get(t.code) ?? 'none') as CityCoverage['cityCard'];
    const city: CityCoverage = {
      code: t.code, name: t.target_name, regionName: t.name, level: t.level, cityCard,
      attractions: { valid, target: ATTRACTION_TARGET, gap: Math.max(0, ATTRACTION_TARGET - valid) },
    };
    const group = t.tier === 1 ? province.tier1 : province.tier2;
    group.cities.push(city);
    group.target++;
    if (cityCard !== 'none' || valid > 0) province.started = true;
  }
  for (const province of result) {
    province.achieved = province.tier1.cities.length > 0 &&
      province.tier1.cities.every(c => c.cityCard === 'approved' && c.attractions.valid >= ATTRACTION_TARGET);
  }
  return {
    version: v, checkedOn: meta?.checked_on ?? null, provinces: result,
    totals: {
      provinces: result.length,
      tier1: result.reduce((n, p) => n + p.tier1.target, 0),
      tier2: result.reduce((n, p) => n + p.tier2.target, 0),
      cityCards: result.reduce((n, p) => n + [...p.tier1.cities, ...p.tier2.cities].filter(c => c.cityCard !== 'none').length, 0),
      attractions: result.reduce((n, p) => n + [...p.tier1.cities, ...p.tier2.cities].reduce((m, c) => m + c.attractions.valid, 0), 0),
    },
  };
}