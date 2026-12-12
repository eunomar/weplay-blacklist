import { requireOwner } from '@/lib/api-auth';
import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { hashPassword } from '@/lib/admin-settings';
import { createAdminUser, listAdminUsers } from '@/lib/admin-users';
import { getOwnerUsername, isAuthConfigured } from '@/lib/auth';
import { sanitizePermissions } from '@/lib/permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

export async function GET(request) {
  const auth = await requireOwner(request);
  if (auth.error) return auth.error;

  try {
    return noStoreJson({ users: await listAdminUsers() });
  } catch (error) {
    return storeErrorResponse(error);
  }
}

export async function POST(request) {
  const auth = await requireOwner(request);
  if (auth.error) return auth.error;

  if (!isAuthConfigured()) {
    return apiError('Painel não configurado.', 503, 'AUTH_NOT_CONFIGURED');
  }

  const body = await readJson(request);
  if (!body) return apiError('Dados inválidos.', 400, 'INVALID_BODY');

  const username = String(body.username || '').trim().toLowerCase();
  const name = String(body.name || '').trim().slice(0, 60);
  const password = String(body.password || '');

  if (!USERNAME_PATTERN.test(username)) {
    return apiError(
      'Login inválido. Use 3 a 32 caracteres: letras minúsculas, números, ponto, hífen ou underline.',
      400,
      'INVALID_USERNAME'
    );
  }

  if (username === getOwnerUsername()) {
    return apiError('Esse login já pertence ao administrador geral.', 409, 'OWNER_USERNAME');
  }

  if (name.length < 2) {
    return apiError('Informe o nome do administrador.', 400, 'INVALID_NAME');
  }

  if (password.length < 10 || password.length > 128) {
    return apiError('A senha deve ter entre 10 e 128 caracteres.', 400, 'INVALID_PASSWORD');
  }

  const permissions = sanitizePermissions(body.permissions);
  if (!permissions.length) {
    return apiError('Selecione ao menos uma permissão.', 400, 'PERMISSIONS_REQUIRED');
  }

  try {
    const user = await createAdminUser({
      username,
      name,
      passwordHash: await hashPassword(password),
      permissions,
      active: body.active !== false,
      createdBy: auth.user.username,
    });

    return noStoreJson({ user }, 201);
  } catch (error) {
    return storeErrorResponse(error);
  }
}
