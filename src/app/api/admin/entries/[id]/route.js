import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { getSessionFromRequest } from '@/lib/auth';
import { lookupWeplayPlayer, WeplayError } from '@/lib/weplay';
import { getEntryById, removeEntry, updateEntry } from '@/lib/store';
import { validateEntryFields } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EDITABLE_KEYS = ['reason', 'category', 'severity', 'evidenceUrl', 'notes'];

export async function PATCH(request, { params }) {
  if (!getSessionFromRequest(request)) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { id } = await params;
  const body = await readJson(request);
  if (!body) return apiError('Dados inválidos.', 400, 'INVALID_BODY');

  const hasEditableFields = EDITABLE_KEYS.some((key) =>
    Object.prototype.hasOwnProperty.call(body, key)
  );
  const refreshPlayer = body.refreshPlayer === true;

  if (!hasEditableFields && !refreshPlayer) {
    return apiError('Nenhum campo para atualizar.', 400, 'NOTHING_TO_UPDATE');
  }

  try {
    const entry = await getEntryById(id);
    if (!entry) return apiError('Registro não encontrado.', 404, 'ENTRY_NOT_FOUND');

    const patch = {};

    if (hasEditableFields) {
      const fields = validateEntryFields(body, { partial: true });
      if (!fields.ok) return apiError(fields.error, 400, 'INVALID_FIELDS');
      Object.assign(patch, fields.value);
    }

    if (refreshPlayer) {
      const player = await lookupWeplayPlayer(entry.playerId, { fresh: true });
      patch.nickname = player.nickname;
      patch.avatar = player.avatar;
    }

    const updated = await updateEntry(id, patch);
    if (!updated) return apiError('Registro não encontrado.', 404, 'ENTRY_NOT_FOUND');

    return noStoreJson({ entry: updated });
  } catch (error) {
    if (error instanceof WeplayError) {
      return apiError(error.message, error.status, error.code);
    }
    return storeErrorResponse(error);
  }
}

export async function DELETE(request, { params }) {
  if (!getSessionFromRequest(request)) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { id } = await params;

  try {
    const removed = await removeEntry(id);
    if (!removed) return apiError('Registro não encontrado.', 404, 'ENTRY_NOT_FOUND');
    return noStoreJson({ ok: true });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
