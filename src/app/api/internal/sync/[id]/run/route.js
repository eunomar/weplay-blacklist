import { after } from 'next/server';

import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { processSyncBatch } from '@/lib/sync-service';
import { getSyncJob } from '@/lib/sync-store';
import {
  triggerSyncWorker,
  verifySyncWorkerToken,
} from '@/lib/sync-worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request, { params }) {
  const { id } = await params;
  const token = request.headers.get('x-sync-worker-token') || '';

  if (!verifySyncWorkerToken(id, token)) {
    return apiError('Worker não autorizado.', 401, 'WORKER_UNAUTHORIZED');
  }

  try {
    const stored = await getSyncJob(id);
    if (!stored) return apiError('Sincronização não encontrada.', 404, 'SYNC_NOT_FOUND');

    const baseUrl = stored.baseUrl || new URL(request.url).origin;
    const job = await processSyncBatch(id);
    if (!job) return apiError('Sincronização não encontrada.', 404, 'SYNC_NOT_FOUND');

    if (job.status === 'running') {
      after(async () => {
        await triggerSyncWorker(id, baseUrl);
      });
    }

    return noStoreJson({ job });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
