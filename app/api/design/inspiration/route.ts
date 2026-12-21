import { recommend } from '../../../../server/inspiration/service';
import { enabledCategories, inspirationAvailable } from '../../../../server/inspiration/categories';
import { writer } from '../../../../server/admin-db';
import { readCatalog } from '../../../../server/catalog-admin';
import { isCategory } from '../../../../server/design/catalog';
import { candidates, normalizeName } from '../../../../utils/inspiration';
import { sectionConfigs } from '../../../listing/section-config';

// 公开可用性探测：仅返回开关、灰度名单与流式开关，不含密钥与内部配置。
export async function GET() {
  const enabled = inspirationAvailable();
  return Response.json({ enabled, categories: enabled ? enabledCategories() : [], streaming: enabled && process.env.INSPIRATION_STREAMING === 'true' });
}

export async function POST(request: Request) {
  if (!inspirationAvailable()) {
    return new Response(null, { status: 404 });
  }
  // 生产代理终止 TLS 并覆盖 X-Forwarded-Proto，直连时使用请求自身的协议。
  const host = request.headers.get('host');
  const protocol = request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.slice(0, -1);
  if (!host || !['http', 'https'].includes(protocol) ||
      request.headers.get('origin') !== `${protocol}://${host}` ||
      !request.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!isCategory(body?.category) || typeof body.input !== 'string' || !body.input.trim() || body.input.length > 2000) {
    return new Response(null, { status: 400 });
  }
  const category: keyof typeof sectionConfigs = body.category;
  const input = body.input.trim();
  if (enabledCategories().includes(category) && body.requestId && ['qwen','mock'].includes(process.env.INSPIRATION_MODE ?? '')) {
    // 流式仅在服务端启用且客户端显式协商 text/event-stream 时生效，默认保持 JSON。
    const stream = process.env.INSPIRATION_STREAMING === 'true' && !!request.headers.get('accept')?.includes('text/event-stream');
    return recommend(request, input, body.requestId, body.contextId ?? null, category, stream);
  }
  const catalog = await readCatalog(category);
  const known = new Set([
    ...catalog.products.map(item => item.name),
    ...catalog.styles.map(item => item.name),
    ...sectionConfigs[category].recommendations.map(item => item.label),
  ].map(normalizeName));
  const drafts = new Map<string,string>();
  for (const name of candidates(input)) {
    const key = normalizeName(name);
    if (key && !known.has(key)) drafts.set(key, name);
  }
  if (drafts.size) {
    const result = await writer().query(`
      INSERT INTO inspiration_drafts (category, normalized_name, name, request_text)
      SELECT $1, key, title, $2 FROM unnest($3::text[], $4::text[]) AS items(key, title) ORDER BY key
      ON CONFLICT (category, normalized_name) DO UPDATE SET
        mentions = inspiration_drafts.mentions + 1, updated_at = now(), request_text = excluded.request_text
      WHERE inspiration_drafts.status = 'pending'
      RETURNING normalized_name
    `, [category, input, [...drafts.keys()], [...drafts.values()]]);
    return Response.json({ count: result.rowCount });
  }
  return Response.json({ count: 0 });
}
