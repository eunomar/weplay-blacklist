'use client';

import { useCallback, useEffect, useState } from 'react';

import Avatar from '@/components/Avatar';
import Brand from '@/components/Brand';
import AdminUsersPanel from '@/components/admin/AdminUsersPanel';
import ChangePasswordDialog from '@/components/admin/ChangePasswordDialog';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import EntryDetailsDialog from '@/components/admin/EntryDetailsDialog';
import EntryDrawer from '@/components/admin/EntryDrawer';
import SyncWePlayPanel from '@/components/admin/SyncWePlayPanel';
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  EyeIcon,
  HistoryIcon,
  InfoIcon,
  KeyIcon,
  LogoutIcon,
  MenuIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  TrashIcon,
  UserIcon,
  XIcon,
} from '@/components/icons';
import { CATEGORIES, SEVERITIES, categoryLabel, severityLabel } from '@/lib/constants';
import { formatDate, formatDateTime, timeAgo, truncate } from '@/lib/format';

const numberFormatter = new Intl.NumberFormat('pt-BR');

function StatCard({ label, value, hint, tone = 'red', icon: Icon }) {
  return (
    <article className="stat-card">
      <div className="stat-card__top">
        <span>{label}</span>
        <span className={`stat-card__icon stat-card__icon--${tone}`}>
          <Icon size={18} />
        </span>
      </div>
      <strong>{numberFormatter.format(value || 0)}</strong>
      <p>{hint}</p>
    </article>
  );
}

const AUDIT_ACTIONS = {
  created: { label: 'ID adicionado', icon: PlusIcon },
  updated: { label: 'ID atualizado', icon: PencilIcon },
  deleted: { label: 'ID removido', icon: TrashIcon },
};

const CHANGE_LABELS = {
  reason: 'Motivo',
  category: 'Categoria',
  severity: 'Gravidade',
  notes: 'Notas internas',
  evidenceImages: 'Imagens',
  nickname: 'Nickname',
  avatar: 'Foto',
};

function formatAuditValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (key === 'category') return categoryLabel(value);
  if (key === 'severity') return severityLabel(value);
  if (key === 'evidenceImages') return `${value} imagem(ns)`;
  if (key === 'avatar') return value ? 'Atualizada' : 'Removida';
  return String(value);
}

function LogChanges({ changes }) {
  const entries = Object.entries(changes || {}).filter(([key]) => CHANGE_LABELS[key]);

  if (!entries.length) return null;

  return (
    <div className="log-changes">
      {entries.map(([key, value]) => {
        const hasRange = value && typeof value === 'object' && ('from' in value || 'to' in value);
        const text = hasRange
          ? `${formatAuditValue(key, value.from)} → ${formatAuditValue(key, value.to)}`
          : formatAuditValue(key, value);

        return (
          <span className="log-change" key={key}>
            <strong>{CHANGE_LABELS[key]}:</strong> {text}
          </span>
        );
      })}
    </div>
  );
}

function LogsPanel({
  logs,
  loading,
  error,
  query,
  onQueryChange,
  action,
  onActionChange,
  onRefresh,
}) {
  const search = query.trim().toLowerCase();
  const filtered = logs.filter((log) => {
    if (action && log.action !== action) return false;
    if (!search) return true;

    return [log.playerId, log.nickname, log.caseCode, log.actor, log.action].some((value) =>
      String(value ?? '').toLowerCase().includes(search)
    );
  });

  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="micro-label">Auditoria</span>
          <h1>Logs</h1>
          <p>Histórico de inclusões, alterações e exclusões da blacklist.</p>
        </div>
        <div className="admin-heading__date" suppressHydrationWarning>
          <HistoryIcon size={15} />
          {new Intl.DateTimeFormat('pt-BR', {
            weekday: 'long',
            day: '2-digit',
            month: 'long',
          }).format(new Date())}
        </div>
      </div>

      <section className="admin-panel logs-panel">
        <div className="admin-panel__toolbar">
          <div className="search-field">
            <SearchIcon size={17} />
            <input
              type="search"
              placeholder="Buscar por ID, nickname, caso ou administrador…"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              aria-label="Buscar logs"
            />
            {query && (
              <button
                type="button"
                className="search-field__clear"
                onClick={() => onQueryChange('')}
                aria-label="Limpar busca dos logs"
              >
                <XIcon size={14} />
              </button>
            )}
          </div>

          <div className="admin-filters">
            <select
              className="select"
              value={action}
              onChange={(event) => onActionChange(event.target.value)}
              aria-label="Filtrar logs por ação"
            >
              <option value="">Todas as ações</option>
              <option value="created">Inclusões</option>
              <option value="updated">Alterações</option>
              <option value="deleted">Exclusões</option>
            </select>

            <button type="button" className="btn btn--ghost btn--sm" onClick={onRefresh} disabled={loading}>
              {loading ? <SpinnerIcon size={15} /> : <RefreshIcon size={15} />}
              Atualizar
            </button>
          </div>
        </div>

        {error && (
          <div className="inline-error" role="alert">
            <InfoIcon size={18} />
            <span>{error}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onRefresh}>
              Tentar novamente
            </button>
          </div>
        )}

        {loading && logs.length === 0 ? (
          <div className="logs-loading">
            <SpinnerIcon size={20} />
            Carregando logs…
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">
            <span className="table-empty__icon">
              <HistoryIcon size={28} />
            </span>
            <h3>{logs.length ? 'Nenhum log para esse filtro' : 'Nenhuma alteração registrada'}</h3>
            <p>
              {logs.length
                ? 'Ajuste a busca ou selecione outra ação.'
                : 'Inclusões, alterações e exclusões aparecerão aqui automaticamente.'}
            </p>
          </div>
        ) : (
          <div className="logs-list">
            {filtered.map((log) => {
              const meta = AUDIT_ACTIONS[log.action] || AUDIT_ACTIONS.updated;
              const Icon = meta.icon;

              return (
                <article className={`log-item log-item--${log.action}`} key={log.id}>
                  <span className="log-item__icon">
                    <Icon size={16} />
                  </span>

                  <div className="log-item__body">
                    <div className="log-item__top">
                      <span className={`log-badge log-badge--${log.action}`}>{meta.label}</span>
                      <span className="log-item__time" title={formatDateTime(log.createdAt)}>
                        {timeAgo(log.createdAt)} · {formatDateTime(log.createdAt)}
                      </span>
                    </div>

                    <div className="log-item__player">
                      <strong>{log.nickname || '—'}</strong>
                      <span className="mono">ID {log.playerId || '—'}</span>
                      {log.caseCode && <span className="case-code">{log.caseCode}</span>}
                    </div>

                    {log.action === 'created' && (
                      <p className="log-item__summary">Registro incluído na blacklist.</p>
                    )}
                    {log.action === 'deleted' && (
                      <p className="log-item__summary">Registro removido da blacklist.</p>
                    )}
                    <LogChanges changes={log.changes} />

                    <span className="log-item__actor">por {log.actor}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="admin-panel__foot">
          <span>
            Exibindo <strong>{filtered.length}</strong> de <strong>{logs.length}</strong> log(s)
          </span>
          <span className="admin-panel__sync">
            <HistoryIcon size={13} />
            Auditoria persistente
          </span>
        </div>
      </section>
    </>
  );
}

export default function AdminDashboard({ currentUser }) {
  const permissions = currentUser?.permissions || [];
  const owner = currentUser?.role === 'owner';
  const can = (permission) => owner || permissions.includes(permission);

  const canViewBlacklist = can('blacklist.view');
  const canCreate = can('blacklist.create');
  const canEdit = can('blacklist.edit');
  const canDelete = can('blacklist.delete');
  const canLogs = can('logs.view');
  const canSyncView = can('sync.view') || can('sync.run');
  const canSyncRun = can('sync.run');
  const userName = currentUser?.name || currentUser?.username || 'admin';

  const initialView = canViewBlacklist
    ? 'blacklist'
    : canSyncView
      ? 'sync'
      : canLogs
        ? 'logs'
        : owner
          ? 'users'
          : 'none';

  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ total: 0, highRisk: 0, last7Days: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [demoMode, setDemoMode] = useState(false);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [severity, setSeverity] = useState('');
  const [category, setCategory] = useState('');

  const [drawer, setDrawer] = useState(null);
  const [confirmEntry, setConfirmEntry] = useState(null);
  const [detailsEntry, setDetailsEntry] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [activeView, setActiveView] = useState(initialView);
  const [activeNav, setActiveNav] = useState(
    initialView === 'blacklist' ? 'overview' : initialView
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState('');
  const [logQuery, setLogQuery] = useState('');
  const [logAction, setLogAction] = useState('');

  const filtersActive = Boolean(query || severity || category);

  useEffect(() => {
    if (!sidebarOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event) {
      if (event.key === 'Escape') setSidebarOpen(false);
    }

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 320);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchEntries = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setLoadError('');

      try {
        const params = new URLSearchParams();
        if (debouncedQuery) params.set('q', debouncedQuery);
        if (severity) params.set('severity', severity);
        if (category) params.set('category', category);

        const response = await fetch(`/api/admin/entries?${params.toString()}`, {
          cache: 'no-store',
        });

        if (response.status === 401) {
          window.location.href = '/admin/login';
          return;
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || 'Não foi possível carregar a blacklist.');
        }

        setEntries(data.entries || []);
        setTotal(data.total || 0);
        setStats(data.stats || { total: 0, highRisk: 0, last7Days: 0 });
        setDemoMode(Boolean(data.demoMode));
      } catch (error) {
        setLoadError(error.message || 'Falha de conexão com o servidor.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery, severity, category]
  );

  useEffect(() => {
    if (canViewBlacklist) {
      fetchEntries();
    } else {
      setLoading(false);
    }
  }, [fetchEntries, canViewBlacklist]);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    setLogsError('');

    try {
      const response = await fetch('/api/admin/logs?limit=200', { cache: 'no-store' });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Não foi possível carregar os logs.');
      }

      setLogs(data.logs || []);
    } catch (error) {
      setLogsError(error.message || 'Falha de conexão com o servidor.');
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeView === 'logs' && canLogs) fetchLogs();
  }, [activeView, canLogs, fetchLogs]);

  function showBlacklist(nav, scrollToPanel = false) {
    if (!canViewBlacklist) return;

    setActiveView('blacklist');
    setActiveNav(nav);
    setSidebarOpen(false);

    window.setTimeout(() => {
      if (scrollToPanel) {
        document.getElementById('blacklist-panel')?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  }

  function showLogs() {
    if (!canLogs) return;
    setActiveView('logs');
    setActiveNav('logs');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showSync() {
    if (!canSyncView) return;
    setActiveView('sync');
    setActiveNav('sync');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showUsers() {
    if (!owner) return;
    setActiveView('users');
    setActiveNav('users');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openCreate() {
    if (!canCreate) return;
    setSidebarOpen(false);
    setDrawer({ mode: 'create' });
  }

  function clearFilters() {
    setQuery('');
    setDebouncedQuery('');
    setSeverity('');
    setCategory('');
  }

  function handleSaved(entry, mode) {
    setDrawer(null);
    setToast({
      type: 'success',
      message:
        mode === 'create'
          ? `${entry.nickname} foi adicionado à blacklist.`
          : 'Registro atualizado com sucesso.',
    });

    if (mode === 'create') {
      setQuery('');
      setDebouncedQuery('');
      setSeverity('');
      setCategory('');
    }

    if (canViewBlacklist) fetchEntries({ silent: true });
    if (activeView === 'logs') fetchLogs();
  }

  async function handleLogout() {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      window.location.href = '/admin/login';
    }
  }

  async function handleDelete() {
    if (!confirmEntry || !canDelete) return;
    setDeleting(true);

    try {
      const response = await fetch(`/api/admin/entries/${confirmEntry.id}`, {
        method: 'DELETE',
      });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível remover o registro.');

      setToast({ type: 'success', message: 'Registro removido da blacklist.' });
      setConfirmEntry(null);
      fetchEntries({ silent: true });
    } catch (error) {
      setToast({ type: 'error', message: error.message });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <button
          type="button"
          className="admin-sidebar__close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu"
        >
          <XIcon size={18} />
        </button>

        <div className="admin-sidebar__brand">
          <Brand />
        </div>

        <div className="admin-sidebar__group">
          <span className="admin-sidebar__label">Gerenciamento</span>
          <nav className="admin-nav" aria-label="Navegação do painel">
            {canViewBlacklist && (
              <>
                <button
                  type="button"
                  className={`admin-nav__item ${
                    activeView === 'blacklist' && activeNav === 'overview' ? 'is-active' : ''
                  }`}
                  onClick={() => showBlacklist('overview')}
                >
                  <ShieldIcon size={18} />
                  Visão geral
                </button>
                <button
                  type="button"
                  className={`admin-nav__item ${
                    activeView === 'blacklist' && activeNav === 'blacklist' ? 'is-active' : ''
                  }`}
                  onClick={() => showBlacklist('blacklist', true)}
                >
                  <SearchIcon size={18} />
                  Blacklist
                </button>
              </>
            )}
            {canCreate && (
              <button type="button" className="admin-nav__item" onClick={openCreate}>
                <PlusIcon size={18} />
                Nova entrada
              </button>
            )}
            {canSyncView && (
              <button
                type="button"
                className={`admin-nav__item ${activeView === 'sync' ? 'is-active' : ''}`}
                onClick={showSync}
              >
                <RefreshIcon size={18} />
                SyncWePlay
              </button>
            )}
            {canLogs && (
              <button
                type="button"
                className={`admin-nav__item ${activeView === 'logs' ? 'is-active' : ''}`}
                onClick={showLogs}
              >
                <HistoryIcon size={18} />
                Logs
              </button>
            )}
            {owner && (
              <button
                type="button"
                className={`admin-nav__item ${activeView === 'users' ? 'is-active' : ''}`}
                onClick={showUsers}
              >
                <UserIcon size={18} />
                Administradores
              </button>
            )}
          </nav>
        </div>

        <div className="admin-sidebar__tip">
          <span className="admin-sidebar__tipicon">
            <InfoIcon size={16} />
          </span>
          <p>
            Nome e foto são puxados da API pública da WePlay no momento do cadastro. Revise os
            dados antes de publicar.
          </p>
        </div>

        <div className="admin-sidebar__bottom">
          <button
            type="button"
            className="admin-nav__item"
            onClick={() => {
              setSidebarOpen(false);
              setPasswordOpen(true);
            }}
          >
            <KeyIcon size={18} />
            Alterar senha
          </button>
          <a className="admin-nav__item" href="/" target="_blank" rel="noreferrer">
            <ExternalLinkIcon size={18} />
            Ver site público
          </a>
          <button type="button" className="admin-nav__item" onClick={handleLogout}>
            <LogoutIcon size={18} />
            Sair do painel
          </button>
          <div className="admin-user">
            <span className="admin-user__avatar">{userName.slice(0, 2).toUpperCase()}</span>
            <div>
              <strong>{userName}</strong>
              <span>{owner ? 'Administrador geral' : 'Administrador'} · sessão protegida</span>
            </div>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="admin-sidebar-overlay"
          role="presentation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button
              type="button"
              className="icon-btn admin-topbar__menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu"
            >
              <MenuIcon size={18} />
            </button>
            <div className="admin-topbar__brand">
              <Brand compact />
            </div>
            <div className="admin-topbar__title">
              <span className="admin-topbar__crumb">Painel</span>
              <span className="admin-topbar__sep">/</span>
              <strong>
                {{
                  blacklist: 'Blacklist',
                  logs: 'Logs',
                  sync: 'SyncWePlay',
                  users: 'Administradores',
                  none: 'Painel',
                }[activeView] || 'Blacklist'}
              </strong>
            </div>
          </div>
          <div className="admin-topbar__actions">
            <span className="admin-online">
              <span className="live-dot" />
              Online
            </span>
            <a className="btn btn--ghost btn--sm admin-hide-mobile" href="/" target="_blank" rel="noreferrer">
              Ver site
              <ExternalLinkIcon size={15} />
            </a>
            {canCreate && (
              <button type="button" className="btn btn--primary btn--sm" onClick={openCreate}>
                <PlusIcon size={16} />
                Adicionar ID
              </button>
            )}
          </div>
        </header>

        <main className="admin-content">
          {demoMode && (
            <div className="notice notice--demo">
              <DatabaseIcon size={18} />
              <div>
                <strong>Modo demonstração local.</strong>
                <span>
                  Os dados estão em <code>.data/blacklist.json</code>. Configure{' '}
                  <code>MONGODB_URI</code> para persistir no MongoDB.
                </span>
              </div>
            </div>
          )}

          {activeView === 'logs' && canLogs ? (
            <LogsPanel
              logs={logs}
              loading={logsLoading}
              error={logsError}
              query={logQuery}
              onQueryChange={setLogQuery}
              action={logAction}
              onActionChange={setLogAction}
              onRefresh={fetchLogs}
            />
          ) : activeView === 'sync' && canSyncView ? (
            <SyncWePlayPanel canRun={canSyncRun} />
          ) : activeView === 'users' && owner ? (
            <AdminUsersPanel currentUser={currentUser} />
          ) : canViewBlacklist ? (
            <>
          <div className="admin-heading">
            <div>
              <span className="micro-label">Moderação</span>
              <h1>Blacklist</h1>
              <p>Consulte, adicione e mantenha os registros da comunidade em dia.</p>
            </div>
            <div className="admin-heading__date" suppressHydrationWarning>
              <CalendarIcon size={15} />
              {new Intl.DateTimeFormat('pt-BR', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              }).format(new Date())}
            </div>
          </div>

          <div className="stat-grid">
            <StatCard
              label="IDs na blacklist"
              value={stats.total}
              hint="Total de registros ativos"
              tone="red"
              icon={ShieldIcon}
            />
            <StatCard
              label="Alta gravidade"
              value={stats.highRisk}
              hint="Casos alta + crítica"
              tone="amber"
              icon={AlertTriangleIcon}
            />
            <StatCard
              label="Novos em 7 dias"
              value={stats.last7Days}
              hint="Adicionados na última semana"
              tone="green"
              icon={PlusIcon}
            />
          </div>

          <section className="admin-panel" id="blacklist-panel">
            <div className="admin-panel__toolbar">
              <div className="search-field">
                <SearchIcon size={17} />
                <input
                  type="search"
                  placeholder="Buscar por ID, nickname, motivo ou caso…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Buscar registros"
                />
                {query && (
                  <button
                    type="button"
                    className="search-field__clear"
                    onClick={() => setQuery('')}
                    aria-label="Limpar busca"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>

              <div className="admin-filters">
                <select
                  className="select"
                  value={severity}
                  onChange={(event) => setSeverity(event.target.value)}
                  aria-label="Filtrar por gravidade"
                >
                  <option value="">Todas as gravidades</option>
                  {SEVERITIES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  aria-label="Filtrar por categoria"
                >
                  <option value="">Todas as categorias</option>
                  {CATEGORIES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>

                {filtersActive && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {loadError && (
              <div className="inline-error" role="alert">
                <InfoIcon size={18} />
                <span>{loadError}</span>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => fetchEntries()}>
                  <RefreshIcon size={15} />
                  Tentar novamente
                </button>
              </div>
            )}

            <div className={`table-wrap ${!loading && entries.length > 0 ? 'table-wrap--desktop' : ''}`}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Jogador</th>
                    <th>Motivo</th>
                    <th>Gravidade</th>
                    <th>Registrado</th>
                    <th aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 4 }).map((_, index) => (
                        <tr key={`skeleton-${index}`} className="skeleton-row">
                          <td>
                            <span className="skeleton skeleton--player" />
                          </td>
                          <td>
                            <span className="skeleton skeleton--line" />
                          </td>
                          <td>
                            <span className="skeleton skeleton--chip" />
                          </td>
                          <td>
                            <span className="skeleton skeleton--line skeleton--short" />
                          </td>
                          <td />
                        </tr>
                      ))
                    : entries.map((entry) => (
                        <tr key={entry.id}>
                          <td>
                            <div className="player-cell">
                              <Avatar size="sm" name={entry.nickname} src={entry.avatar} />
                              <div>
                                <strong>{entry.nickname}</strong>
                                <span className="mono">ID {entry.playerId}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="reason-cell">
                              <span className={`chip chip--soft chip--${entry.severity}`}>
                                {categoryLabel(entry.category)}
                              </span>
                              <p title={entry.reason}>{truncate(entry.reason, 68)}</p>
                            </div>
                          </td>
                          <td>
                            <span className={`severity-badge severity-badge--${entry.severity}`}>
                              <span className="severity-badge__dot" />
                              {severityLabel(entry.severity)}
                            </span>
                          </td>
                          <td>
                            <span className="date-cell">{formatDate(entry.createdAt)}</span>
                            <span className="date-cell__rel">{timeAgo(entry.createdAt)}</span>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                title="Ver detalhes"
                                aria-label={`Ver detalhes de ${entry.nickname}`}
                                onClick={() => setDetailsEntry(entry)}
                              >
                                <EyeIcon size={16} />
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  title="Editar registro"
                                  aria-label={`Editar ${entry.nickname}`}
                                  onClick={() => setDrawer({ mode: 'edit', entry })}
                                >
                                  <PencilIcon size={16} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="row-actions__danger"
                                  title="Remover registro"
                                  aria-label={`Remover ${entry.nickname}`}
                                  onClick={() => setConfirmEntry(entry)}
                                >
                                  <TrashIcon size={16} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>

            {!loading && entries.length > 0 && (
              <div className="entry-cards">
                {entries.map((entry) => (
                  <article className="entry-card" key={`card-${entry.id}`}>
                    <div className="entry-card__head">
                      <div className="player-cell">
                        <Avatar size="sm" name={entry.nickname} src={entry.avatar} />
                        <div>
                          <strong>{entry.nickname}</strong>
                          <span className="mono">ID {entry.playerId}</span>
                        </div>
                      </div>
                      <span className={`severity-badge severity-badge--${entry.severity}`}>
                        <span className="severity-badge__dot" />
                        {severityLabel(entry.severity)}
                      </span>
                    </div>

                    <div className="entry-card__meta">
                      <span className={`chip chip--soft chip--${entry.severity}`}>
                        {categoryLabel(entry.category)}
                      </span>
                      <span className="entry-card__date">
                        {formatDate(entry.createdAt)} · {timeAgo(entry.createdAt)}
                      </span>
                    </div>

                    <p className="entry-card__reason">{truncate(entry.reason, 150)}</p>

                    <div className="entry-card__foot">
                      <span className="case-code">{entry.caseCode}</span>
                      <div className="row-actions">
                        <button
                          type="button"
                          title="Ver detalhes"
                          aria-label={`Ver detalhes de ${entry.nickname}`}
                          onClick={() => setDetailsEntry(entry)}
                        >
                          <EyeIcon size={16} />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            title="Editar registro"
                            aria-label={`Editar ${entry.nickname}`}
                            onClick={() => setDrawer({ mode: 'edit', entry })}
                          >
                            <PencilIcon size={16} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="row-actions__danger"
                            title="Remover registro"
                            aria-label={`Remover ${entry.nickname}`}
                            onClick={() => setConfirmEntry(entry)}
                          >
                            <TrashIcon size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {!loading && entries.length === 0 && !loadError && (
              <div className="table-empty">
                <span className="table-empty__icon">
                  <ShieldIcon size={28} />
                </span>
                <h3>{filtersActive ? 'Nenhum resultado para esses filtros' : 'A blacklist está vazia'}</h3>
                <p>
                  {filtersActive
                    ? 'Tente outro termo ou limpe os filtros para ver todos os registros.'
                    : 'Adicione o primeiro ID consultando o perfil público da WePlay.'}
                </p>
                {filtersActive ? (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
                    Limpar filtros
                  </button>
                ) : canCreate ? (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => setDrawer({ mode: 'create' })}
                  >
                    <PlusIcon size={16} />
                    Adicionar primeiro ID
                  </button>
                ) : null}
              </div>
            )}

            <div className="admin-panel__foot">
              <span>
                Exibindo <strong>{entries.length}</strong> de <strong>{total}</strong> registro(s)
              </span>
              <span className="admin-panel__sync">
                {refreshing && <SpinnerIcon size={14} />}
                {demoMode ? 'Armazenamento local' : 'Sincronizado com MongoDB'}
              </span>
            </div>
          </section>
            </>
          ) : (
            <div className="admin-panel access-empty">
              <span className="table-empty__icon">
                <ShieldIcon size={28} />
              </span>
              <h3>Sua conta ainda não possui permissões</h3>
              <p>Peça ao administrador geral para liberar os módulos que você pode acessar.</p>
            </div>
          )}
        </main>
      </div>

      {drawer && (
        <EntryDrawer
          mode={drawer.mode}
          entry={drawer.entry}
          onClose={() => setDrawer(null)}
          onSaved={handleSaved}
        />
      )}

      {confirmEntry && (
        <ConfirmDialog
          entry={confirmEntry}
          loading={deleting}
          onCancel={() => !deleting && setConfirmEntry(null)}
          onConfirm={handleDelete}
        />
      )}

      {detailsEntry && (
        <EntryDetailsDialog
          entry={detailsEntry}
          onClose={() => setDetailsEntry(null)}
        />
      )}

      {passwordOpen && (
        <ChangePasswordDialog
          onClose={() => setPasswordOpen(false)}
          onChanged={() => {
            setPasswordOpen(false);
            setToast({
              type: 'success',
              message: 'Senha alterada. Entre novamente com a nova senha.',
            });
            window.setTimeout(() => {
              window.location.href = '/admin/login?senha=alterada';
            }, 1000);
          }}
        />
      )}

      {toast && (
        <div className={`toast toast--${toast.type}`} role="status">
          {toast.type === 'success' ? <CheckCircleIcon size={18} /> : <InfoIcon size={18} />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fechar aviso">
            <XIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
