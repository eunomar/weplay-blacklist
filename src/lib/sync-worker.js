import { createHmac, timingSafeEqual } from 'node:crypto';

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET_NOT_CONFIGURED');
  return secret;
}

export function createSyncWorkerToken(jobId) {
  return createHmac('sha256', getSecret())
    .update(`sync-worker:${jobId}`)
    .digest('base64url');
}

export function verifySyncWorkerToken(jobId, token) {
  if (!jobId || !token) return false;

  try {
    const expected = createSyncWorkerToken(jobId);
    const providedBuffer = Buffer.from(String(token), 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');

    if (providedBuffer.length !== expectedBuffer.length) return false;
    return timingSafeEqual(providedBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

export function getSyncWorkerUrl(jobId, baseUrl) {
  const configured = baseUrl || process.env.SYNC_BASE_URL;
  const vercelUrl = process.env.VERCEL_URL;
  const base = configured
    ? configured.replace(/\/+$/, '')
    : vercelUrl
      ? `https://${vercelUrl}`
      : `http://127.0.0.1:${process.env.PORT || 3000}`;

  return `${base}/api/internal/sync/${encodeURIComponent(jobId)}/run`;
}

/**
 * Dispara o próximo lote. É chamado pelo start e pelo worker, sempre no
 * servidor. Assim a sincronização não depende da página aberta.
 */
export function triggerSyncWorker(jobId, baseUrl) {
  const token = createSyncWorkerToken(jobId);

  return fetch(getSyncWorkerUrl(jobId, baseUrl), {
    method: 'POST',
    headers: { 'x-sync-worker-token': token },
    cache: 'no-store',
  }).catch((error) => {
    console.error('[sync] falha ao acionar o worker:', error.message);
  });
}
