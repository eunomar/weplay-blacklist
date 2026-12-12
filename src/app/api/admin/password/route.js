import { NextResponse } from 'next/server';

import {
  getAdminContextFromRequest,
  setPasswordForUser,
  verifyCurrentPasswordForUser,
} from '@/lib/admin-auth';
import { apiError, readJson, storeErrorResponse } from '@/lib/api';
import { hashPassword } from '@/lib/admin-settings';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function POST(request) {
  let context;

  try {
    context = await getAdminContextFromRequest(request);
  } catch (error) {
    return storeErrorResponse(error);
  }

  if (!context) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const limit = rateLimit(`change-password:${clientIp(request)}`, {
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.ok) {
    return apiError(
      `Muitas tentativas. Aguarde ${limit.retryAfter} segundo(s) e tente novamente.`,
      429,
      'RATE_LIMITED'
    );
  }

  const body = await readJson(request);
  const currentPassword =
    typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword || !newPassword) {
    return apiError(
      'Informe a senha atual e a nova senha.',
      400,
      'PASSWORD_FIELDS_REQUIRED'
    );
  }

  if (newPassword.length < 10) {
    return apiError(
      'A nova senha deve ter pelo menos 10 caracteres.',
      400,
      'PASSWORD_TOO_SHORT'
    );
  }

  if (newPassword.length > 128) {
    return apiError('A nova senha deve ter no máximo 128 caracteres.', 400, 'PASSWORD_TOO_LONG');
  }

  if (newPassword === currentPassword) {
    return apiError('A nova senha deve ser diferente da senha atual.', 400, 'PASSWORD_UNCHANGED');
  }

  try {
    const currentIsValid = await verifyCurrentPasswordForUser(
      context.username,
      currentPassword
    );
    if (!currentIsValid) {
      return apiError('Senha atual incorreta.', 401, 'INVALID_CURRENT_PASSWORD');
    }

    const passwordHash = await hashPassword(newPassword);
    await setPasswordForUser(context.username, passwordHash);

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, '', {
      ...sessionCookieOptions(),
      maxAge: 0,
    });

    return response;
  } catch (error) {
    return storeErrorResponse(error);
  }
}
