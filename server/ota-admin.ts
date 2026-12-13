import { Pool, type PoolClient } from 'pg';
import type { OtaVenue } from '../graphql/generated';
import { configurationFields, venueFields, type AdminDocument, type AdminValue, type Field } from '../utils/ota-admin-fields';
import { readOtaVenue } from './ota';
import { otaConfiguration } from './ota-configuration';

export class AdminDataError extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}

let pool: Pool | undefined;
function writer() {
  const connectionString = process.env.OTA_ADMIN_DATABASE_URL;
  if (!connectionString) throw new AdminDataError('后台数据库尚未配置', 503);
  return pool ??= new Pool({ connectionString, max: 4, connectionTimeoutMillis: 3000, statement_timeout: 5000 });
}

function invalid(path: string, message: string): never {
  throw new AdminDataError(path + '：' + message);
}

function validate(field: Field, value: unknown, path: string): AdminValue {
  if (field.kind === 'list') {
    if (!Array.isArray(value) || !value.length || value.length > 150) invalid(path, '请填写 1 到 150 项');
    return value.map((item, index) => validate(field.item!, item, path + ' ' + (index + 1)));
  }
  if (field.kind === 'group') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path, '格式错误');
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.entries(field.fields!).map(([key, child]) =>
      [key, validate(child, record[key], path + ' / ' + child.label)],
    ));
  }
  if (field.kind === 'integer') {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647) invalid(path, '请输入有效的正整数');
    return value;
  }
  if (field.optional && value == null) return '';
  if (typeof value !== 'string' || value.includes('\0') || value.length > 6000) invalid(path, '请输入 6000 字以内的文字');
  const cleaned = value.trim();
  if (!cleaned && !field.optional) invalid(path, '必填');
  if (field.kind === 'image' && /^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:jpe?g|png|webp|avif|gif)$/i.test(cleaned)) return cleaned;
  if (field.kind === 'url' || field.kind === 'image') {
    const url = URL.parse(cleaned);
    if (!url || url.protocol !== 'https:' || url.username || url.password) invalid(path, '请输入有效的 HTTPS 地址');
    if (field.kind === 'image' && (
      !['europewedding.cn', 'www.europewedding.cn'].includes(url.host) ||
      !url.pathname.startsWith('/uploads/crawled/')
    )) invalid(path, '请选择站内图片或欧婚纪的图片地址');
  }
  return cleaned;
}

function checkConfiguration(data: AdminValue) {
  const modules = data as Awaited<ReturnType<typeof otaConfiguration>>;
  const moduleIds = new Set<string>();
  const optionIds = new Set<number>();
  for (const module of modules) {
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(module.id)) invalid(module.name, '模块 ID 只能使用字母、数字、点、下划线或横线');
    if (moduleIds.has(module.id)) invalid(module.name, '模块 ID 重复');
    moduleIds.add(module.id);
    for (const option of module.options) {
      if (optionIds.has(option.id)) invalid(module.name + ' / ' + option.title, '卡片 ID 重复');
      optionIds.add(option.id);
    }
  }
}

async function transaction<T>(begin: string, operation: (client: PoolClient) => Promise<T>) {
  const client = await writer().connect();
  try {
    await client.query(begin);
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

type VenueInput = Pick<OtaVenue, 'name' | 'originalName' | 'region' | 'city' | 'tagline' | 'about' | 'features' |
  'address' | 'mapUrl' | 'websiteUrl' | 'sourceUrl' | 'cover' | 'portrait' | 'gallery'> & { countryCode: string };

async function readDocument(client: PoolClient, key: string): Promise<AdminDocument> {
  const { rows: history } = await client.query<AdminDocument['history'][number]>(
    'SELECT id::text, saved_at AS at FROM ota_admin_audit WHERE document_key = $1 ORDER BY id DESC LIMIT 10', [key],
  );
  let data: AdminValue;
  if (key === 'configuration') {
    data = await otaConfiguration(client) as AdminValue;
  } else {
    const venue = await readOtaVenue(key, client);
    if (!venue) throw new AdminDataError('找不到此 OTA 场地', 404);
    const { id: _id, slug: _slug, country, ...details } = venue;
    data = { ...details, countryCode: country.code } as AdminValue;
  }
  return { key, data, revision: history[0]?.id ?? '0', history };
}

export function listOtaAdminVenues() {
  return writer().query<{ slug: string; name: string }>(`
    SELECT v.slug, v.name FROM venues v
    JOIN venue_ota_details d ON d.venue_id = v.id WHERE v.published ORDER BY v.name
  `).then(result => result.rows);
}

export function loadOtaAdminDocument(key: string) {
  return transaction('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', client => readDocument(client, key));
}

async function updateVenue(client: PoolClient, slug: string, input: VenueInput) {
  if (!/^[A-Z]{2}$/.test(input.countryCode) ||
      !(await client.query('SELECT 1 FROM countries WHERE code = $1', [input.countryCode])).rowCount) {
    invalid('国家代码', '请输入数据库中已有的两位大写国家代码');
  }
  const { rows: [venue] } = await client.query<{ id: string }>(`
    UPDATE venues SET name=$2, original_name=$3, country_code=$4 WHERE slug=$1 AND published RETURNING id::text
  `, [slug, input.name, input.originalName || null, input.countryCode]);
  if (!venue) throw new AdminDataError('找不到此 OTA 场地', 404);
  const { id } = venue;
  await client.query(`
    UPDATE venue_ota_details SET region=$2, city=$3, tagline=$4, about=$5, features=$6, street=$7,
      locality=$8, map_url=$9, website_url=$10, source_url=$11 WHERE venue_id=$1
  `, [id, input.region, input.city, input.tagline, JSON.stringify(input.about), JSON.stringify(input.features),
    input.address.street, input.address.locality, input.mapUrl, input.websiteUrl, input.sourceUrl]);
  await client.query('DELETE FROM venue_ota_media WHERE venue_id = $1', [id]);
  const media = [
    { ...input.cover, role: 'cover', position: 1 }, { ...input.portrait, role: 'portrait', position: 1 },
    ...input.gallery.map((photo, index) => ({ ...photo, role: 'gallery', position: index + 1 })),
  ];
  await client.query(`
    INSERT INTO venue_ota_media (venue_id, role, position, url, alt, width, height)
    SELECT $1, role, position, url, alt, width, height
    FROM jsonb_to_recordset($2::jsonb) AS image(role text, position integer, url text, alt text, width integer, height integer)
  `, [id, JSON.stringify(media)]);
}

export function saveOtaAdminDocument(key: string, revision: string, raw: unknown) {
  const configuration = key === 'configuration';
  const schema = configuration ? configurationFields : venueFields;
  const data = validate(schema, raw, schema.label);
  if (configuration) checkConfiguration(data);

  return transaction('BEGIN', async client => {
    // Share the venue importer's lock so an import cannot interleave with an admin write.
    await client.query('SELECT pg_advisory_xact_lock(570204)');
    const current = await readDocument(client, key);
    if (current.revision !== revision) throw new AdminDataError('数据已被其他操作更新，请重新加载后再保存', 409);
    if (configuration) {
      await client.query('UPDATE ota_configuration SET modules=$1 WHERE singleton', [JSON.stringify(data)]);
    } else {
      await updateVenue(client, key, data as VenueInput);
    }
    await client.query('INSERT INTO ota_admin_audit (document_key, previous_data, data) VALUES ($1, $2, $3)',
      [key, JSON.stringify(current.data), JSON.stringify(data)]);
    return readDocument(client, key);
  });
}
