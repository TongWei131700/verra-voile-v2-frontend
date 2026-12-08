import { readFile } from 'node:fs/promises';
import { run } from './migrate.mjs';

function imageUrl(url) {
  if (typeof url !== 'string' || (!/^\/(?!\/)[a-z0-9/_-]+\.[a-z0-9]+$/i.test(url) &&
      !/^https:\/\/www\.europewedding\.cn\/uploads\/crawled\/[a-z0-9/_.%-]+$/i.test(url))) {
    throw new Error('Invalid catalog image');
  }
  return url;
}

export async function importCatalog(pool, catalog) {
  if (catalog.styles.filter(style => style.isDefault).length !== 1) throw new Error('Expected one default style');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(570204)');
    for (const style of catalog.styles) {
      const { rows: [saved] } = await client.query(`
        INSERT INTO venue_styles(slug, name, description, compact_description, summary, icon_key, hero_url, position, is_default)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (slug) DO UPDATE SET name=excluded.name, description=excluded.description,
          compact_description=excluded.compact_description, summary=excluded.summary, icon_key=excluded.icon_key,
          hero_url=excluded.hero_url, position=excluded.position, is_default=excluded.is_default
        RETURNING id
      `, [style.slug, style.name, style.description, style.compactDescription, style.summary, style.iconKey,
        imageUrl(style.heroImage), style.position, style.isDefault]);
      for (const [index, venue] of style.venues.entries()) {
        if (!venue.slug || !venue.name || !venue.country || !venue.countryCode || !venue.photos?.length) {
          throw new Error('Required catalog field is missing');
        }
        await client.query('INSERT INTO countries(code, name) VALUES($1,$2) ON CONFLICT (code) DO UPDATE SET name=excluded.name',
          [venue.countryCode, venue.country]);
        const { rows: [record] } = await client.query(`
          INSERT INTO venues(slug, name, original_name, country_code) VALUES ($1,$2,$3,$4)
          ON CONFLICT (slug) DO UPDATE SET name=excluded.name, original_name=excluded.original_name, country_code=excluded.country_code
          RETURNING id
        `, [venue.slug, venue.name, venue.originalName, venue.countryCode]);
        await client.query('DELETE FROM venue_photos WHERE venue_id=$1', [record.id]);
        for (const [photoIndex, photo] of venue.photos.entries()) {
          await client.query('INSERT INTO venue_photos(venue_id, position, url) VALUES($1,$2,$3)', [record.id, photoIndex + 1, imageUrl(photo)]);
        }
        await client.query(`
          INSERT INTO venue_style_memberships(style_id, venue_id, position) VALUES($1,$2,$3)
          ON CONFLICT (style_id, venue_id) DO UPDATE SET position=excluded.position
        `, [saved.id, record.id, index + 1]);
      }
    }
    for (const card of catalog.homeCards) {
      await client.query(`
        INSERT INTO home_style_cards(title, english_title, image_url, position, target_style_id)
        VALUES($1,$2,$3,$4,(SELECT id FROM venue_styles WHERE slug=$5))
        ON CONFLICT (position) DO UPDATE SET title=excluded.title, english_title=excluded.english_title,
          image_url=excluded.image_url, target_style_id=excluded.target_style_id
      `, [card.title, card.englishTitle, imageUrl(card.image), card.position, card.targetStyleSlug]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const input = process.argv[2] ?? new URL('./data/venue-catalog.json', import.meta.url);
  const catalog = JSON.parse(await readFile(input, 'utf8'));
  await run(pool => importCatalog(pool, catalog));
}
