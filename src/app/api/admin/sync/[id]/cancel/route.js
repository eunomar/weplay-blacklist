import { requireAdmin } from '@/lib/api-auth';
import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { cancelSyncJob, toPublicSyncJob } from '@/lib/sync-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function POST(request, { params }) {
  const auth = await requireAdmin(request, 'sync.run');
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const job = await cancelSyncJob(id);
    if (!job) return apiError('Sincronização não encontrada.', 404, 'SYNC_NOT_FOUND');
    return noStoreJson({ job: toPublicSyncJob(job) });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
