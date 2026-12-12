import type { OtaConfigurationModule } from '../graphql/generated';
import { database } from './database';

export async function otaConfiguration(connection: Pick<ReturnType<typeof database>, 'query'> = database()) {
  const { rows: [record] } = await connection.query<{ modules: OtaConfigurationModule[] }>(
    'SELECT modules FROM ota_configuration WHERE singleton',
  );
  if (!record) throw new Error('OTA configuration is missing');
  return record.modules;
}
