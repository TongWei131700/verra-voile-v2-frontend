import { NextRequest, NextResponse } from 'next/server';
import { adminConfigured, adminCookie, validAdminSession } from '../../../../server/admin-auth';
import { AdminDataError, writer } from '../../../../server/admin-db';
import { action, featureEnabled, hotView, overview, placeDetail, recentRuns } from '../../../../server/discovery/service';
import { coverage } from '../../../../server/discovery/regions';
import { listSources } from '../../../../server/discovery/sources';
import type { WindowDays } from '../../../../server/discovery/heat';

const headers = { 'Cache-Control': 'private, no-store' };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

// 仅开发环境且功能开关开启、已登录管理员可访问；正式环境保持关闭。
function access(request: NextRequest) {
  if (!featureEnabled()) return reply({ error: '功能未开放' }, 404);
  if (!adminConfigured() || !validAdminSession(request.cookies.get(adminCookie)?.value)) return reply({ error: '请先登录' }, 401);
}
function failure(error: unknown) {
  if (error instanceof AdminDataError) return reply({ error: error.message }, error.status);
  console.error('discovery request failed', error instanceof Error ? error.name : 'UnknownError');
  return reply({ error: '场地发现服务暂不可用' }, 503);
}
const windowOf = (value: string | null): WindowDays => value === '7' ? 7 : value === '90' ? 90 : 30;

export async function GET(request: NextRequest) {
  const denied = access(request);
  if (denied) return denied;
  try {
    const search = request.nextUrl.searchParams;
    const view = search.get('view') ?? 'overview';
    const province = search.get('province') ?? undefined;
    const window = windowOf(search.get('window'));
    if (view === 'overview') return reply(await overview(writer(), { window, province }));
    if (view === 'coverage') return reply(await coverage(writer()));
    if (view === 'hot') return reply(await hotView(writer(), { window, province }));
    if (view === 'runs') return reply(await recentRuns(writer()));
    if (view === 'sources') return reply(await listSources(writer()));
    if (view === 'place') {
      const id = search.get('id') ?? '';
      if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: '地点编号无效' }, 400);
      return reply(await placeDetail(writer(), id));
    }
    return reply({ error: '未知视图' }, 400);
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  const denied = access(request);
  if (denied) return denied;
  const origin = process.env.APP_ORIGIN || request.nextUrl.protocol + '//' + (request.headers.get('host') || request.nextUrl.host);
  if (request.headers.get('origin') !== origin) return reply({ error: '来源无效' }, 403);
  try {
    if (!request.headers.get('content-type')?.startsWith('application/json') || !request.body) return reply({ error: '请求无效' }, 400);
    const text = await request.text();
    if (text.length > 512 * 1024) return reply({ error: '数据过大' }, 413);
    let body: unknown;
    try { body = JSON.parse(text); } catch { return reply({ error: '请求格式无效' }, 400); }
    if (!body || typeof body !== 'object') return reply({ error: '请求无效' }, 400);
    return reply(await action(writer(), body as Record<string, unknown>));
  } catch (error) { return failure(error); }
}