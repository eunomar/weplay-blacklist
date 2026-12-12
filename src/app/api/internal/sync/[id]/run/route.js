import { after } from 'next/server';

import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { processSyncBatch } from '@/lib/sync-service';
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
    const job = await processSyncBatch(id);
    if (!job) return apiError('Sincronização não encontrada.', 404, 'SYNC_NOT_FOUND');

    if (job.status === 'running') {
      after(async () => {
        await triggerSyncWorker(id);
      });
    }

    return noStoreJson({ job });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
