import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const adminCookie = 'verra_admin';
export const sessionAge = 60 * 60 * 8;

function localKey() {
  if (process.env.NODE_ENV !== 'development' || !process.env.DATABASE_URL?.includes('@127.0.0.1:') ||
      process.env.DATABASE_URL !== process.env.ADMIN_DATABASE_URL) return;
  return process.env.LOCAL_ADMIN_SESSION_KEY;
}

function password() {
  const key = localKey();
  if (key && key.length >= 32 && process.env.LOCAL_ADMIN_HASH) return key;
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length >= 16 ? value : undefined;
}

export function adminConfigured() {
  return Boolean(password() && process.env.ADMIN_DATABASE_URL);
}

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

export function validAdminPassword(value: unknown) {
  const secret = password();
  if (secret && secret === localKey()) {
    const expected = Buffer.from(process.env.LOCAL_ADMIN_HASH ?? '', 'hex');
    return typeof value === 'string' && expected.length === 32 &&
      timingSafeEqual(scryptSync(value, secret, 32), expected);
  }
  return Boolean(secret && typeof value === 'string' && timingSafeEqual(digest(secret), digest(value)));
}

function sign(value: string, secret: string) {
  return createHmac('sha256', secret).update('ota-admin:' + value).digest('base64url');
}

export function createAdminSession() {
  const secret = password();
  if (!secret) throw new Error('Admin password is not configured');
  const value = (Math.floor(Date.now() / 1000) + sessionAge) + '.' + randomBytes(24).toString('base64url');
  return value + '.' + sign(value, secret);
}

export function validAdminSession(token?: string) {
  const secret = password();
  if (!secret || !token || !/^\d{10,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const [expires, nonce, signature] = token.split('.');
  return Number(expires) > Math.floor(Date.now() / 1000) &&
    timingSafeEqual(digest(sign(expires + '.' + nonce, secret)), digest(signature));
}
