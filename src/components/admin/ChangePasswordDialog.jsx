'use client';

import { useEffect, useState } from 'react';

import { KeyIcon, SpinnerIcon, XIcon } from '@/components/icons';

export default function ChangePasswordDialog({ onClose, onChanged }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !loading) onClose();
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [loading, onClose]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Preencha todos os campos.');
      return;
    }

    if (newPassword.length < 10) {
      setError('A nova senha deve ter pelo menos 10 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('A confirmação não confere com a nova senha.');
      return;
    }

    if (newPassword === currentPassword) {
      setError('A nova senha deve ser diferente da senha atual.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401 && data.code === 'UNAUTHORIZED') {
        window.location.href = '/admin/login';
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || 'Não foi possível alterar a senha.');
      }

      onChanged();
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <div
        className="password-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-title"
      >
        <div className="password-card__head">
          <span className="password-card__icon">
            <KeyIcon size={22} />
          </span>
          <div>
            <span className="micro-label">Segurança</span>
            <h2 id="password-title">Alterar senha</h2>
            <p>Defina uma nova senha para acessar o painel administrativo.</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={loading}
            aria-label="Fechar alteração de senha"
          >
            <XIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="current-password">Senha atual</label>
            <input
              id="current-password"
              className="input"
              type={visible ? 'text' : 'password'}
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                if (error) setError('');
              }}
              autoComplete="current-password"
              autoFocus
              disabled={loading}
            />
          </div>

          <div className="field">
            <label htmlFor="new-password">Nova senha</label>
            <input
              id="new-password"
              className="input"
              type={visible ? 'text' : 'password'}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                if (error) setError('');
              }}
              placeholder="Mínimo de 10 caracteres"
              autoComplete="new-password"
              disabled={loading}
            />
          </div>

          <div className="field">
            <label htmlFor="confirm-password">Confirmar nova senha</label>
            <input
              id="confirm-password"
              className="input"
              type={visible ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (error) setError('');
              }}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>

          <button
            type="button"
            className="password-visible"
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? 'Ocultar senhas' : 'Mostrar senhas'}
          </button>

          {error && (
            <div className="form-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <div className="password-card__note">
            Ao salvar, sua sessão atual será encerrada. Entre novamente com a nova senha.
          </div>

          <div className="password-card__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose} disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={loading}>
              {loading ? (
                <>
                  <SpinnerIcon size={17} />
                  Salvando…
                </>
              ) : (
                'Salvar nova senha'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
