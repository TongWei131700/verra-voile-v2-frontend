import type { OtaConfigurationModule } from '../graphql/generated';
import { database } from './database';
import { readOtaVenue } from './ota';

export async function otaConfiguration(connection: Pick<ReturnType<typeof database>, 'query'> = database()) {
  const { rows: [record] } = await connection.query<{ modules: OtaConfigurationModule[] }>(
    'SELECT modules FROM ota_configuration WHERE singleton',
  );
  if (!record) throw new Error('OTA configuration is missing');
  return record.modules;
}

export async function otaOrderSummary({ venueSlug, optionIds }: { venueSlug: string; optionIds: number[] }) {
  const venue = await readOtaVenue(venueSlug);
  if (!venue) return null;

  const selected = new Set(optionIds);
  const modules = (await otaConfiguration())
    .map(module => ({ ...module, options: module.options.filter(option => selected.has(option.id)) }))
    .filter(module => module.options.length > 0);

  return { venueName: venue.name, modules };
}
