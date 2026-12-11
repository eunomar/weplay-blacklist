'use client';

import { useCallback, useEffect, useState } from 'react';

import Avatar from '@/components/Avatar';
import Brand from '@/components/Brand';
import ChangePasswordDialog from '@/components/admin/ChangePasswordDialog';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import EntryDrawer from '@/components/admin/EntryDrawer';
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  InfoIcon,
  KeyIcon,
  LogoutIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  TrashIcon,
  XIcon,
} from '@/components/icons';
import { CATEGORIES, SEVERITIES, categoryLabel, severityLabel } from '@/lib/constants';
import { formatDate, timeAgo, truncate } from '@/lib/format';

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

export default function AdminDashboard({ userName = 'admin' }) {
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
  const [deleting, setDeleting] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const filtersActive = Boolean(query || severity || category);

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
    fetchEntries();
  }, [fetchEntries]);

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

    fetchEntries({ silent: true });
  }

  async function handleLogout() {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      window.location.href = '/admin/login';
    }
  }

  async function handleDelete() {
    if (!confirmEntry) return;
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
      <aside className="admin-sidebar">
        <div className="admin-sidebar__brand">
          <Brand />
        </div>

        <div className="admin-sidebar__group">
          <span className="admin-sidebar__label">Gerenciamento</span>
          <nav className="admin-nav" aria-label="Navegação do painel">
            <button
              type="button"
              className="admin-nav__item is-active"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <ShieldIcon size={18} />
              Visão geral
            </button>
            <button
              type="button"
              className="admin-nav__item"
              onClick={() => {
                document.getElementById('blacklist-panel')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              <SearchIcon size={18} />
              Blacklist
            </button>
            <button
              type="button"
              className="admin-nav__item"
              onClick={() => setDrawer({ mode: 'create' })}
            >
              <PlusIcon size={18} />
              Nova entrada
            </button>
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
            onClick={() => setPasswordOpen(true)}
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
            <span className="admin-user__avatar">AD</span>
            <div>
              <strong>{userName}</strong>
              <span>Administrador · sessão protegida</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__brand">
            <Brand compact />
          </div>
          <div className="admin-topbar__title">
            <span className="admin-topbar__crumb">Painel</span>
            <span className="admin-topbar__sep">/</span>
            <strong>Blacklist</strong>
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
            <button
              type="button"
              className="icon-btn admin-mobile-only"
              onClick={() => setPasswordOpen(true)}
              aria-label="Alterar senha"
              title="Alterar senha"
            >
              <KeyIcon size={16} />
            </button>
            <button
              type="button"
              className="icon-btn admin-mobile-only"
              onClick={handleLogout}
              aria-label="Sair do painel"
              title="Sair do painel"
            >
              <LogoutIcon size={16} />
            </button>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setDrawer({ mode: 'create' })}
            >
              <PlusIcon size={16} />
              Adicionar ID
            </button>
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
                                title="Editar registro"
                                aria-label={`Editar ${entry.nickname}`}
                                onClick={() => setDrawer({ mode: 'edit', entry })}
                              >
                                <PencilIcon size={16} />
                              </button>
                              <button
                                type="button"
                                className="row-actions__danger"
                                title="Remover registro"
                                aria-label={`Remover ${entry.nickname}`}
                                onClick={() => setConfirmEntry(entry)}
                              >
                                <TrashIcon size={16} />
                              </button>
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
                          title="Editar registro"
                          aria-label={`Editar ${entry.nickname}`}
                          onClick={() => setDrawer({ mode: 'edit', entry })}
                        >
                          <PencilIcon size={16} />
                        </button>
                        <button
                          type="button"
                          className="row-actions__danger"
                          title="Remover registro"
                          aria-label={`Remover ${entry.nickname}`}
                          onClick={() => setConfirmEntry(entry)}
                        >
                          <TrashIcon size={16} />
                        </button>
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
                ) : (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => setDrawer({ mode: 'create' })}
                  >
                    <PlusIcon size={16} />
                    Adicionar primeiro ID
                  </button>
                )}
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
