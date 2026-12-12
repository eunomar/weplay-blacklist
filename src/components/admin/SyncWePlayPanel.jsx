'use client';

import { useEffect, useRef, useState } from 'react';

import {
  AlertTriangleIcon,
  CheckCircleIcon,
  HistoryIcon,
  InfoIcon,
  RefreshIcon,
  SettingsIcon,
  ShieldIcon,
  SpinnerIcon,
  XIcon,
} from '@/components/icons';
import SyncProxyDialog from '@/components/admin/SyncProxyDialog';
import { formatDateTime } from '@/lib/format';

const STATUS_LABELS = {
  updated: 'Atualizado',
  unchanged: 'Sem mudança',
  skipped: 'Ignorado',
  failed: 'Falha',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function SyncWePlayPanel({ canRun = false }) {
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [delayMs, setDelayMs] = useState('2000');
  const [starting, setStarting] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [settings, setSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  const mountedRef = useRef(true);
  const pollingRef = useRef(false);

  async function pollJob(jobId) {
    if (pollingRef.current) return;
    pollingRef.current = true;

    try {
      while (mountedRef.current) {
        await sleep(1800);

        const response = await fetch('/api/admin/sync', { cache: 'no-store' });

        if (response.status === 401) {
          window.location.href = '/admin/login';
          return;
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Falha ao acompanhar a sincronização.');
        if (!mountedRef.current) return;
        if (!data.job) break;

        setJob(data.job);

        if (data.job.id !== jobId) jobId = data.job.id;
        if (data.job.status !== 'running') break;
      }
    } catch (pollError) {
      if (mountedRef.current) setError(pollError.message || 'Falha de conexão com o servidor.');
    } finally {
      pollingRef.current = false;
    }
  }

  async function fetchJob() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/sync', { cache: 'no-store' });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar o SyncWePlay.');

      setJob(data.job);
      if (data.job?.delayMs !== undefined) setDelayMs(String(data.job.delayMs));

      if (data.job?.status === 'running') pollJob(data.job.id);
    } catch (loadError) {
      setError(loadError.message || 'Falha de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  }

  async function fetchSettings() {
    setSettingsLoading(true);
    setSettingsError('');

    try {
      const response = await fetch('/api/admin/sync/settings', { cache: 'no-store' });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar o proxy.');

      setSettings(data.settings);
    } catch (loadError) {
      setSettingsError(loadError.message || 'Falha ao carregar a configuração do proxy.');
    } finally {
      setSettingsLoading(false);
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    fetchJob();
    fetchSettings();

    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handleStart() {
    if (!settings?.configured) {
      setError('Configure o proxy antes de iniciar a sincronização.');
      setSettingsOpen(true);
      return;
    }

    setStarting(true);
    setError('');

    try {
      const response = await fetch('/api/admin/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delayMs: Number(delayMs) || 0 }),
      });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível iniciar a sincronização.');

      setJob(data.job);
      pollJob(data.job.id);
    } catch (startError) {
      setError(startError.message || 'Falha de conexão com o servidor.');
    } finally {
      setStarting(false);
    }
  }

  async function handleResume() {
    if (!job) return;
    setResuming(true);
    setError('');

    try {
      const response = await fetch(`/api/admin/sync/${job.id}/resume`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível retomar.');

      setJob(data.job);
      pollJob(data.job.id);
    } catch (resumeError) {
      setError(resumeError.message);
    } finally {
      setResuming(false);
    }
  }

  async function handleCancel() {
    if (!job) return;
    setCanceling(true);

    try {
      const response = await fetch(`/api/admin/sync/${job.id}/cancel`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível cancelar.');
      setJob(data.job);
    } catch (cancelError) {
      setError(cancelError.message);
    } finally {
      setCanceling(false);
    }
  }

  const running = job?.status === 'running';
  const progress = job?.total ? Math.min(100, (job.processed / job.total) * 100) : 0;
  const stale =
    running &&
    job?.updatedAt &&
    Date.now() - new Date(job.updatedAt).getTime() > 60_000;

  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="micro-label">Sincronização</span>
          <h1>SyncWePlay</h1>
          <p>Atualize nome e foto de todos os IDs usando a API da WePlay.</p>
        </div>
        <div className="admin-heading__actions">
          <span className={`sync-proxy-badge ${settings?.configured ? 'sync-proxy-badge--ok' : 'sync-proxy-badge--pending'}`}>
            <ShieldIcon size={13} />
            {settingsLoading
              ? 'Carregando proxy…'
              : settings?.configured
                ? 'Proxy configurado'
                : 'Proxy pendente'}
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsIcon size={15} />
            Configurar proxy
          </button>
        </div>
      </div>

      <section className="admin-panel sync-panel">
        <div className="sync-hero">
          <div className="sync-hero__icon">
            <RefreshIcon size={22} />
          </div>
          <div className="sync-hero__copy">
            <strong>Atualização em lote</strong>
            <p>
              As chamadas passam pelo proxy configurado. IDs inválidos ou recusados pela
              WePlay são ignorados e mantêm o nome e a foto atuais. O intervalo entre as
              chamadas reduz o risco de bloqueio.
            </p>
          </div>
          <span className={`sync-status sync-status--${job?.status || 'idle'}`}>
            {running ? 'Em andamento' : job?.status === 'completed' ? 'Concluído' : job?.status === 'cancelled' ? 'Cancelado' : 'Aguardando'}
          </span>
        </div>

        {settingsError && (
          <div className="inline-error" role="alert">
            <AlertTriangleIcon size={17} />
            <span>{settingsError}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={fetchSettings}>
              Tentar novamente
            </button>
          </div>
        )}

        {!settingsLoading && !settings?.configured && (
          <div className="notice notice--demo">
            <InfoIcon size={17} />
            <span>
              Configure o proxy e autorize o IP deste ambiente no provedor antes de iniciar.
            </span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setSettingsOpen(true)}
            >
              Configurar
            </button>
          </div>
        )}

        <div className="sync-controls">
          <div className="field sync-delay">
            <label htmlFor="sync-delay">Intervalo entre chamadas (ms)</label>
            <input
              id="sync-delay"
              className="input"
              type="number"
              min="0"
              max="15000"
              step="100"
              value={delayMs}
              onChange={(event) => setDelayMs(event.target.value)}
              disabled={running || starting}
            />
            <span className="field-hint">
              Recomendado: 2000 ms. Máximo: 15000 ms. Quanto maior, mais lento e mais seguro.
            </span>
          </div>

          <div className="sync-actions">
            {running ? (
              <>
                {stale && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={handleResume}
                    disabled={resuming || !canRun}
                  >
                    {resuming ? <SpinnerIcon size={15} /> : <RefreshIcon size={15} />}
                    Retomar
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={handleCancel}
                  disabled={canceling || !canRun}
                >
                  {canceling ? <SpinnerIcon size={15} /> : <XIcon size={15} />}
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={handleStart}
                disabled={starting || !canRun || loading || settingsLoading || !settings?.configured}
              >
                {starting ? <SpinnerIcon size={15} /> : <RefreshIcon size={15} />}
                Iniciar sincronização
              </button>
            )}
          </div>
        </div>

        {!canRun && (
          <div className="notice notice--demo">
            <InfoIcon size={17} />
            <span>Você pode acompanhar, mas não tem permissão para iniciar ou cancelar.</span>
          </div>
        )}

        {error && (
          <div className="inline-error" role="alert">
            <AlertTriangleIcon size={17} />
            <span>{error}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={fetchJob}>
              Tentar novamente
            </button>
          </div>
        )}

        {loading ? (
          <div className="logs-loading">
            <SpinnerIcon size={20} />
            Carregando sincronizações…
          </div>
        ) : job ? (
          <>
            <div className="sync-progress">
              <div className="sync-progress__head">
                <span>
                  <strong>{job.processed}</strong> de <strong>{job.total}</strong> IDs processados
                </span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="sync-progress__bar">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div className="sync-stats">
              <div className="sync-stat">
                <span className="sync-stat__dot sync-stat__dot--updated" />
                <strong>{job.updated}</strong>
                <span>Atualizados</span>
              </div>
              <div className="sync-stat">
                <span className="sync-stat__dot sync-stat__dot--unchanged" />
                <strong>{job.unchanged}</strong>
                <span>Sem mudança</span>
              </div>
              <div className="sync-stat">
                <span className="sync-stat__dot sync-stat__dot--skipped" />
                <strong>{job.skipped}</strong>
                <span>Ignorados</span>
              </div>
              <div className="sync-stat">
                <span className="sync-stat__dot sync-stat__dot--failed" />
                <strong>{job.failed}</strong>
                <span>Falhas</span>
              </div>
            </div>

            <div className="sync-meta">
              <span>Iniciado por {job.actor}</span>
              <span>{formatDateTime(job.createdAt)}</span>
              {job.finishedAt && <span>Finalizado em {formatDateTime(job.finishedAt)}</span>}
            </div>

            <div className="sync-results">
              <div className="sync-results__head">
                <span className="micro-label">Resultados</span>
                <span>{job.results.length} registro(s) exibido(s)</span>
              </div>

              {job.results.length === 0 ? (
                <div className="details-empty">
                  <HistoryIcon size={18} />
                  Os resultados aparecerão aqui conforme a sincronização avançar.
                </div>
              ) : (
                <div className="sync-result-list">
                  {job.results.map((result, index) => (
                    <div className="sync-result" key={`${result.playerId}-${index}`}>
                      <span className={`sync-result__status sync-result__status--${result.status}`}>
                        {result.status === 'updated' && <CheckCircleIcon size={13} />}
                        {result.status === 'skipped' && <InfoIcon size={13} />}
                        {result.status === 'failed' && <AlertTriangleIcon size={13} />}
                        {STATUS_LABELS[result.status] || result.status}
                      </span>
                      <div className="sync-result__identity">
                        <strong>{result.nickname || '—'}</strong>
                        <span className="mono">ID {result.playerId}</span>
                      </div>
                      <span className="sync-result__message">{result.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="table-empty">
            <span className="table-empty__icon">
              <RefreshIcon size={28} />
            </span>
            <h3>Nenhuma sincronização ainda</h3>
            <p>Defina o intervalo e inicie a primeira atualização em lote.</p>
          </div>
        )}

        <div className="admin-panel__foot">
          <span>Atualização de nome e foto via API da WePlay</span>
          <span className="admin-panel__sync">
            <RefreshIcon size={13} />
            Lotes com intervalo configurável
          </span>
        </div>
      </section>

      {settingsOpen && (
        <SyncProxyDialog
          settings={settings}
          canRun={canRun}
          onClose={() => setSettingsOpen(false)}
          onSaved={(nextSettings) => {
            setSettings(nextSettings);
            setSettingsError('');
          }}
        />
      )}
    </>
  );
}
