import { after } from 'next/server';

import { requireAdmin } from '@/lib/api-auth';
import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { getSyncJob, toPublicSyncJob } from '@/lib/sync-store';
import { triggerSyncWorker } from '@/lib/sync-worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function POST(request, { params }) {
  const auth = await requireAdmin(request, 'sync.run');
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const job = await getSyncJob(id);
    if (!job) return apiError('Sincronização não encontrada.', 404, 'SYNC_NOT_FOUND');

    if (job.status === 'running') {
      after(async () => {
        await triggerSyncWorker(id, job.baseUrl);
      });
    }

    return noStoreJson({ job: toPublicSyncJob(job) });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
