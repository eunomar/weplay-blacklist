import { requireAdmin } from '@/lib/api-auth';
import { noStoreJson, storeErrorResponse } from '@/lib/api';
import { listAuditLogs } from '@/lib/audit-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(request) {
  const auth = await requireAdmin(request, 'logs.view');
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const limit = searchParams.get('limit') || '100';

  try {
    const logs = await listAuditLogs(limit);
    return noStoreJson({ logs });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
