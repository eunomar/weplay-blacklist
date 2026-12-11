'use client';

import { useEffect } from 'react';

import Avatar from '@/components/Avatar';
import {
  ExternalLinkIcon,
  EyeIcon,
  ShieldIcon,
  XIcon,
} from '@/components/icons';
import { categoryLabel, severityLabel } from '@/lib/constants';
import { formatDateTime } from '@/lib/format';

export default function EntryDetailsDialog({ entry, onClose }) {
  const images = Array.isArray(entry.evidenceImages) ? entry.evidenceImages : [];

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="modal-overlay details-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <article
        className="details-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-title"
      >
        <header className="details-card__head">
          <div className="details-player">
            <Avatar size="lg" name={entry.nickname} src={entry.avatar} />
            <div className="details-player__identity">
              <span className="micro-label">Registro {entry.caseCode}</span>
              <h2 id="details-title">{entry.nickname}</h2>
              <p className="mono">ID {entry.playerId}</p>
              <div className="chips">
                <span className={`chip chip--soft chip--${entry.severity}`}>
                  {categoryLabel(entry.category)}
                </span>
                <span className={`severity-badge severity-badge--${entry.severity}`}>
                  <span className="severity-badge__dot" />
                  {severityLabel(entry.severity)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar detalhes"
          >
            <XIcon size={18} />
          </button>
        </header>

        <div className="details-card__body">
          <section className="details-section">
            <span className="micro-label">Motivo do banimento</span>
            <p className="details-reason">{entry.reason}</p>
          </section>

          <section className="details-section">
            <div className="details-section__title">
              <span className="micro-label">Evidências</span>
              <span className="details-count">{images.length}/3 imagens</span>
            </div>

            {images.length > 0 ? (
              <div className="details-evidence-grid">
                {images.map((image) => (
                  <a
                    className="details-evidence"
                    href={`/api/admin/evidence/${image.id}`}
                    target="_blank"
                    rel="noreferrer"
                    key={image.id}
                    title={`Ampliar ${image.filename}`}
                  >
                    <img
                      src={`/api/admin/evidence/${image.id}`}
                      alt={`Evidência ${image.filename}`}
                      loading="lazy"
                    />
                    <span className="details-evidence__hint">
                      <EyeIcon size={14} />
                      Ampliar
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="details-empty">
                <ShieldIcon size={18} />
                Nenhuma imagem de evidência anexada a este registro.
              </div>
            )}

            {entry.evidenceUrl && (
              <a
                className="details-legacy-link"
                href={entry.evidenceUrl}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLinkIcon size={14} />
                Abrir link de evidência antigo
              </a>
            )}
          </section>

          <section className="details-section">
            <span className="micro-label">Notas internas</span>
            <p className="details-notes">
              {entry.notes?.trim() || 'Nenhuma nota interna adicionada.'}
            </p>
          </section>

          <section className="details-section">
            <span className="micro-label">Informações do caso</span>
            <div className="details-meta">
              <div>
                <span>Categoria</span>
                <strong>{categoryLabel(entry.category)}</strong>
              </div>
              <div>
                <span>Gravidade</span>
                <strong>{severityLabel(entry.severity)}</strong>
              </div>
              <div>
                <span>Registrado em</span>
                <strong>{formatDateTime(entry.createdAt)}</strong>
              </div>
              <div>
                <span>Última atualização</span>
                <strong>{formatDateTime(entry.updatedAt || entry.createdAt)}</strong>
              </div>
            </div>
          </section>
        </div>

        <footer className="details-card__foot">
          <span>
            <ShieldIcon size={14} />
            Evidências restritas à equipe de moderação
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}
