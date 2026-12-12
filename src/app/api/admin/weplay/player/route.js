import { requireAnyPermission } from '@/lib/api-auth';
import { apiError, noStoreJson, readJson } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { lookupWeplayPlayer, WeplayError } from '@/lib/weplay';
import { validatePlayerIdInput } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request) {
  const auth = await requireAnyPermission(request, [
    'blacklist.view',
    'blacklist.create',
    'blacklist.edit',
  ]);
  if (auth.error) return auth.error;

  const limit = rateLimit(`weplay:${clientIp(request)}`, {
    limit: 40,
    windowMs: 60 * 1000,
  });

  if (!limit.ok) {
    return apiError(
      `Muitas consultas em sequência. Aguarde ${limit.retryAfter} segundo(s).`,
      429,
      'RATE_LIMITED'
    );
  }

  const body = await readJson(request);
  const idCheck = validatePlayerIdInput(body?.id);
  if (!idCheck.ok) return apiError(idCheck.error, 400, 'INVALID_PLAYER_ID');

  try {
    const player = await lookupWeplayPlayer(idCheck.value, { fresh: body?.fresh === true });
    return noStoreJson({ player });
  } catch (error) {
    if (error instanceof WeplayError) {
      return apiError(error.message, error.status, error.code);
    }

    console.error('[weplay] erro inesperado:', error);
    return apiError('Não foi possível consultar a WePlay agora.', 502, 'WEPLAY_ERROR');
  }
}
