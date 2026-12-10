import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { run } from './migrate.mjs';

const slugPattern = /^(?=.{1,120}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageHosts = new Set(['europewedding.cn', 'www.europewedding.cn']);
const assetPath = /^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.[a-z0-9]+$/i;
const text = value => typeof value === 'string' && value.trim().length > 0;
const list = (value, valid) => Array.isArray(value) && value.length > 0 && value.every(valid);
const dimension = value => Number.isInteger(value) && value > 0 && value <= 2147483647;

function httpsUrl(value) {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  return url?.protocol === 'https:' && !url.username && !url.password ? url : null;
}

function validImage(value) {
  if (typeof value !== 'string') return false;
  if (assetPath.test(value)) return true;
  const url = httpsUrl(value);
  return url && imageHosts.has(url.host) && url.pathname.startsWith('/uploads/crawled/');
}

function validate(venue) {
  if (!venue || !text(venue.slug) || !slugPattern.test(venue.slug) ||
      !/^[A-Z]{2}$/.test(venue.countryCode) ||
      ![venue.name, venue.country, venue.region, venue.city, venue.tagline, venue.address?.street, venue.address?.locality].every(text) ||
      (venue.originalName != null && !text(venue.originalName)) ||
      ![venue.mapUrl, venue.websiteUrl, venue.sourceUrl].every(httpsUrl) ||
      !list(venue.about, text) ||
      !list(venue.features, group => group && text(group.name) && text(group.english) && list(group.items, text)) ||
      !list(venue.media, image => image && ['cover', 'portrait', 'gallery'].includes(image.role) &&
        validImage(image.url) && typeof image.alt === 'string' && dimension(image.width) && dimension(image.height)) ||
      venue.media.filter(image => image.role === 'cover').length !== 1 ||
      venue.media.filter(image => image.role === 'portrait').length !== 1 ||
      !venue.media.some(image => image.role === 'gallery')) {
    throw new Error('Invalid OTA venue data');
  }
}

export async function importOtaVenue(pool, venue) {
  validate(venue);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(570204)');
    await client.query('INSERT INTO countries (code, name) VALUES ($1, $2) ON CONFLICT (code) DO NOTHING', [venue.countryCode, venue.country]);
    await client.query(`
      INSERT INTO venues (slug, name, original_name, country_code)
      VALUES ($1, $2, $3, $4) ON CONFLICT (slug) DO NOTHING
    `, [venue.slug, venue.name, venue.originalName ?? null, venue.countryCode]);
    const { rows: [record] } = await client.query('SELECT id FROM venues WHERE slug = $1', [venue.slug]);
    await client.query(`
      INSERT INTO venue_ota_details
        (venue_id, region, city, tagline, about, features, street, locality, map_url, website_url, source_url)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      ON CONFLICT (venue_id) DO UPDATE SET
        region=excluded.region, city=excluded.city, tagline=excluded.tagline,
        about=excluded.about, features=excluded.features, street=excluded.street,
        locality=excluded.locality, map_url=excluded.map_url, website_url=excluded.website_url, source_url=excluded.source_url
    `, [record.id, venue.region, venue.city, venue.tagline, JSON.stringify(venue.about), JSON.stringify(venue.features),
      venue.address.street, venue.address.locality, venue.mapUrl, venue.websiteUrl, venue.sourceUrl]);
    await client.query('DELETE FROM venue_ota_media WHERE venue_id = $1', [record.id]);
    const positions = { cover: 0, portrait: 0, gallery: 0 };
    for (const image of venue.media) {
      await client.query(`
        INSERT INTO venue_ota_media (venue_id, role, position, url, alt, width, height)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [record.id, image.role, ++positions[image.role], image.url, image.alt, image.width, image.height]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = process.argv[2] ?? new URL('./data/ota-pascalette.json', import.meta.url);
  const venue = JSON.parse(await readFile(input, 'utf8'));
  await run(pool => importOtaVenue(pool, venue));
}
