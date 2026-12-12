import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import type { OtaVenue } from '../../graphql/generated';
import { OTA_VENUE } from '../../graphql/operations';
import { readOperation } from '../../server/execute';
import OtaPage from './ota-page';

export const defaultOtaSlug = 'chateau-de-la-pascalette';

const loadVenue = cache(async (slug: string) => {
  const { otaVenue } = await readOperation<{ otaVenue: OtaVenue | null }>(OTA_VENUE, { slug });
  return otaVenue;
});

export async function venueMetadata(slug: string): Promise<Metadata> {
  try {
    const venue = await loadVenue(slug);
    if (venue) return { title: venue.name + ' | 欧婚纪', description: venue.tagline };
  } catch {
    // The page renders the error boundary when this shared query fails.
  }
  return { title: '商家详情 | 欧婚纪' };
}

export type OtaSearchParams = { edit?: string | string[] };

export async function renderVenue(slug: string, { edit }: OtaSearchParams) {
  const venue = await loadVenue(slug);
  if (!venue) notFound();
  return <OtaPage venue={venue} editModule={typeof edit === 'string' ? edit : undefined} />;
}
