import { NextResponse } from 'next/server';

import { apiError, readJson, storeErrorResponse } from '@/lib/api';
import { authenticateAdmin } from '@/lib/admin-auth';
import {
  SESSION_COOKIE,
  createSessionToken,
  isAuthConfigured,
  sessionCookieOptions,
} from '@/lib/auth';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function POST(request) {
  if (!isAuthConfigured()) {
    return apiError(
      'Painel não configurado. Defina ADMIN_USER, ADMIN_PASSWORD e AUTH_SECRET nas variáveis de ambiente.',
      503,
      'AUTH_NOT_CONFIGURED'
    );
  }

  const limit = rateLimit(`login:${clientIp(request)}`, {
    limit: 8,
    windowMs: 10 * 60 * 1000,
  });

  if (!limit.ok) {
    return NextResponse.json(
      {
        error: `Muitas tentativas. Aguarde ${limit.retryAfter} segundo(s) e tente novamente.`,
        code: 'RATE_LIMITED',
      },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
    );
  }

  const body = await readJson(request);
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!username || !password) {
    return apiError('Informe o usuário e a senha do painel.', 400, 'CREDENTIALS_REQUIRED');
  }

  try {
    const valid = await authenticateAdmin(username, password);
    if (!valid) {
      return apiError(
        'Usuário ou senha incorretos. Verifique e tente novamente.',
        401,
        'INVALID_CREDENTIALS'
      );
    }
  } catch (error) {
    return storeErrorResponse(error);
  }

  const response = NextResponse.json({ ok: true, user: username.toLowerCase() });
  response.cookies.set(
    SESSION_COOKIE,
    createSessionToken(username),
    sessionCookieOptions()
  );
  return response;
}
