import type { OtaVenue } from '../graphql/generated';
import { cachedPublic, database } from './database';

const slugPattern = /^(?=.{1,120}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function otaVenue(input: { slug: string }) {
  if (!slugPattern.test(input.slug)) return Promise.resolve(null);
  return cachedPublic('ota:' + input.slug, 10, () => readOtaVenue(input.slug));
}

export async function readOtaVenue(slug: string, connection?: Pick<ReturnType<typeof database>, 'query'>): Promise<OtaVenue | null> {
  if (!slugPattern.test(slug)) return null;

  const { rows: [venue] } = await (connection ?? database()).query<OtaVenue>(`
    SELECT v.id::text, v.slug, v.name, v.original_name AS "originalName",
           jsonb_build_object('code', c.code, 'name', c.name) AS country,
           d.region, d.city, d.tagline, d.about, d.features,
           jsonb_build_object('street', d.street, 'locality', d.locality) AS address,
           d.map_url AS "mapUrl", d.website_url AS "websiteUrl", d.source_url AS "sourceUrl",
           media.cover, media.portrait, media.gallery
    FROM venues v
    JOIN countries c ON c.code = v.country_code
    JOIN venue_ota_details d ON d.venue_id = v.id
    CROSS JOIN LATERAL (
      SELECT (jsonb_agg(image) FILTER (WHERE role = 'cover'))->0 AS cover,
             (jsonb_agg(image) FILTER (WHERE role = 'portrait'))->0 AS portrait,
             jsonb_agg(image ORDER BY position) FILTER (WHERE role = 'gallery') AS gallery
      FROM (
        SELECT role, position, jsonb_build_object('url', url, 'alt', alt, 'width', width, 'height', height) AS image
        FROM venue_ota_media WHERE venue_id = v.id
      ) images
    ) media
    WHERE v.slug = $1 AND v.published
      AND media.cover IS NOT NULL AND media.portrait IS NOT NULL AND media.gallery IS NOT NULL
  `, [slug]);

  return venue ?? null;
}
