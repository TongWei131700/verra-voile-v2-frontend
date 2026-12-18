import { createHash } from 'node:crypto';
import { GraphQLError } from 'graphql';
import { cachedPublic, database } from './database';
import { publicAsset } from '../utils/public-asset';
import type { ListingVenuesInput } from '../graphql/generated';

function image(url: string, alt = '') {
  return { url: url.startsWith('/') ? publicAsset(url as `/${string}`) : url, alt };
}

export function homeStyleCards() {
  return cachedPublic('homeStyleCards', 30, loadHomeStyleCards);
}

async function loadHomeStyleCards() {
  const { rows } = await database().query(`
    SELECT card.*, style.slug AS target
    FROM home_style_cards card
    LEFT JOIN venue_styles style ON style.id = card.target_style_id AND style.published
    WHERE card.published ORDER BY card.position
  `);
  return rows.map(row => ({
    id: row.id, title: row.title, englishTitle: row.english_title,
    position: row.position, targetStyleSlug: row.target, image: image(row.image_url),
  }));
}

export function listingStyles() {
  return cachedPublic('listingStyles', 30, loadListingStyles);
}

async function loadListingStyles() {
  const { rows } = await database().query(`
    SELECT style.*, COALESCE(options.countries, '[]') AS countries
    FROM venue_styles style
    LEFT JOIN LATERAL (
      SELECT json_agg(country ORDER BY country.code) AS countries
      FROM (
        SELECT DISTINCT c.code, c.name FROM venue_style_memberships m
        JOIN venues v ON v.id = m.venue_id AND v.published
        JOIN countries c ON c.code = v.country_code WHERE m.style_id = style.id
      ) country
    ) options ON true
    WHERE style.published ORDER BY style.position
  `);
  const defaultStyleSlug = rows.find(row => row.is_default)?.slug;
  if (!defaultStyleSlug) throw new Error('No published default style');
  return {
    defaultStyleSlug,
    styles: rows.map(row => ({
      id: row.id, slug: row.slug, name: row.name, description: row.description,
      compactDescription: row.compact_description, summary: row.summary,
      iconKey: row.icon_key, heroImage: image(row.hero_url), countries: row.countries,
    })),
  };
}

function invalidInput(message: string): never {
  throw new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

export async function listingVenues({ input }: { input: ListingVenuesInput }) {
  const { styleSlug, countryCode = null, sort, first, after } = input;
  const search = input.search?.trim().toLowerCase() ?? '';
  if (first < 1 || first > 50 || (countryCode && !/^[A-Z]{2}$/.test(countryCode)) || search.length > 100) {
    invalidInput('Invalid filter or page size');
  }
  const scope = createHash('sha256').update(JSON.stringify([styleSlug, countryCode, sort, search])).digest('base64url');
  let offset = 0;
  if (after) {
    if (after.length > 128 || !/^[A-Za-z0-9_-]+$/.test(after)) invalidInput('Invalid cursor');
    const [cursorScope, cursorOffset, extra] = Buffer.from(after, 'base64url').toString().split(':');
    offset = Number(cursorOffset);
    if (extra !== undefined || cursorScope !== scope || !/^[1-9]\d*$/.test(cursorOffset ?? '') || !Number.isSafeInteger(offset) || offset > 2_147_483_647) {
      invalidInput('Invalid cursor');
    }
  }
  const load = () => loadPage(styleSlug, countryCode, search, sort, first, offset, scope);
  return search || offset ? load() : cachedPublic(`listing:${scope}:${first}`, 5, load);
}

async function loadPage(styleSlug: string, countryCode: string | null, search: string,
  sort: ListingVenuesInput['sort'], first: number, offset: number, scope: string) {
  const pool = database();
  const { rows: styles } = await pool.query('SELECT id FROM venue_styles WHERE slug = $1 AND published', [styleSlug]);
  if (!styles.length) invalidInput('Unknown venue style');

  const order = {
    FEATURED: 'position ASC, id ASC',
    NAME_ASC: 'name COLLATE venue_name_zh ASC, id ASC',
    NAME_DESC: 'name COLLATE venue_name_zh DESC, id ASC',
  }[sort];
  const { rows: [result] } = await pool.query(`
    WITH matching AS (
      SELECT v.id, v.slug, v.name, v.original_name, c.code, c.name AS country_name, m.position,
        (SELECT photo.url FROM venue_photos photo WHERE photo.venue_id = v.id ORDER BY position LIMIT 1) AS cover
      FROM venue_style_memberships m
      JOIN venues v ON v.id = m.venue_id AND v.published
      JOIN countries c ON c.code = v.country_code
      WHERE m.style_id = $1 AND ($2::text IS NULL OR c.code = $2)
        AND strpos(lower(concat_ws(' ', v.name, v.original_name, c.name)), $3) > 0
    ), page AS (
      SELECT * FROM matching ORDER BY ${order} LIMIT $4 OFFSET $5
    )
    SELECT (SELECT count(*)::int FROM matching) AS total,
      (SELECT coalesce(json_agg(page ORDER BY ${order}), '[]') FROM page) AS nodes
  `, [styles[0].id, countryCode || null, search, first, offset]);
  const nodes = result.nodes.map((row: { id: number; slug: string; name: string; original_name: string | null; code: string; country_name: string; cover: string }) => ({
    id: String(row.id), slug: row.slug, name: row.name, originalName: row.original_name,
    country: { code: row.code, name: row.country_name }, coverImage: image(row.cover, row.name),
  }));
  const end = offset + nodes.length;
  return {
    nodes, totalCount: result.total,
    pageInfo: { hasNextPage: end < result.total, endCursor: nodes.length ? Buffer.from(`${scope}:${end}`).toString('base64url') : null },
  };
}
