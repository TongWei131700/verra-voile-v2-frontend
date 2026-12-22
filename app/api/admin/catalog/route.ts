import { readCatalog, writeCatalog, reviewDraft, rejectDrafts } from '../../../../server/catalog-admin';
import { isCategory } from '../../../../server/design/catalog';
import { NextRequest, NextResponse } from 'next/server';
import { adminConfigured, adminCookie, createAdminSession, sessionAge, validAdminPassword, validAdminSession } from '../../../../server/admin-auth';
import { AdminDataError, writer } from '../../../../server/admin-db';
import { publicAsset } from '../../../../utils/public-asset';

const maxBytes = 512 * 1024;
let loginWindow = 0;
let failedLogins = 0;

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function errorResponse(error: unknown) {
  if (error instanceof AdminDataError) return reply({ error: error.message }, error.status);
  console.error('Admin request failed', error instanceof Error ? error.name : 'UnknownError');
  return reply({ error: '后台暂时无法完成操作，请稍后重试' }, 503);
}

function authenticated(request: NextRequest) {
  return adminConfigured() && validAdminSession(request.cookies.get(adminCookie)?.value);
}

async function readBody(request: NextRequest) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json') || !request.body) {
    throw new AdminDataError('请求需要 JSON 格式', 415);
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel();
      throw new AdminDataError('数据超过 512 KB，请缩短内容后再保存', 413);
    }
    chunks.push(value);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch { /* Respond with a field-independent request error. */ }
  throw new AdminDataError('无效的 JSON 数据', 400);
}

export async function GET(request: NextRequest) {
  if (!authenticated(request)) return reply({ error: '请先登录' }, 401);
  try {
    if (process.env.NODE_ENV === 'development' && request.nextUrl.searchParams.has('inspirations')) {
      const { rows } = await writer().query(
        `SELECT batch_id, discovery_run, discovery_place, EXISTS (SELECT 1 FROM card_batches b WHERE b.id=batch_id AND b.created_at<now()-interval '7 days') AS expired, category, suggested_category, approved_category, normalized_name AS key, name, request_text, mentions, updated_at, status, reviewed_at, product_id, metadata FROM inspiration_drafts ORDER BY coalesce(reviewed_at, updated_at) DESC, name`
      );
      return reply(rows);
    }
    const category = request.nextUrl.searchParams.get("catalog");
    return isCategory(category) ? reply(await readCatalog(category)) : reply({ error: '无效板块' }, 400);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const origin = process.env.APP_ORIGIN ||
    request.nextUrl.protocol + '//' + (request.headers.get('host') || request.nextUrl.host);
  if (request.headers.get('origin') !== origin) return reply({ error: '请求来源无效' }, 403);
  if (!adminConfigured()) return reply({ error: '后台尚未配置' }, 503);

  const setSession = (value: string, maxAge: number) => {
    const response = reply({ ok: true });
    response.cookies.set(adminCookie, value, {
      httpOnly: true, sameSite: 'strict', secure: origin.startsWith('https:'),
      path: publicAsset('/'), maxAge,
    });
    return response;
  };

  try {
    const body = await readBody(request);
    if (body.action === 'login') {
      const now = Date.now();
      if (now >= loginWindow) {
        loginWindow = now + 60_000;
        failedLogins = 0;
      }
      if (failedLogins >= 10) return reply({ error: '尝试次数过多，请稍后再试' }, 429);
      if (!validAdminPassword(body.password)) {
        failedLogins++;
        return reply({ error: '管理员密码不正确' }, 401);
      }
      return setSession(createAdminSession(), sessionAge);
    }
    if (body.action === 'logout') return setSession('', 0);
    if (!authenticated(request)) return reply({ error: '登录已过期，请刷新页面重新登录' }, 401);
    if (process.env.NODE_ENV === 'development' && body.action === 'rejectDrafts')
      return reply(await rejectDrafts(body.items));
    if (process.env.NODE_ENV === 'development' && body.action === 'review' && (body.category === 'admin' || isCategory(body.category))) {
      return reply(await reviewDraft(body.category, body));
    }
    if (body.action === 'catalog' && isCategory(body.category)) return reply(await writeCatalog(body.category, body));
    return reply({ error: '无效的操作或板块' }, 400);
  } catch (error) {
    return errorResponse(error);
  }
}
