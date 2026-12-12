import { requireAdmin } from '@/lib/api-auth';
import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { testProxyConnection } from '@/lib/proxy-client';
import { getProxyConfig } from '@/lib/sync-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request) {
  const auth = await requireAdmin(request, 'sync.run');
  if (auth.error) return auth.error;

  try {
    const proxy = await getProxyConfig();
    if (!proxy) {
      return apiError('Configure o proxy antes de testar.', 400, 'SYNC_PROXY_REQUIRED');
    }

    const ip = await testProxyConnection(proxy);
    return noStoreJson({ ip });
  } catch (error) {
    if (error.message?.startsWith('O proxy') || error.message?.startsWith('Não foi possível')) {
      return apiError(error.message, 502, 'PROXY_TEST_FAILED');
    }
    return storeErrorResponse(error);
  }
}
