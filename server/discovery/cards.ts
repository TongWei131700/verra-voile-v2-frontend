import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import { readCatalog } from '../catalog-admin';
import { normalizeName } from '../../utils/inspiration';
import { simplified } from './regions';
import type { Candidate } from './workflow';

const norm = (value: string) => normalizeName(simplified(value));
export type CommitResult = {
  created: number; duplicated: number; rejected: number; updated: number; blocked: number;
  results: { name: string; outcome: string; key?: string; product?: string }[];
};

// 复用 0022 审核与 0023 事务模式：写卡前检索原始目录、已入库商品、手动制卡与用户待审；
// 明确重复只补来源关联，不修改原话/提及数/不建第二张；已驳回不自动复活；幂等入库。
export async function commitCandidates(pool: Pool, candidates: Candidate[], opts: { runId?: string; cardLimit?: number } = {}): Promise<CommitResult> {
  const cardLimit = opts.cardLimit ?? 12;
  const runId = opts.runId ?? null;
  const client = await pool.connect();
  const out: CommitResult = { created: 0, duplicated: 0, rejected: 0, updated: 0, blocked: 0, results: [] };
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(230023)');
    const catalog = await readCatalog('venue');
    for (const c of candidates.slice(0, cardLimit)) {
      const place = (await client.query('SELECT status,product_id,name,city FROM discovery_places WHERE id=$1', [c.placeId])).rows[0];
      if (!place || place.status === 'closed' || place.status === 'conflict') {
        out.blocked++; out.results.push({ name: c.name, outcome: 'blocked' }); continue;
      }
      const baseNorm = norm(c.name);
      const productMatches = catalog.products.filter(p => norm(p.name) === baseNorm);
      const exactProduct = productMatches.find(p => !c.city || [p.country, p.local, p.name].join(' ').includes(c.city));
      if (exactProduct) {
        out.duplicated++; out.results.push({ name: c.name, outcome: 'duplicate', product: exactProduct.id }); continue;
      }
      // 异地同名：补充城市限定显示名，再走原审批校验。
      const displayName = productMatches.length && c.city ? c.city + c.name : c.name;
      const dnorm = norm(displayName);
      const prior = (await client.query(`SELECT category,normalized_name AS key,status,mentions,batch_id,discovery_place,name
        FROM inspiration_drafts WHERE normalized_name=$1 OR normalized_name=$2 ORDER BY updated_at DESC`, [dnorm, baseNorm])).rows;
      const rejected = prior.find(r => r.status === 'rejected');
      if (rejected) {
        out.rejected++; out.results.push({ name: c.name, outcome: 'rejected', key: rejected.key }); continue;
      }
      const pending = prior.find(r => r.status === 'pending' && r.key === dnorm);
      if (pending) {
        // 明确重复只补充来源关联，不修改原话与提及数，不改动用户/手动来源标记。
        const source = [{ title: new URL(c.url).hostname, url: c.url }];
        await client.query(`UPDATE inspiration_drafts SET metadata=jsonb_set(metadata,'{sources}',coalesce(metadata->'sources','[]'::jsonb)||$2::jsonb), updated_at=now()
          WHERE category=$1 AND normalized_name=$3 AND status='pending'`, [pending.category, JSON.stringify(source), dnorm]);
        out.duplicated++; out.results.push({ name: c.name, outcome: 'duplicate', key: pending.key }); continue;
      }
      const host = new URL(c.url).hostname;
      if (place.product_id) {
        const product = catalog.products.find(p => p.id === place.product_id);
        const substantive = product && (norm(product.name) !== baseNorm || (c.city && (product.local || '') !== c.city));
        if (substantive) {
          const key = dnorm + ':upd:' + createHash('sha256').update(c.placeId + displayName).digest('hex').slice(0, 8);
          const metadata = {
            kind: 'concept', inputKind: 'discovery', illustrative: true, description: c.excerpt, keywords: [c.name], reason: '发现更新建议',
            sources: [{ title: host, url: c.url }],
            update: { productId: place.product_id, before: { name: product!.name, local: product!.local }, after: { name: c.name, city: c.city }, fields: ['name', 'city'] },
            discovery: { placeId: c.placeId, city: c.city, province: c.province },
          };
          const ins = await client.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,suggested_category,discovery_place,discovery_run)
            VALUES('admin',$1,$2,$3,$4,'venue',$5,$6) ON CONFLICT(category,normalized_name) DO NOTHING`,
            [key, displayName, c.excerpt, metadata, c.placeId, runId]);
          if (ins.rowCount) { out.updated++; out.results.push({ name: displayName, outcome: 'update', key }); }
          else out.duplicated++;
          continue;
        }
        // 仅热度变化：更新观测即可，不重复建卡。
        out.duplicated++; out.results.push({ name: c.name, outcome: 'duplicate', product: place.product_id }); continue;
      }
      const metadata = {
        kind: 'concept', inputKind: 'discovery', illustrative: true, description: c.excerpt, keywords: [c.name],
        reason: c.rating ? `官方${c.rating}名录` : '发现候选',
        pad: { fit: '', suggestion: '', check: '图片使用权与婚礼接待待核实' },
        sources: [{ title: host, url: c.url }],
        discovery: { placeId: c.placeId, city: c.city, province: c.province, rating: c.rating, stage: c.stage, publishedOn: c.publishedOn, verifiedAt: new Date().toISOString() },
      };
      const ins = await client.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata,suggested_category,discovery_place,discovery_run)
        VALUES('admin',$1,$2,$3,$4,'venue',$5,$6) ON CONFLICT(category,normalized_name) DO NOTHING RETURNING normalized_name`,
        [dnorm, displayName, c.excerpt, metadata, c.placeId, runId]);
      if (ins.rowCount) {
        out.created++;
        await client.query('UPDATE discovery_places SET draft_key=$2,updated_at=now() WHERE id=$1', [c.placeId, dnorm]);
        out.results.push({ name: displayName, outcome: 'new', key: dnorm });
      } else {
        out.duplicated++; out.results.push({ name: displayName, outcome: 'duplicate', key: dnorm });
      }
    }
    await client.query('COMMIT');
    return out;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

// 审核通过后把正式商品关联回地点主档（复用 0022 reviewDraft，不改动其事务）。
export async function syncApprovedPlaces(pool: Pool) {
  await pool.query(`UPDATE discovery_places p SET product_id=d.product_id,updated_at=now()
    FROM inspiration_drafts d WHERE d.discovery_place=p.id AND d.status='approved' AND d.product_id IS NOT NULL
    AND (p.product_id IS NULL OR p.product_id<>d.product_id)`);
}