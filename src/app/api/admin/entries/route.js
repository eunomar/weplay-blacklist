import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { recordAudit } from '@/lib/audit-store';
import { getSessionFromRequest } from '@/lib/auth';
import { CATEGORY_VALUES, SEVERITY_VALUES } from '@/lib/constants';
import { getEvidenceImagesMetadata } from '@/lib/evidence-store';
import { lookupWeplayPlayer, WeplayError } from '@/lib/weplay';
import {
  createEntry,
  findActiveByPlayerId,
  getStats,
  isDemoMode,
  listEntries,
} from '@/lib/store';
import {
  validateEntryFields,
  validateEvidenceImageIds,
  validateManualPlayer,
  validatePlayerIdInput,
} from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request) {
  if (!getSessionFromRequest(request)) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').slice(0, 120);
  const category = searchParams.get('category') || '';
  const severity = searchParams.get('severity') || '';

  if (category && !CATEGORY_VALUES.has(category)) {
    return apiError('Categoria inválida.', 400, 'INVALID_CATEGORY');
  }

  if (severity && !SEVERITY_VALUES.has(severity)) {
    return apiError('Gravidade inválida.', 400, 'INVALID_SEVERITY');
  }

  try {
    const [list, stats] = await Promise.all([
      listEntries({ query, category, severity, limit: 100 }),
      getStats(),
    ]);

    return noStoreJson({
      entries: list.entries,
      total: list.total,
      stats,
      demoMode: isDemoMode(),
    });
  } catch (error) {
    return storeErrorResponse(error);
  }
}

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const body = await readJson(request);
  if (!body) return apiError('Dados inválidos.', 400, 'INVALID_BODY');

  const idCheck = validatePlayerIdInput(body.playerId);
  if (!idCheck.ok) return apiError(idCheck.error, 400, 'INVALID_PLAYER_ID');

  const fields = validateEntryFields(body);
  if (!fields.ok) return apiError(fields.error, 400, 'INVALID_FIELDS');

  const imageIds = validateEvidenceImageIds(body.evidenceImageIds);
  if (!imageIds.ok) return apiError(imageIds.error, 400, 'INVALID_EVIDENCE_IMAGES');

  try {
    const existing = await findActiveByPlayerId(idCheck.value);
    if (existing) {
      return apiError(
        `O ID ${idCheck.value} já está na blacklist (${existing.caseCode}).`,
        409,
        'DUPLICATE_ENTRY',
        { entryId: existing.id }
      );
    }

    let player;

    if (body.manual === true) {
      const manual = validateManualPlayer(body);
      if (!manual.ok) return apiError(manual.error, 400, 'INVALID_MANUAL_PLAYER');

      player = {
        playerId: idCheck.value,
        nickname: manual.value.nickname,
        avatar: manual.value.avatar,
      };
    } else {
      player = await lookupWeplayPlayer(idCheck.value, { fresh: Boolean(body.fresh) });
    }

    const evidenceImages = await getEvidenceImagesMetadata(imageIds.value);

    const entry = await createEntry({
      playerId: player.playerId,
      nickname: player.nickname,
      avatar: player.avatar,
      evidenceImages,
      ...fields.value,
    });

    await recordAudit({
      action: 'created',
      actor: session.sub || 'admin',
      entry,
    });

    return noStoreJson({ entry }, 201);
  } catch (error) {
    if (error instanceof WeplayError) {
      return apiError(error.message, error.status, error.code);
    }
    return storeErrorResponse(error);
  }
}
