import { requireOwner } from '@/lib/api-auth';
import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { hashPassword } from '@/lib/admin-settings';
import { deleteAdminUser, getAdminUser, updateAdminUser } from '@/lib/admin-users';
import { getOwnerUsername } from '@/lib/auth';
import { sanitizePermissions } from '@/lib/permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function PATCH(request, { params }) {
  const auth = await requireOwner(request);
  if (auth.error) return auth.error;

  const { username: rawUsername } = await params;
  const username = String(rawUsername || '').toLowerCase();

  if (username === getOwnerUsername()) {
    return apiError(
      'O administrador geral deve ser alterado pelas variáveis de ambiente.',
      400,
      'OWNER_PROTECTED'
    );
  }

  const body = await readJson(request);
  if (!body) return apiError('Dados inválidos.', 400, 'INVALID_BODY');

  try {
    const existing = await getAdminUser(username);
    if (!existing) return apiError('Administrador não encontrado.', 404, 'USER_NOT_FOUND');

    const patch = {};

    if (Object.prototype.hasOwnProperty.call(body, 'name')) {
      const name = String(body.name || '').trim().slice(0, 60);
      if (name.length < 2) return apiError('Informe o nome do administrador.', 400, 'INVALID_NAME');
      patch.name = name;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'permissions')) {
      const permissions = sanitizePermissions(body.permissions);
      if (!permissions.length) {
        return apiError('Selecione ao menos uma permissão.', 400, 'PERMISSIONS_REQUIRED');
      }
      patch.permissions = permissions;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'active')) {
      patch.active = body.active !== false;
    }

    if (body.password) {
      const password = String(body.password);
      if (password.length < 10 || password.length > 128) {
        return apiError('A senha deve ter entre 10 e 128 caracteres.', 400, 'INVALID_PASSWORD');
      }
      patch.passwordHash = await hashPassword(password);
    }

    const user = await updateAdminUser(username, patch);
    if (!user) return apiError('Administrador não encontrado.', 404, 'USER_NOT_FOUND');

    return noStoreJson({ user });
  } catch (error) {
    return storeErrorResponse(error);
  }
}

export async function DELETE(request, { params }) {
  const auth = await requireOwner(request);
  if (auth.error) return auth.error;

  const { username: rawUsername } = await params;
  const username = String(rawUsername || '').toLowerCase();

  if (username === getOwnerUsername()) {
    return apiError('O administrador geral não pode ser removido.', 400, 'OWNER_PROTECTED');
  }

  try {
    const removed = await deleteAdminUser(username);
    if (!removed) return apiError('Administrador não encontrado.', 404, 'USER_NOT_FOUND');
    return noStoreJson({ ok: true });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
