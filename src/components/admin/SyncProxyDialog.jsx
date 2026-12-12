'use client';

import { useEffect, useState } from 'react';

import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CopyIcon,
  InfoIcon,
  SettingsIcon,
  ShieldIcon,
  SpinnerIcon,
  XIcon,
} from '@/components/icons';

export default function SyncProxyDialog({ settings, canRun, onClose, onSaved }) {
  const [host, setHost] = useState(settings?.proxyHost || '');
  const [port, setPort] = useState(settings?.proxyPort ? String(settings.proxyPort) : '');
  const [username, setUsername] = useState(settings?.proxyUsername || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [testIp, setTestIp] = useState('');
  const [testError, setTestError] = useState('');
  const [egressIp, setEgressIp] = useState('');
  const [egressEnvironment, setEgressEnvironment] = useState('');
  const [egressLoading, setEgressLoading] = useState(true);
  const [egressError, setEgressError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setHost(settings.proxyHost || '');
    setPort(settings.proxyPort ? String(settings.proxyPort) : '');
    setUsername(settings.proxyUsername || '');
  }, [settings]);

  useEffect(() => {
    async function loadEgress() {
      try {
        const response = await fetch('/api/admin/sync/egress-ip', { cache: 'no-store' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Não foi possível obter o IP.');

        setEgressIp(data.ip);
        setEgressEnvironment(data.environment);
      } catch (loadError) {
        setEgressError(loadError.message || 'Falha ao descobrir o IP do ambiente.');
      } finally {
        setEgressLoading(false);
      }
    }

    loadEgress();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  async function copyEgressIp() {
    if (!egressIp) return;

    try {
      await navigator.clipboard.writeText(egressIp);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Não foi possível copiar o IP automaticamente.');
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setTestIp('');
    setTestError('');

    try {
      const response = await fetch('/api/admin/sync/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host,
          port: Number(port),
          username,
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível salvar o proxy.');

      setPassword('');
      onSaved(data.settings);
    } catch (saveError) {
      setError(saveError.message || 'Falha de conexão com o servidor.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestError('');
    setTestIp('');

    try {
      const response = await fetch('/api/admin/sync/test-proxy', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'O teste do proxy falhou.');

      setTestIp(data.ip);
    } catch (testFailure) {
      setTestError(testFailure.message || 'O teste do proxy falhou.');
    } finally {
      setTesting(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form className="user-form-card proxy-form-card" onSubmit={handleSave}>
        <header className="user-form-card__head">
          <div>
            <span className="micro-label">Proteção de rede</span>
            <h2>Configurar proxy</h2>
            <p>O SyncWePlay usará este proxy para consultar a WePlay.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <XIcon size={18} />
          </button>
        </header>

        <div className="user-form-card__body">
          <div className="proxy-egress">
            <div className="proxy-egress__head">
              <span className="micro-label">IP original deste ambiente</span>
              {egressEnvironment && (
                <span className="proxy-env-badge">
                  {egressEnvironment === 'vercel' ? 'Vercel' : 'Local'}
                </span>
              )}
            </div>

            {egressLoading ? (
              <div className="proxy-egress__loading">
                <SpinnerIcon size={16} />
                Descobrindo IP…
              </div>
            ) : egressError ? (
              <div className="inline-error">
                <AlertTriangleIcon size={16} />
                <span>{egressError}</span>
              </div>
            ) : (
              <>
                <div className="proxy-egress__value">
                  <code>{egressIp}</code>
                  <button type="button" className="icon-btn" onClick={copyEgressIp} title="Copiar IP">
                    {copied ? <CheckCircleIcon size={16} /> : <CopyIcon size={16} />}
                  </button>
                </div>
                <p>
                  Cadastre este IP como autorizado no painel do provedor de proxy. No ambiente
                  local ele é o IP da sua internet; na Vercel o IP de saída pode mudar.
                </p>
              </>
            )}
          </div>

          <div className="proxy-grid">
            <div className="field proxy-grid__host">
              <label htmlFor="proxy-host">IP ou host do proxy</label>
              <input
                id="proxy-host"
                className="input"
                value={host}
                onChange={(event) => setHost(event.target.value)}
                placeholder="82.108.110.189"
                maxLength={255}
                required
                disabled={!canRun}
              />
            </div>

            <div className="field proxy-grid__port">
              <label htmlFor="proxy-port">Porta</label>
              <input
                id="proxy-port"
                className="input"
                type="number"
                value={port}
                onChange={(event) => setPort(event.target.value)}
                placeholder="13448"
                min="1"
                max="65535"
                required
                disabled={!canRun}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="proxy-username">Usuário do proxy</label>
            <input
              id="proxy-username"
              className="input"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Opcional se o proxy usar apenas IP"
              maxLength={128}
              autoComplete="off"
              disabled={!canRun}
            />
          </div>

          <div className="field">
            <label htmlFor="proxy-password">Senha do proxy</label>
            <input
              id="proxy-password"
              className="input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                settings?.hasPassword
                  ? 'Deixe em branco para manter a senha atual'
                  : 'Senha do proxy'
              }
              maxLength={300}
              autoComplete="new-password"
              disabled={!canRun}
            />
            <span className="field-hint">
              A senha fica criptografada no banco e não é exibida depois de salva.
            </span>
          </div>

          {error && <div className="inline-error">{error}</div>}

          <div className="proxy-test">
            <div>
              <strong>Testar conexão</strong>
              <p>Salve as alterações e faça um teste para confirmar o IP de saída pelo proxy.</p>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleTest}
              disabled={!canRun || testing || !settings?.configured}
            >
              {testing ? <SpinnerIcon size={15} /> : <ShieldIcon size={15} />}
              Testar proxy
            </button>
          </div>

          {testIp && (
            <div className="proxy-test-result proxy-test-result--ok">
              <CheckCircleIcon size={16} />
              <span>
                Proxy funcionando. IP de saída: <code>{testIp}</code>
              </span>
            </div>
          )}
          {testError && (
            <div className="proxy-test-result proxy-test-result--error">
              <AlertTriangleIcon size={16} />
              <span>{testError}</span>
            </div>
          )}

          {!canRun && (
            <div className="notice notice--demo">
              <InfoIcon size={16} />
              <span>Você pode consultar a configuração, mas não alterar o proxy.</span>
            </div>
          )}
        </div>

        <footer className="user-form-card__foot">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} disabled={saving}>
            Fechar
          </button>
          <button type="submit" className="btn btn--primary btn--sm" disabled={saving || !canRun}>
            {saving ? <SpinnerIcon size={15} /> : <SettingsIcon size={15} />}
            Salvar proxy
          </button>
        </footer>
      </form>
    </div>
  );
}
