import { getAdminContextFromRequest } from '@/lib/admin-auth';
import { apiError, storeErrorResponse } from '@/lib/api';
import { hasPermission, isOwner } from '@/lib/permissions';

export async function requireAdmin(request, permission = null) {
  try {
    const user = await getAdminContextFromRequest(request);

    if (!user) {
      return {
        error: apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED'),
      };
    }

    if (permission && !hasPermission(user, permission)) {
      return {
        error: apiError(
          'Sua conta não tem permissão para esta ação.',
          403,
          'FORBIDDEN'
        ),
      };
    }

    return { user };
  } catch (error) {
    return { error: storeErrorResponse(error) };
  }
}

export async function requireAnyPermission(request, permissions) {
  const result = await requireAdmin(request);
  if (result.error) return result;

  if (!permissions.some((permission) => hasPermission(result.user, permission))) {
    return {
      error: apiError('Sua conta não tem permissão para esta ação.', 403, 'FORBIDDEN'),
    };
  }

  return result;
}

export async function requireOwner(request) {
  const result = await requireAdmin(request);
  if (result.error) return result;

  if (!isOwner(result.user)) {
    return {
      error: apiError(
        'Apenas o administrador geral pode gerenciar administradores.',
        403,
        'OWNER_ONLY'
      ),
    };
  }

  return result;
}
