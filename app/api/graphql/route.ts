import { NextRequest, NextResponse } from 'next/server';
import { executeGraphQL } from '../../../server/execute';
import { sessionCookie, sessionMaxAge, type DesignContext } from '../../../server/design';

const maxBytes = 16_384;
const requestCounts = new Map<string, number>();
let windowEnds = 0;

function reject(message: string, status = 400, code = 'BAD_USER_INPUT') {
  return NextResponse.json({ errors: [{ message, extensions: { code } }] }, { status });
}

export async function POST(request: NextRequest) {
  const now = Date.now();
  if (now >= windowEnds) {
    requestCounts.clear();
    windowEnds = now + 60_000;
  }
  const address = request.headers.get('x-real-ip') ?? 'unknown';
  const count = requestCounts.get(address) ?? 0;
  if (count >= 120 || (count === 0 && requestCounts.size >= 5000)) {
    return reject('Too many requests', 429, 'RATE_LIMITED');
  }
  requestCounts.set(address, count + 1);

  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json') || !request.body) {
    return reject('Expected JSON', 415);
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return reject('Request is too large', 413);
      }
      chunks.push(value);
    }
  } catch {
    return reject('Could not read request');
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return reject('Invalid JSON');
  }
  if (!body || typeof body.query !== 'string' ||
      (body.variables != null && (typeof body.variables !== 'object' || Array.isArray(body.variables))) ||
      (body.operationName != null && typeof body.operationName !== 'string')) {
    return reject('Invalid GraphQL request');
  }
  const host = request.headers.get('host');
  const origin = process.env.APP_ORIGIN || (host ? request.nextUrl.protocol + '//' + host : request.nextUrl.origin);
  const cookie = request.cookies.get(sessionCookie)?.value;
  const context: DesignContext = {
    token: cookie && /^[A-Za-z0-9_-]{43}$/.test(cookie) ? cookie : undefined,
    allowWrite: request.headers.get('origin') === origin,
  };
  const result = await executeGraphQL(body.query, body.variables ?? undefined, body.operationName ?? undefined, context);
  const response = NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  if (context.newToken) {
    response.cookies.set(sessionCookie, context.newToken, {
      httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'),
      maxAge: sessionMaxAge, path: process.env.NEXT_PUBLIC_BASE_PATH || '/',
    });
  }
  return response;
}
