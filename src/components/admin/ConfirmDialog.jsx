'use client';

import { useEffect } from 'react';

import Avatar from '@/components/Avatar';
import { AlertTriangleIcon, SpinnerIcon, TrashIcon } from '@/components/icons';

export default function ConfirmDialog({ entry, loading = false, onCancel, onConfirm }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !loading) onCancel();
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [loading, onCancel]);

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel();
      }}
    >
      <div
        className="confirm-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <span className="confirm-card__icon">
          <AlertTriangleIcon size={26} />
        </span>

        <h2 id="confirm-title">Remover registro?</h2>
        <p>
          O ID sairá imediatamente da consulta pública. Esta ação não pode ser desfeita.
        </p>

        <div className="confirm-card__player">
          <Avatar size="sm" name={entry.nickname} src={entry.avatar} />
          <div>
            <strong>{entry.nickname}</strong>
            <span className="mono">ID {entry.playerId}</span>
          </div>
          <span className="case-code">{entry.caseCode}</span>
        </div>

        <div className="confirm-card__actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={loading}>
            Cancelar
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={loading}>
            {loading ? (
              <>
                <SpinnerIcon size={17} />
                Removendo…
              </>
            ) : (
              <>
                <TrashIcon size={16} />
                Remover
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
