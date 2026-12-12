import { requireAdmin } from '@/lib/api-auth';
import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { getPublicSyncSettings, saveSyncSettings } from '@/lib/sync-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(request) {
  const auth = await requireAdmin(request, 'sync.view');
  if (auth.error) return auth.error;

  try {
    return noStoreJson({ settings: await getPublicSyncSettings() });
  } catch (error) {
    return storeErrorResponse(error);
  }
}

export async function PATCH(request) {
  const auth = await requireAdmin(request, 'sync.run');
  if (auth.error) return auth.error;

  const body = await readJson(request);
  if (!body) return apiError('Dados inválidos.', 400, 'INVALID_BODY');

  const host = String(body.host || '').trim();
  const port = Number(body.port);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');

  if (!host || host.length > 255 || !/^[a-zA-Z0-9.:[\]-]+$/.test(host)) {
    return apiError('Informe um host/IP válido do proxy, sem http:// ou caminho.', 400, 'INVALID_PROXY_HOST');
  }

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    return apiError('A porta do proxy deve estar entre 1 e 65535.', 400, 'INVALID_PROXY_PORT');
  }

  if (username.length > 128) {
    return apiError('Usuário do proxy muito longo.', 400, 'INVALID_PROXY_USER');
  }

  if (password.length > 300) {
    return apiError('Senha do proxy muito longa.', 400, 'INVALID_PROXY_PASSWORD');
  }

  try {
    const settings = await saveSyncSettings(
      { host, port, username, password },
      auth.user.username
    );

    return noStoreJson({ settings });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
