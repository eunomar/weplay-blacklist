import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { listAuditLogs } from '@/lib/audit-store';
import { getSessionFromRequest } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(request) {
  if (!getSessionFromRequest(request)) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { searchParams } = new URL(request.url);
  const limit = searchParams.get('limit') || '100';

  try {
    const logs = await listAuditLogs(limit);
    return noStoreJson({ logs });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
