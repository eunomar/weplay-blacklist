import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getRecentPublic, getStats } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const limit = rateLimit(`recent:${clientIp(request)}`, {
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

  try {
    const [recent, stats] = await Promise.all([getRecentPublic(6), getStats()]);
    return noStoreJson({ recent, stats });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
