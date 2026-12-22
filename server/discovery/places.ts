import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { normalizeName } from '../../utils/inspiration';
import { simplified } from './regions';

export type PlaceInput = {
  kind: 'city' | 'attraction'; name: string; aliases?: string[];
  regions: string[]; city?: string; county?: string;
  coords?: { lat: number; lng: number; system: string };
  sourceId?: string; externalId?: string; parent?: string;
};
export type PlaceMatch = { id: string; reused: boolean; conflict: boolean };
const norm = (value: string) => normalizeName(simplified(value));

export async function linkRegions(pool: Pool, place: string, regions: string[]) {
  for (const region of regions)
    await pool.query('INSERT INTO discovery_place_regions(place,region) VALUES($1,$2) ON CONFLICT DO NOTHING', [place, region]);
}

async function create(pool: Pool, input: PlaceInput, status: 'active' | 'conflict') {
  const id = randomUUID();
  await pool.query(`INSERT INTO discovery_places(id,kind,name,normalized_name,aliases,city,county,lat,lng,coord_system,parent,status)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, input.kind, input.name, norm(input.name), JSON.stringify((input.aliases ?? []).map(norm)),
      input.city ?? null, input.county ?? null, input.coords?.lat ?? null, input.coords?.lng ?? null,
      input.coords?.system ?? null, input.parent ?? null, status]);
  await linkRegions(pool, id, input.regions);
  if (input.sourceId && input.externalId)
    await pool.query('INSERT INTO discovery_external_ids(source,external_id,place) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
      [input.sourceId, input.externalId, id]);
  return id;
}

// 身份解析：优先来源稳定标识，再查地域+类型+名称/别名；仅同名、模糊相似和坐标接近均不足以合并。
export async function resolvePlace(pool: Pool, input: PlaceInput): Promise<PlaceMatch> {
  if (input.sourceId && input.externalId) {
    const ext = (await pool.query('SELECT place FROM discovery_external_ids WHERE source=$1 AND external_id=$2',
      [input.sourceId, input.externalId])).rows[0];
    if (ext) {
      await linkRegions(pool, ext.place, input.regions);
      return { id: ext.place, reused: true, conflict: false };
    }
  }
  const name = norm(input.name);
  const cands = (await pool.query(`SELECT id FROM discovery_places WHERE kind=$1 AND (normalized_name=$2 OR aliases @> $3::jsonb)`,
    [input.kind, name, JSON.stringify([name])])).rows;
  if (cands.length) {
    const links = (await pool.query('SELECT place,region FROM discovery_place_regions WHERE place=ANY($1::uuid[])',
      [cands.map(c => c.id)])).rows;
    const byPlace = new Map<string, string[]>();
    for (const link of links) {
      const list = byPlace.get(link.place) ?? [];
      list.push(link.region);
      byPlace.set(link.place, list);
    }
    const inputSet = new Set(input.regions);
    const overlap = cands.filter(c => (byPlace.get(c.id) ?? []).some(r => inputSet.has(r)));
    if (overlap.length === 1) {
      await linkRegions(pool, overlap[0].id, input.regions);
      return { id: overlap[0].id, reused: true, conflict: false };
    }
    if (overlap.length > 1) return { id: await create(pool, input, 'conflict'), reused: false, conflict: true };
    // 省级输入且候选落在该省多个城市 → 身份歧义，进入人工核实。
    const provinces = input.regions.filter(r => /^\d{2}$/.test(r));
    if (provinces.length) {
      const children = new Set((await pool.query('SELECT code FROM discovery_regions WHERE parent=ANY($1::text[])', [provinces])).rows.map(r => r.code));
      const inProvince = cands.filter(c => (byPlace.get(c.id) ?? []).some(r => children.has(r)));
      if (inProvince.length) return { id: await create(pool, input, 'conflict'), reused: false, conflict: true };
    }
    // 异地同名：各自保留，不合并。
  }
  return { id: await create(pool, input, 'active'), reused: false, conflict: false };
}