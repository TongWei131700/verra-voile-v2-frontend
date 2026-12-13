import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const adminCookie = 'verra_ota_admin';
export const sessionAge = 60 * 60 * 8;

function password() {
  const value = process.env.OTA_ADMIN_PASSWORD;
  return value && value.length >= 16 ? value : undefined;
}

export function adminConfigured() {
  return Boolean(password() && process.env.OTA_ADMIN_DATABASE_URL);
}

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

export function validAdminPassword(value: unknown) {
  const secret = password();
  return Boolean(secret && typeof value === 'string' && timingSafeEqual(digest(secret), digest(value)));
}

function sign(value: string, secret: string) {
  return createHmac('sha256', secret).update('ota-admin:' + value).digest('base64url');
}

export function createAdminSession() {
  const secret = password();
  if (!secret) throw new Error('OTA admin password is not configured');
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
