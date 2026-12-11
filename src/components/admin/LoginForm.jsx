'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import Brand from '@/components/Brand';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ExternalLinkIcon,
  InfoIcon,
  LockIcon,
  ShieldIcon,
  SpinnerIcon,
} from '@/components/icons';

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('senha') === 'alterada') {
      setNotice('Senha alterada com sucesso. Entre com a nova senha.');
      const url = new URL(window.location.href);
      url.searchParams.delete('senha');
      window.history.replaceState(null, '', url);
    }
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!username.trim() || !password) {
      setError('Informe o usuário e a senha do painel.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível entrar no painel.');

      router.replace('/admin');
      router.refresh();
    } catch (loginError) {
      setError(loginError.message);
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-page__grid" aria-hidden="true" />
      <div className="login-page__glow" aria-hidden="true" />

      <header className="login-header">
        <Brand />
        <a className="btn btn--ghost btn--sm" href="/">
          Voltar ao site
          <ExternalLinkIcon size={15} />
        </a>
      </header>

      <main className="login-main">
        <div className="login-card">
          <span className="login-card__icon">
            <LockIcon size={24} />
          </span>

          <span className="micro-label">Área restrita</span>
          <h1>Acesso ao painel</h1>
          <p className="login-card__lead">
            Entre com seu usuário e senha de moderação para gerenciar a blacklist da comunidade.
          </p>

          {notice && (
            <div className="form-success" role="status">
              <CheckCircleIcon size={16} />
              <span>{notice}</span>
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="admin-user">Usuário</label>
              <input
                id="admin-user"
                className="input"
                type="text"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (error) setError('');
                }}
                placeholder="Digite seu usuário"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
                autoFocus
                disabled={loading}
              />
            </div>

            <div className="field">
              <label htmlFor="admin-password">Senha</label>
              <div className="password-field">
                <input
                  id="admin-password"
                  className="input"
                  type={visible ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Digite sua senha"
                  autoComplete="current-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-field__toggle"
                  onClick={() => setVisible((current) => !current)}
                  tabIndex={-1}
                >
                  {visible ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            {error && (
              <div className="form-error" role="alert">
                <InfoIcon size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn--primary btn--full"
              disabled={loading || !username.trim() || !password}
            >
              {loading ? (
                <>
                  <SpinnerIcon size={18} />
                  Verificando…
                </>
              ) : (
                <>
                  Entrar no painel
                  <ArrowRightIcon size={17} />
                </>
              )}
            </button>
          </form>

          <div className="login-card__foot">
            <ShieldIcon size={15} />
            Sessão protegida por cookie httpOnly · expira em 8 horas
          </div>
        </div>

        <p className="login-help">
          Acesso exclusivo da equipe de moderação. Se você perdeu o acesso, atualize{' '}
          <code>ADMIN_USER</code> e <code>ADMIN_PASSWORD</code> no ambiente e reinicie o servidor.
        </p>
      </main>
    </div>
  );
}
