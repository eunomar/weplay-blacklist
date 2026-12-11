'use client';

import { useEffect, useRef, useState } from 'react';

import Avatar from '@/components/Avatar';
import Brand from '@/components/Brand';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  DatabaseIcon,
  InfoIcon,
  LockIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
} from '@/components/icons';
import { categoryLabel, severityLabel } from '@/lib/constants';
import { formatDate, timeAgo, truncate } from '@/lib/format';

const numberFormatter = new Intl.NumberFormat('pt-BR');

function SearchResult({ status, result, error, query }) {
  if (status === 'idle') return null;

  if (status === 'loading') {
    return (
      <div className="result-card result-card--loading" role="status" aria-live="polite">
        <SpinnerIcon size={26} />
        <div>
          <h2>Consultando a base…</h2>
          <p>Verificando o ID {query} na blacklist.</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="result-card result-card--error" role="alert">
        <span className="result-card__icon">
          <InfoIcon size={26} />
        </span>
        <div>
          <h2>Não foi possível concluir a consulta</h2>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (status === 'clean') {
    return (
      <div className="result-card result-card--clean" aria-live="polite">
        <div className="clean-mark">
          <CheckCircleIcon size={38} />
        </div>
        <div className="result-card__content">
          <span className="status-pill status-pill--clean">Nada consta</span>
          <h2>
            O ID <span className="mono">{result?.query || query}</span> está limpo
          </h2>
          <p>
            Não encontramos registros ativos na blacklist para este ID. A ausência de registro não
            é um atestado de conduta — a base é comunitária e depende de denúncias verificadas.
          </p>
        </div>
      </div>
    );
  }

  const player = result?.player;
  if (!player) return null;

  return (
    <div className="result-card result-card--danger" aria-live="polite">
      <div className="result-card__bar">
        <span className="status-pill status-pill--danger">
          <AlertTriangleIcon size={14} />
          Jogador na blacklist
        </span>
        <span className="case-code">CASO {player.caseCode}</span>
      </div>

      <div className="result-card__grid">
        <div className="result-profile">
          <Avatar size="xl" name={player.nickname} src={player.avatar} />
          <div className="result-profile__identity">
            <h2>{player.nickname}</h2>
            <p className="mono result-profile__id">ID {player.playerId}</p>
            <div className="chips">
              <span className={`chip chip--severity chip--${player.severity}`}>
                Gravidade {severityLabel(player.severity)}
              </span>
              <span className="chip chip--ghost">{categoryLabel(player.category)}</span>
            </div>
          </div>
        </div>

        <div className="result-reason">
          <span className="micro-label">Motivo do registro</span>
          <p>{player.reason}</p>
        </div>
      </div>

      <div className="result-card__foot">
        <span>
          <CalendarIcon size={14} />
          Registro de {formatDate(player.createdAt)}
        </span>
        <span className="result-card__verified">
          <ShieldIcon size={14} />
          Verificado pela moderação
        </span>
      </div>
    </div>
  );
}

export default function PublicHome({ recent = [], stats = {}, demoMode = false, dbIssue = false }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('idle');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const booted = useRef(false);
  const resultRef = useRef(null);

  async function runCheck(rawId) {
    const id = String(rawId ?? '')
      .trim()
      .replace(/^@/, '');

    if (!id) {
      setStatus('error');
      setError('Digite um ID WePlay para consultar.');
      return;
    }

    setStatus('loading');
    setError('');

    try {
      const response = await fetch(`/api/public/check?id=${encodeURIComponent(id)}`, {
        cache: 'no-store',
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Não foi possível consultar a blacklist agora.');
      }

      setResult(data);
      setStatus(data.found ? 'found' : 'clean');

      const url = new URL(window.location.href);
      url.searchParams.set('id', data.query || id);
      window.history.replaceState(null, '', url);
    } catch (checkError) {
      setResult(null);
      setStatus('error');
      setError(checkError.message || 'Falha de conexão. Tente novamente.');
    }

    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;

    const sharedId = new URLSearchParams(window.location.search).get('id');
    if (sharedId) {
      setQuery(sharedId);
      runCheck(sharedId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    runCheck(query);
  }

  function handleRecent(entry) {
    setQuery(entry.playerId);
    runCheck(entry.playerId);
  }

  return (
    <>
      {demoMode && (
        <div className="demo-banner">
          <DatabaseIcon size={16} />
          <p>
            <strong>Modo demonstração local.</strong> Os registros exibidos são fictícios. Defina{' '}
            <code>MONGODB_URI</code> no <code>.env.local</code> para usar o MongoDB.
          </p>
        </div>
      )}

      <header className="site-header">
        <div className="container site-header__inner">
          <Brand />
          <nav className="site-nav" aria-label="Navegação principal">
            <a href="#como-funciona">Como funciona</a>
            <a href="#casos">Casos recentes</a>
            <a href="#consulta">Consultar ID</a>
          </nav>
          <div className="site-header__actions">
            <a className="btn btn--ghost btn--sm" href="/admin">
              <LockIcon size={15} />
              Painel
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="hero" id="consulta">
          <div className="hero__grid" aria-hidden="true" />
          <div className="hero__glow" aria-hidden="true" />
          <div className="container hero__inner">
            <span className="eyebrow">
              <span className="eyebrow__pulse" />
              Blacklist comunitária da WePlay
            </span>

            <h1>
              Antes do próximo recrutamento,
              <br />
              <span className="gradient-text">consulte a reputação.</span>
            </h1>

            <p className="hero__lead">
              Pesquise o ID de um jogador e veja se existe registro ativo de golpe, roubo ou
              conduta tóxica na nossa base. Rápido, gratuito e sem login.
            </p>

            <form className="search-panel" onSubmit={handleSubmit} role="search">
              <span className="search-panel__icon">
                <SearchIcon size={22} />
              </span>
              <input
                id="player-id"
                name="id"
                className="search-panel__input"
                placeholder="Digite o ID WePlay (mínimo 6 caracteres)"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
                spellCheck="false"
                inputMode="text"
                aria-label="ID WePlay para consultar"
                maxLength={300}
              />
              <button className="btn btn--primary search-panel__button" type="submit" disabled={status === 'loading'}>
                {status === 'loading' ? (
                  <>
                    <SpinnerIcon size={18} />
                    Consultando
                  </>
                ) : (
                  <>
                    Consultar
                    <ArrowRightIcon size={17} />
                  </>
                )}
              </button>
            </form>

            <p className="search-hint">
              O ID fica no seu perfil da WePlay, abaixo do nickname. Também aceita links de
              perfil e o prefixo @.
            </p>

            <div className="hero__meta">
              <span>
                <strong>{numberFormatter.format(stats.total || 0)}</strong> registros ativos
              </span>
              <span className="hero__meta-dot" />
              <span>
                <strong>{numberFormatter.format(stats.highRisk || 0)}</strong> casos de alta
                gravidade
              </span>
              <span className="hero__meta-dot" />
              <span className="hero__meta-live">
                <span className="live-dot" />
                Base consultada em tempo real
              </span>
            </div>
          </div>
        </section>

        <div className="container result-wrap" ref={resultRef}>
          {dbIssue && (
            <div className="notice notice--warn">
              <DatabaseIcon size={18} />
              <div>
                <strong>Banco de dados indisponível.</strong>
                <span>
                  O site está no ar, mas não conseguiu conectar ao MongoDB. Verifique a variável
                  MONGODB_URI.
                </span>
              </div>
            </div>
          )}

          <SearchResult status={status} result={result} error={error} query={query} />
        </div>

        <section className="section" id="como-funciona">
          <div className="container">
            <div className="section-heading">
              <span className="micro-label">Em três passos</span>
              <h2>Como a consulta funciona</h2>
              <p>Sem cadastro, sem enrolação. O histórico fica disponível para toda a comunidade.</p>
            </div>

            <div className="steps">
              <article className="step-card">
                <span className="step-card__number">01</span>
                <h3>Copie o ID</h3>
                <p>
                  Abra o perfil do jogador na WePlay, toque em “Seu ID” e copie o identificador
                  exibido abaixo do nickname (mínimo 6 caracteres).
                </p>
              </article>
              <article className="step-card">
                <span className="step-card__number">02</span>
                <h3>Consulte a base</h3>
                <p>
                  Cole o ID na busca. A consulta cruza o identificador com todos os registros
                  ativos e verifica o histórico de moderação.
                </p>
              </article>
              <article className="step-card">
                <span className="step-card__number">03</span>
                <h3>Decida com contexto</h3>
                <p>
                  Se houver registro, leia o motivo, a gravidade e a data do caso. Evidências
                  internas ficam restritas à equipe.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section section--cases" id="casos">
          <div className="container">
            <div className="section-heading section-heading--row">
              <div>
                <span className="micro-label">Histórico público</span>
                <h2>Últimos registros</h2>
              </div>
              <span className="live-badge">
                <span className="live-dot" />
                Atualizado em tempo real
              </span>
            </div>

            {recent.length === 0 ? (
              <div className="empty-state">
                <ShieldIcon size={30} />
                <h3>Nenhum caso público ainda</h3>
                <p>Assim que a moderação registrar um ID, ele aparecerá aqui.</p>
              </div>
            ) : (
              <div className="recent-grid">
                {recent.map((entry) => (
                  <button
                    key={entry.playerId}
                    type="button"
                    className="recent-card"
                    onClick={() => handleRecent(entry)}
                    aria-label={`Consultar ${entry.nickname}, ID ${entry.playerId}`}
                  >
                    <div className="recent-card__top">
                      <Avatar size="md" name={entry.nickname} src={entry.avatar} />
                      <div className="recent-card__identity">
                        <h3>{entry.nickname}</h3>
                        <p className="mono">ID {entry.playerId}</p>
                      </div>
                      <span
                        className={`severity-dot severity-dot--${entry.severity}`}
                        title={`Gravidade ${severityLabel(entry.severity)}`}
                      />
                    </div>

                    <p className="recent-card__reason">{truncate(entry.reason, 104)}</p>

                    <div className="recent-card__foot">
                      <span className={`chip chip--soft chip--${entry.severity}`}>
                        {categoryLabel(entry.category)}
                      </span>
                      <span className="recent-card__time">{entry.relative || timeAgo(entry.createdAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="admin-cta">
              <div>
                <span className="micro-label">Área restrita</span>
                <h2>Gerencie a blacklist</h2>
                <p>
                  Cadastre um ID e puxe nome e foto automaticamente do perfil público da WePlay.
                  Histórico, busca e edição em um só painel.
                </p>
              </div>
              <a className="btn btn--primary" href="/admin">
                Acessar painel
                <ArrowRightIcon size={17} />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <div className="site-footer__brand">
            <Brand />
            <p>
              Projeto independente de moderação comunitária. Não afiliado, associado ou endossado
              pela WePlay.
            </p>
          </div>
          <div className="site-footer__links">
            <a href="#como-funciona">Como funciona</a>
            <a href="/admin">Painel administrativo</a>
          </div>
          <p className="site-footer__copy">
            © {new Date().getFullYear()} WePlay Blacklist. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </>
  );
}
