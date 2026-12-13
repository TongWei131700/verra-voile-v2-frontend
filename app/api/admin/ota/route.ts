import { NextRequest, NextResponse } from 'next/server';
import { adminConfigured, adminCookie, createAdminSession, sessionAge, validAdminPassword, validAdminSession } from '../../../../server/ota-admin-auth';
import { AdminDataError, listOtaAdminVenues, loadOtaAdminDocument, saveOtaAdminDocument } from '../../../../server/ota-admin';
import { publicAsset } from '../../../../utils/public-asset';

const documentKey = /^(?=.{1,120}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const maxBytes = 512 * 1024;
let loginWindow = 0;
let failedLogins = 0;

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function errorResponse(error: unknown) {
  if (error instanceof AdminDataError) return reply({ error: error.message }, error.status);
  console.error('OTA admin request failed', error instanceof Error ? error.name : 'UnknownError');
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
    const key = request.nextUrl.searchParams.get('key');
    if (key === null) return reply(await listOtaAdminVenues());
    if (!documentKey.test(key)) return reply({ error: '无效的数据标识' }, 400);
    return reply(await loadOtaAdminDocument(key));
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
    if (body.action !== 'save' || typeof body.key !== 'string' || !documentKey.test(body.key) ||
        typeof body.revision !== 'string' || !/^\d{1,19}$/.test(body.revision)) {
      return reply({ error: '保存请求格式无效' }, 400);
    }
    return reply(await saveOtaAdminDocument(body.key, body.revision, body.data));
  } catch (error) {
    return errorResponse(error);
  }
}
