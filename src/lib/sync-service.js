import { getEntryById, updateEntry } from '@/lib/store';
import { StoreError } from '@/lib/store-error';
import { getSyncJob, toPublicSyncJob, updateSyncJob } from '@/lib/sync-store';
import { getProxyConfig } from '@/lib/sync-settings';
import { lookupWeplayPlayer, WeplayError } from '@/lib/weplay';

const MAX_DELAY_MS = 15_000;
const BATCH_BUDGET_MS = 18_000;
const MAX_RESULTS = 100;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampDelay(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(Math.max(Math.round(parsed), 0), MAX_DELAY_MS);
}

function calculateBatchSize(delayMs) {
  const perEntry = Math.max(delayMs + 4_000, 4_000);
  return Math.max(1, Math.min(5, Math.floor(BATCH_BUDGET_MS / perEntry)));
}

export async function processSyncBatch(jobId) {
  const job = await getSyncJob(jobId);
  if (!job) {
    throw new StoreError('SYNC_NOT_FOUND', 404, 'Sincronização não encontrada.');
  }

  if (job.status !== 'running') {
    return toPublicSyncJob(job);
  }

  const delayMs = clampDelay(job.delayMs);
  const batchSize = calculateBatchSize(delayMs);
  const entryIds = job.entryIds;
  const proxy = await getProxyConfig();

  if (!proxy) {
    throw new StoreError(
      'SYNC_PROXY_REQUIRED',
      400,
      'Configure o proxy no SyncWePlay antes de iniciar a sincronização.'
    );
  }

  let processed = job.processed;
  let updated = job.updated;
  let unchanged = job.unchanged;
  let skipped = job.skipped;
  let failed = job.failed;
  let results = Array.isArray(job.results) ? [...job.results] : [];

  for (let index = 0; index < batchSize && processed < job.total; index += 1) {
    const current = await getSyncJob(jobId);
    if (!current || current.status !== 'running') {
      return toPublicSyncJob(current);
    }

    const entry = await getEntryById(entryIds[processed]);
    let resultStatus = 'skipped';
    let message = 'Registro não encontrado na blacklist.';
    let resultNickname = entry?.nickname || '';

    if (entry) {
      try {
        const player = await lookupWeplayPlayer(entry.playerId, {
          fresh: true,
          proxy,
        });
        const nickname = player.nickname || entry.nickname;
        const avatar = player.avatar || entry.avatar;

        if (nickname !== entry.nickname || avatar !== (entry.avatar || '')) {
          await updateEntry(entry.id, { nickname, avatar });
          updated += 1;
          resultStatus = 'updated';
          message = 'Nome/foto atualizados.';
        } else {
          unchanged += 1;
          resultStatus = 'unchanged';
          message = 'Perfil sem alterações.';
        }

        resultNickname = nickname;
      } catch (error) {
        if (error instanceof WeplayError) {
          skipped += 1;
          resultStatus = 'skipped';
          message = error.message;
        } else {
          failed += 1;
          resultStatus = 'failed';
          message = 'Falha inesperada ao atualizar este ID.';
          console.error('[sync] erro ao atualizar', entry.playerId, error.message);
        }
      }
    } else {
      skipped += 1;
    }

    processed += 1;
    results = [
      {
        playerId: entry?.playerId || entryIds[processed - 1],
        nickname: resultNickname,
        status: resultStatus,
        message,
      },
      ...results,
    ].slice(0, MAX_RESULTS);

    const done = processed >= job.total;

    await updateSyncJob(jobId, {
      processed,
      updated,
      unchanged,
      skipped,
      failed,
      results,
      status: done ? 'completed' : 'running',
      finishedAt: done ? new Date().toISOString() : null,
    });

    if (done) break;

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  return toPublicSyncJob(await getSyncJob(jobId));
}
