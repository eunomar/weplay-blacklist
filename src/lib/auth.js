import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'wp_admin_session';
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 horas

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function getSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  throw new Error('AUTH_SECRET_NOT_CONFIGURED');
}

function getAdminUser() {
  if (process.env.ADMIN_USER) return process.env.ADMIN_USER.trim();
  return null;
}

function getPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  return null;
}

function safeEqual(left, right) {
  const leftHash = createHash('sha256').update(String(left ?? ''), 'utf8').digest();
  const rightHash = createHash('sha256').update(String(right ?? ''), 'utf8').digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function getOwnerUsername() {
  const username = getAdminUser();
  return username ? username.toLowerCase() : null;
}

export function isAuthConfigured() {
  return Boolean(getAdminUser() && getPassword() && process.env.AUTH_SECRET);
}

export function verifyAdminUsername(username) {
  const expectedUser = getAdminUser();
  if (!expectedUser || !username) return false;

  return safeEqual(String(username).trim().toLowerCase(), expectedUser.toLowerCase());
}

export function verifyEnvironmentPassword(password) {
  const expectedPassword = getPassword();
  if (!expectedPassword || !password) return false;

  return safeEqual(password, expectedPassword);
}

export function verifyCredentials(username, password) {
  return verifyAdminUsername(username) && verifyEnvironmentPassword(password);
}

function sign(payload) {
  return createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function createSessionToken(username) {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      sub: String(username || '').trim().toLowerCase(),
      iat: now,
      exp: now + SESSION_MAX_AGE,
    }),
    'utf8'
  ).toString('base64url');

  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;

  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  try {
    const expected = sign(payload);
    const providedBuffer = Buffer.from(signature, 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');

    if (providedBuffer.length !== expectedBuffer.length) return null;
    if (!timingSafeEqual(providedBuffer, expectedBuffer)) return null;

    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.role !== 'admin') return null;
    if (!Number.isFinite(data.exp) || data.exp <= Math.floor(Date.now() / 1000)) return null;

    return data;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(request) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction(),
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}

export async function getServerSession() {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}
