import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { run } from './migrate.mjs';

export async function importChapels(pool) {
  const load = async path => JSON.parse(await readFile(new URL(path, import.meta.url),'utf8'));
  const [cards, rows] = await Promise.all([load('../server/design/chapels.json'),load('./data/chapel-details.json')]);
  const client = await pool.connect();
  const query = (sql,args) => client.query(sql,args);
  let inserted = 0;
  try {
    for (const [index,p] of rows.entries()) {
      const card = cards.find(c => c.id === p.slug);
      if (!card || card.source !== p.sourceUrl || !p.photoUrls.length ||
          p.photoUrls.some(url => !url.startsWith('https://europewedding.cn/uploads/'))) throw Error(p.slug);
      const payload = JSON.stringify({card,p});
      const hash = createHash('sha256').update(payload).digest('hex');
      await query('BEGIN');
      await query('SELECT pg_advisory_xact_lock(hashtext($1))',[p.sourceUrl]);
      if (!(await query('SELECT 1 FROM venue_import_records WHERE source_url=$1 AND content_hash=$2',[p.sourceUrl,hash])).rowCount) {
        await query('INSERT INTO countries VALUES($1,$2) ON CONFLICT DO NOTHING',[p.code,p.country]);
        await query('INSERT INTO venues(slug,name,original_name,country_code) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[p.slug,card.name,card.local,p.code]);
        const id = (await query('SELECT id FROM venues WHERE slug=$1 AND country_code=$2',[p.slug,p.code])).rows[0]?.id;
        if (!id) throw Error('Country conflict: '+p.slug);
        const result = await query(`INSERT INTO venue_design_profiles
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'2026-12-17') ON CONFLICT DO NOTHING`,
          [id,index+1,card.feature,card.image,card.hint,card.description,p.city,p.address,p.map,p.sourceUrl,JSON.stringify(p.photoUrls),JSON.stringify(p.groups)]);
        if (result.rowCount) {
          const price = p.slug === 'la-masia-alt-penedes' ? null : p.priceFrom;
          await query('INSERT INTO venue_facts VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
            [id,p.capacityRaw,p.venueMaxCandidate,price,price == null ? null : p.currency,p.priceUnit]);
          inserted++;
        } else console.warn('Review changed source:',p.slug);
        await query('INSERT INTO venue_import_records(venue_id,source_url,content_hash,candidate) VALUES($1,$2,$3,$4)',[id,p.sourceUrl,hash,payload]);
      }
      await query('COMMIT');
    }
    console.log('Chapel profiles added:',inserted);
  } catch (e) {
    await query('ROLLBACK');
    throw e;
  } finally { client.release(); }
}
if (process.argv[1] === new URL(import.meta.url).pathname) await run(importChapels);
