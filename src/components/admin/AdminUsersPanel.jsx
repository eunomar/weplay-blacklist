'use client';

import { useEffect, useState } from 'react';

import {
  PencilIcon,
  PlusIcon,
  ShieldIcon,
  SpinnerIcon,
  TrashIcon,
  XIcon,
} from '@/components/icons';
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  isOwner,
} from '@/lib/permissions';

function initials(name) {
  return String(name || 'AD')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function UserDialog({ mode, user, onClose, onSaved }) {
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(user?.active !== false);
  const [permissions, setPermissions] = useState(
    user?.permissions?.length ? user.permissions : ['blacklist.view']
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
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

  function togglePermission(key) {
    setPermissions((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const body = {
        name,
        permissions,
        active,
      };

      if (password) body.password = password;

      const response = await fetch(
        mode === 'create' ? '/api/admin/users' : `/api/admin/users/${user.username}`,
        {
          method: mode === 'create' ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(mode === 'create' ? { ...body, username } : body),
        }
      );

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível salvar o administrador.');

      onSaved(data.user);
    } catch (saveError) {
      setError(saveError.message || 'Falha de conexão com o servidor.');
    } finally {
      setSaving(false);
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
      <form className="user-form-card" onSubmit={handleSubmit}>
        <header className="user-form-card__head">
          <div>
            <span className="micro-label">Equipe</span>
            <h2>{mode === 'create' ? 'Novo administrador' : 'Editar administrador'}</h2>
            <p>Defina o login e exatamente o que esta pessoa pode acessar.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <XIcon size={18} />
          </button>
        </header>

        <div className="user-form-card__body">
          <div className="field">
            <label htmlFor="admin-user-name">Nome</label>
            <input
              id="admin-user-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: João Moderador"
              maxLength={60}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="admin-user-login">Login</label>
            <input
              id="admin-user-login"
              className="input"
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              placeholder="ex.: joao"
              maxLength={32}
              pattern="[a-z0-9._-]{3,32}"
              disabled={mode === 'edit'}
              required
            />
            <span className="field-hint">3 a 32 caracteres: letras minúsculas, números, ponto, hífen ou underline.</span>
          </div>

          <div className="field">
            <label htmlFor="admin-user-password">
              {mode === 'create' ? 'Senha' : 'Nova senha (opcional)'}
            </label>
            <input
              id="admin-user-password"
              className="input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === 'create' ? 'Mínimo de 10 caracteres' : 'Deixe em branco para manter'}
              minLength={10}
              autoComplete="new-password"
              required={mode === 'create'}
            />
          </div>

          <label className="permission-toggle">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
            />
            <span>
              <strong>Conta ativa</strong>
              <small>Se desativada, o login é bloqueado imediatamente.</small>
            </span>
          </label>

          <div className="permission-group">
            <span className="micro-label">Permissões</span>
            <div className="permission-grid">
              {PERMISSIONS.map((permission) => (
                <label className="permission-option" key={permission.key}>
                  <input
                    type="checkbox"
                    checked={permissions.includes(permission.key)}
                    onChange={() => togglePermission(permission.key)}
                  />
                  <span>
                    <strong>{permission.label}</strong>
                    <small>{permission.description}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {error && <div className="inline-error">{error}</div>}
        </div>

        <footer className="user-form-card__foot">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary btn--sm" disabled={saving}>
            {saving ? <SpinnerIcon size={15} /> : <ShieldIcon size={15} />}
            {mode === 'create' ? 'Criar acesso' : 'Salvar alterações'}
          </button>
        </footer>
      </form>
    </div>
  );
}

export default function AdminUsersPanel({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');

  async function fetchUsers() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/users', { cache: 'no-store' });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os administradores.');

      setUsers(data.users || []);
    } catch (loadError) {
      setError(loadError.message || 'Falha de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUsers();
  }, []);

  async function handleDelete(user) {
    if (!window.confirm(`Remover o acesso de ${user.name} (${user.username})?`)) return;

    try {
      const response = await fetch(`/api/admin/users/${user.username}`, { method: 'DELETE' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível remover o administrador.');
      setNotice(`Acesso de ${user.name} removido.`);
      await fetchUsers();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  const owner = {
    username: currentUser.username,
    name: currentUser.name || 'Administrador geral',
    permissions: ALL_PERMISSIONS,
    active: true,
    role: 'owner',
  };

  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="micro-label">Equipe</span>
          <h1>Administradores</h1>
          <p>Crie acessos e escolha o que cada pessoa pode ver e editar.</p>
        </div>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={() => setDialog({ mode: 'create' })}
        >
          <PlusIcon size={16} />
          Novo administrador
        </button>
      </div>

      <section className="admin-panel users-panel">
        {notice && (
          <div className="notice notice--success">
            <ShieldIcon size={17} />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="inline-error" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={fetchUsers}>
              Tentar novamente
            </button>
          </div>
        )}

        {loading ? (
          <div className="logs-loading">
            <SpinnerIcon size={20} />
            Carregando administradores…
          </div>
        ) : (
          <div className="user-list">
            {[owner, ...users].map((user) => {
              const ownerRow = isOwner(user) || user.role === 'owner';

              return (
                <article className="user-row" key={user.username}>
                  <span className="user-row__avatar">{initials(user.name)}</span>
                  <div className="user-row__identity">
                    <div className="user-row__name">
                      <strong>{user.name}</strong>
                      {ownerRow && <span className="log-badge log-badge--created">Geral</span>}
                      {!user.active && <span className="log-badge log-badge--deleted">Inativo</span>}
                    </div>
                    <span className="mono">@{user.username}</span>
                  </div>
                  <div className="user-row__permissions">
                    {user.permissions.slice(0, 4).map((key) => {
                      const permission = PERMISSIONS.find((item) => item.key === key);
                      return permission ? (
                        <span className="permission-chip" key={key}>
                          {permission.label}
                        </span>
                      ) : null;
                    })}
                    {user.permissions.length > 4 && (
                      <span className="permission-chip">+{user.permissions.length - 4}</span>
                    )}
                  </div>
                  <div className="user-row__actions">
                    {ownerRow ? (
                      <span className="user-row__owner">Protegido</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Editar administrador"
                          onClick={() => setDialog({ mode: 'edit', user })}
                        >
                          <PencilIcon size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Remover administrador"
                          onClick={() => handleDelete(user)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="admin-panel__foot">
          <span>
            <strong>{users.length + 1}</strong> conta(s) de administrador
          </span>
          <span className="admin-panel__sync">
            <ShieldIcon size={13} />
            Permissões por módulo
          </span>
        </div>
      </section>

      {dialog && (
        <UserDialog
          mode={dialog.mode}
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSaved={(user) => {
            setDialog(null);
            setNotice(
              dialog.mode === 'create'
                ? `Acesso de ${user.name} criado.`
                : `Acesso de ${user.name} atualizado.`
            );
            fetchUsers();
          }}
        />
      )}
    </>
  );
}
