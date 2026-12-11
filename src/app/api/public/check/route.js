import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { findActiveByPlayerId, toPublicEntry } from '@/lib/store';
import { validatePlayerIdInput } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const limit = rateLimit(`check:${clientIp(request)}`, {
    limit: 60,
    windowMs: 60 * 1000,
  });

  if (!limit.ok) {
    return apiError(
      `Muitas consultas em sequência. Aguarde ${limit.retryAfter} segundo(s).`,
      429,
      'RATE_LIMITED'
    );
  }

  const { searchParams } = new URL(request.url);
  const idCheck = validatePlayerIdInput(searchParams.get('id'));

  if (!idCheck.ok) return apiError(idCheck.error, 400, 'INVALID_PLAYER_ID');

  try {
    const entry = await findActiveByPlayerId(idCheck.value);

    return noStoreJson({
      found: Boolean(entry),
      query: idCheck.value,
      player: entry ? toPublicEntry(entry) : null,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
