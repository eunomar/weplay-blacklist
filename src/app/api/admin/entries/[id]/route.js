import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { recordAudit } from '@/lib/audit-store';
import { getSessionFromRequest } from '@/lib/auth';
import { getEvidenceImagesMetadata, removeEvidenceImages } from '@/lib/evidence-store';
import { lookupWeplayPlayer, WeplayError } from '@/lib/weplay';
import { getEntryById, removeEntry, updateEntry } from '@/lib/store';
import {
  validateEntryFields,
  validateEvidenceImageIds,
} from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const EDITABLE_KEYS = ['reason', 'category', 'severity', 'evidenceUrl', 'notes'];
const AUDIT_TEXT_LIMIT = 300;

function auditText(value) {
  return String(value ?? '').slice(0, AUDIT_TEXT_LIMIT);
}

function addTextChange(changes, key, from, to) {
  if (String(from ?? '') !== String(to ?? '')) {
    changes[key] = { from: auditText(from), to: auditText(to) };
  }
}

export async function PATCH(request, { params }) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { id } = await params;
  const body = await readJson(request);
  if (!body) return apiError('Dados inválidos.', 400, 'INVALID_BODY');

  const hasEditableFields = EDITABLE_KEYS.some((key) =>
    Object.prototype.hasOwnProperty.call(body, key)
  );
  const hasEvidenceImages = Object.prototype.hasOwnProperty.call(body, 'evidenceImageIds');
  const refreshPlayer = body.refreshPlayer === true;

  if (!hasEditableFields && !hasEvidenceImages && !refreshPlayer) {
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

    if (hasEvidenceImages) {
      const imageIds = validateEvidenceImageIds(body.evidenceImageIds);
      if (!imageIds.ok) return apiError(imageIds.error, 400, 'INVALID_EVIDENCE_IMAGES');

      patch.evidenceImages = imageIds.value.length
        ? await getEvidenceImagesMetadata(imageIds.value)
        : [];
    }

    if (refreshPlayer) {
      const player = await lookupWeplayPlayer(entry.playerId, { fresh: true });
      patch.nickname = player.nickname;
      patch.avatar = player.avatar;
    }

    const updated = await updateEntry(id, patch);
    if (!updated) return apiError('Registro não encontrado.', 404, 'ENTRY_NOT_FOUND');

    if (hasEvidenceImages) {
      const previousIds = (entry.evidenceImages || []).map((image) => image.id);
      const currentIds = new Set((patch.evidenceImages || []).map((image) => image.id));
      const removedIds = previousIds.filter((imageId) => !currentIds.has(imageId));

      if (removedIds.length) {
        try {
          await removeEvidenceImages(removedIds);
        } catch (cleanupError) {
          console.error('[evidence] falha ao remover imagens antigas:', cleanupError.message);
        }
      }
    }

    const changes = {};
    addTextChange(changes, 'reason', entry.reason, updated.reason);
    addTextChange(changes, 'category', entry.category, updated.category);
    addTextChange(changes, 'severity', entry.severity, updated.severity);
    addTextChange(changes, 'notes', entry.notes, updated.notes);

    if (refreshPlayer) {
      addTextChange(changes, 'nickname', entry.nickname, updated.nickname);
      addTextChange(changes, 'avatar', entry.avatar, updated.avatar);
    }

    if (hasEvidenceImages) {
      const previousIds = (entry.evidenceImages || [])
        .map((image) => image.id)
        .sort()
        .join(',');
      const currentIds = (updated.evidenceImages || [])
        .map((image) => image.id)
        .sort()
        .join(',');

      if (previousIds !== currentIds) {
        changes.evidenceImages = {
          from: (entry.evidenceImages || []).length,
          to: (updated.evidenceImages || []).length,
        };
      }
    }

    if (Object.keys(changes).length) {
      await recordAudit({
        action: 'updated',
        actor: session.sub || 'admin',
        entry: updated,
        changes,
      });
    }

    return noStoreJson({ entry: updated });
  } catch (error) {
    if (error instanceof WeplayError) {
      return apiError(error.message, error.status, error.code);
    }
    return storeErrorResponse(error);
  }
}

export async function DELETE(request, { params }) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { id } = await params;

  try {
    const entry = await getEntryById(id);
    if (!entry) return apiError('Registro não encontrado.', 404, 'ENTRY_NOT_FOUND');

    const removed = await removeEntry(id);
    if (!removed) return apiError('Registro não encontrado.', 404, 'ENTRY_NOT_FOUND');

    try {
      await removeEvidenceImages(
        (entry.evidenceImages || []).map((image) => image.id)
      );
    } catch (cleanupError) {
      console.error('[evidence] falha ao remover imagens do registro:', cleanupError.message);
    }

    await recordAudit({
      action: 'deleted',
      actor: session.sub || 'admin',
      entry,
    });

    return noStoreJson({ ok: true });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
