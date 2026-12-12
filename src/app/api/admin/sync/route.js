import { after } from 'next/server';

import { requireAdmin } from '@/lib/api-auth';
import { apiError, noStoreJson, readJson, storeErrorResponse } from '@/lib/api';
import { listAllEntriesForSync } from '@/lib/store';
import { getProxyConfig } from '@/lib/sync-settings';
import {
  createSyncJob,
  getLatestSyncJob,
  toPublicSyncJob,
} from '@/lib/sync-store';
import { triggerSyncWorker } from '@/lib/sync-worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request) {
  const auth = await requireAdmin(request, 'sync.view');
  if (auth.error) return auth.error;

  try {
    return noStoreJson({ job: toPublicSyncJob(await getLatestSyncJob()) });
  } catch (error) {
    return storeErrorResponse(error);
  }
}

export async function POST(request) {
  const auth = await requireAdmin(request, 'sync.run');
  if (auth.error) return auth.error;

  const body = await readJson(request);
  const delayMs = Math.min(Math.max(Number(body?.delayMs) || 0, 0), 15_000);

  try {
    const proxy = await getProxyConfig();
    if (!proxy) {
      return apiError(
        'Configure o proxy no SyncWePlay antes de iniciar a sincronização.',
        400,
        'SYNC_PROXY_REQUIRED'
      );
    }

    const entries = await listAllEntriesForSync();

    if (!entries.length) {
      return apiError('Não há IDs na blacklist para sincronizar.', 400, 'EMPTY_BLACKLIST');
    }

    const job = await createSyncJob({
      entryIds: entries.map((entry) => entry.id),
      delayMs,
      actor: auth.user.username,
      baseUrl: new URL(request.url).origin,
    });

    // O primeiro lote é disparado no servidor, depois que a resposta sai.
    // A página pode ser fechada que o worker continua até o fim.
    after(async () => {
      await triggerSyncWorker(job.id, job.baseUrl);
    });

    return noStoreJson({ job: toPublicSyncJob(job) }, 201);
  } catch (error) {
    return storeErrorResponse(error);
  }
}
