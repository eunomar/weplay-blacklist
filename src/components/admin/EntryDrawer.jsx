'use client';

import { useEffect, useRef, useState } from 'react';

import Avatar from '@/components/Avatar';
import {
  CheckCircleIcon,
  InfoIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  XIcon,
} from '@/components/icons';
import { CATEGORIES, SEVERITIES } from '@/lib/constants';
import { MAX_EVIDENCE_IMAGES } from '@/lib/evidence-constants';
import { prepareEvidenceImage } from '@/lib/image-prep';
import { ID_PATTERN, normalizePlayerId } from '@/lib/player-id';

export default function EntryDrawer({ mode = 'create', entry = null, onClose, onSaved }) {
  const isEdit = mode === 'edit';

  const [player, setPlayer] = useState(
    isEdit
      ? {
          playerId: entry.playerId,
          nickname: entry.nickname,
          avatar: entry.avatar || '',
        }
      : null
  );
  const [idInput, setIdInput] = useState(isEdit ? entry.playerId : '');
  const [lookupState, setLookupState] = useState(isEdit ? 'found' : 'idle');
  const [lookupError, setLookupError] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualAvatar, setManualAvatar] = useState('');

  const [reason, setReason] = useState(entry?.reason || '');
  const [category, setCategory] = useState(
    entry?.category === 'cheat' ? 'theft' : entry?.category || 'theft'
  );
  const [severity, setSeverity] = useState(entry?.severity || 'high');
  const [notes, setNotes] = useState(entry?.notes || '');

  const [existingImages, setExistingImages] = useState(
    Array.isArray(entry?.evidenceImages) ? entry.evidenceImages : []
  );
  const [newImages, setNewImages] = useState([]);
  const [evidenceError, setEvidenceError] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const idRef = useRef(null);
  const fileInputRef = useRef(null);
  const previewsRef = useRef([]);

  useEffect(() => {
    previewsRef.current = newImages.map((image) => image.preview);
  }, [newImages]);

  useEffect(
    () => () => {
      previewsRef.current.forEach((preview) => URL.revokeObjectURL(preview));
    },
    []
  );

  useEffect(() => {
    if (!isEdit) idRef.current?.focus();
  }, [isEdit]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, saving]);

  async function handleLookup() {
    const id = normalizePlayerId(idInput);

    if (!id) {
      setLookupState('error');
      setLookupError('Informe o ID WePlay.');
      return;
    }

    if (!ID_PATTERN.test(id)) {
      setLookupState('error');
      setLookupError('ID inválido. Confira o identificador e tente novamente.');
      return;
    }

    setLookupState('loading');
    setLookupError('');
    setFormError('');

    try {
      const response = await fetch('/api/admin/weplay/player', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível consultar a WePlay.');

      setPlayer(data.player);
      setLookupState('found');
      setManualMode(false);
      setManualName('');
      setManualAvatar('');
    } catch (error) {
      setPlayer(null);
      setLookupState('error');
      setLookupError(error.message);
    }
  }

  function resetPlayer() {
    setPlayer(null);
    setLookupState('idle');
    setLookupError('');
    setManualMode(false);
    setManualName('');
    setManualAvatar('');
    setReason('');
    setNotes('');
    setExistingImages([]);
    setNewImages([]);
    setEvidenceError('');
    previewsRef.current.forEach((preview) => URL.revokeObjectURL(preview));
    previewsRef.current = [];
    setFormError('');
    window.setTimeout(() => idRef.current?.focus(), 30);
  }

  async function handleFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    setEvidenceError('');

    if (!files.length) return;

    const slots = MAX_EVIDENCE_IMAGES - (existingImages.length + newImages.length);
    if (files.length > slots) {
      setEvidenceError(
        `Você pode anexar no máximo ${MAX_EVIDENCE_IMAGES} imagens no total.`
      );
      return;
    }

    const prepared = [];

    for (const file of files) {
      try {
        const preparedFile = await prepareEvidenceImage(file);
        prepared.push({
          file: preparedFile,
          preview: URL.createObjectURL(preparedFile),
        });
      } catch (error) {
        setEvidenceError(error.message);
      }
    }

    if (prepared.length) {
      setNewImages((current) => [...current, ...prepared]);
    }
  }

  function removeExistingImage(id) {
    setExistingImages((current) => current.filter((image) => image.id !== id));
  }

  function removeNewImage(index) {
    setNewImages((current) => {
      const image = current[index];
      if (image) URL.revokeObjectURL(image.preview);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  const ready = Boolean(player) || (manualMode && manualName.trim().length >= 2);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!ready) {
      setFormError(
        manualMode
          ? 'Informe o nickname do jogador para continuar.'
          : 'Consulte um ID da WePlay antes de salvar.'
      );
      return;
    }

    if (reason.trim().length < 5) {
      setFormError('Descreva o motivo com pelo menos 5 caracteres.');
      return;
    }

    setSaving(true);
    setFormError('');
    setEvidenceError('');

    try {
      let uploadedImages = [];

      if (newImages.length) {
        const formData = new FormData();
        newImages.forEach((image) => formData.append('images', image.file, image.file.name));

        const uploadResponse = await fetch('/api/admin/evidence', {
          method: 'POST',
          body: formData,
        });

        if (uploadResponse.status === 401) {
          window.location.href = '/admin/login';
          return;
        }

        const uploadData = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok) {
          throw new Error(uploadData.error || 'Não foi possível enviar as imagens.');
        }

        uploadedImages = uploadData.images || [];
        previewsRef.current.forEach((preview) => URL.revokeObjectURL(preview));
        previewsRef.current = [];
        setNewImages([]);
        setExistingImages((current) => [...current, ...uploadedImages]);
      }

      const allImages = [...existingImages, ...uploadedImages];
      const endpoint = isEdit ? `/api/admin/entries/${entry.id}` : '/api/admin/entries';
      const method = isEdit ? 'PATCH' : 'POST';
      const body = {
        reason,
        category,
        severity,
        notes,
        evidenceImageIds: allImages.map((image) => image.id),
        ...(isEdit
          ? {}
          : manualMode
            ? {
                playerId: normalizePlayerId(idInput),
                manual: true,
                manualNickname: manualName,
                manualAvatar,
              }
            : { playerId: player.playerId }),
      };

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.status === 401) {
        window.location.href = '/admin/login';
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível salvar o registro.');

      onSaved(data.entry, mode);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const canSave = ready && reason.trim().length >= 5 && !saving;

  return (
    <div className="drawer-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
      >
        <header className="drawer__head">
          <div>
            <span className="micro-label">{isEdit ? 'Editar registro' : 'Novo registro'}</span>
            <h2 id="drawer-title">{isEdit ? 'Editar entrada' : 'Adicionar à blacklist'}</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Fechar painel de cadastro"
          >
            <XIcon size={18} />
          </button>
        </header>

        <div className="drawer__steps">
          <span className="drawer__step is-active">1 · Identificar</span>
          <span className="drawer__step-line" />
          <span className={`drawer__step ${ready ? 'is-active' : ''}`}>2 · Detalhes</span>
        </div>

        <form className="drawer__form" onSubmit={handleSubmit}>
          <div className="drawer__body">
            <section className="drawer-section">
              <div className="drawer-section__head">
                <span className="drawer-section__number">01</span>
                <div>
                  <h3>Identifique o jogador</h3>
                  <p>O nome e a foto são puxados do perfil público da WePlay.</p>
                </div>
              </div>

              {!player && manualMode ? (
                <div className="manual-box">
                  <div className="manual-box__head">
                    <span className="manual-box__icon">
                      <InfoIcon size={16} />
                    </span>
                    <div>
                      <strong>Cadastro manual</strong>
                      <p>
                        ID <span className="mono">{normalizePlayerId(idInput)}</span> · a WePlay
                        não retornou este perfil.
                      </p>
                    </div>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={resetPlayer}>
                      Trocar ID
                    </button>
                  </div>

                  <div className="field">
                    <label htmlFor="manual-name">
                      Nickname do jogador <span className="field__required">*</span>
                    </label>
                    <input
                      id="manual-name"
                      className="input"
                      type="text"
                      maxLength={64}
                      value={manualName}
                      onChange={(event) => setManualName(event.target.value)}
                      placeholder="Nome exibido no perfil"
                      autoFocus
                      disabled={saving}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="manual-avatar">URL da foto (opcional)</label>
                    <input
                      id="manual-avatar"
                      className="input"
                      type="url"
                      maxLength={800}
                      value={manualAvatar}
                      onChange={(event) => setManualAvatar(event.target.value)}
                      placeholder="https://…"
                      disabled={saving}
                    />
                  </div>

                  <p className="field-hint">
                    Use apenas se você confirmou o perfil por outra fonte. Nome e foto serão
                    exibidos publicamente no registro.
                  </p>
                </div>
              ) : !player ? (
                <>
                  <div className="lookup-row">
                    <div className="input-with-icon">
                      <SearchIcon size={17} />
                      <input
                        ref={idRef}
                        className="input"
                        placeholder="Digite o ID WePlay"
                        value={idInput}
                        onChange={(event) => {
                          setIdInput(event.target.value);
                          if (lookupState === 'error') {
                            setLookupState('idle');
                            setLookupError('');
                          }
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            handleLookup();
                          }
                        }}
                        maxLength={300}
                        autoComplete="off"
                        spellCheck="false"
                        aria-label="ID WePlay"
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={handleLookup}
                      disabled={lookupState === 'loading'}
                    >
                      {lookupState === 'loading' ? (
                        <>
                          <SpinnerIcon size={17} />
                          Buscando
                        </>
                      ) : (
                        'Buscar jogador'
                      )}
                    </button>
                  </div>

                  {lookupState === 'error' && lookupError && (
                    <>
                      <div className="form-error" role="alert">
                        <InfoIcon size={16} />
                        <span>{lookupError}</span>
                      </div>
                      <div className="manual-prompt">
                        <div>
                          <strong>A WePlay não retornou este perfil.</strong>
                          <p>Você pode revisar o ID e preencher nome e foto manualmente.</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => {
                            setManualMode(true);
                            setLookupError('');
                          }}
                        >
                          Preencher manualmente
                        </button>
                      </div>
                    </>
                  )}

                  <p className="field-hint">
                    O ID aparece no perfil da WePlay, abaixo do nickname. Confira antes de
                    cadastrar.
                  </p>
                </>
              ) : (
                <div className="player-preview">
                  <Avatar size="lg" name={player.nickname} src={player.avatar} />
                  <div className="player-preview__info">
                    <strong>{player.nickname}</strong>
                    <span className="mono">ID {player.playerId}</span>
                    <span className="player-preview__status">
                      <CheckCircleIcon size={13} />
                      Perfil encontrado na WePlay
                    </span>
                  </div>
                  {!isEdit && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={resetPlayer}>
                      Trocar ID
                    </button>
                  )}
                </div>
              )}
            </section>

            {!ready && (
              <div className="drawer-locked">
                <LockIcon size={14} />
                {manualMode
                  ? 'Preencha o nickname acima para liberar os detalhes do registro.'
                  : 'Consulte um ID acima para liberar os detalhes do registro.'}
              </div>
            )}

            <section className={`drawer-section ${!ready ? 'drawer-section--disabled' : ''}`}>
              <div className="drawer-section__head">
                <span className="drawer-section__number">02</span>
                <div>
                  <h3>Detalhes do registro</h3>
                  <p>Essas informações aparecem na consulta pública, exceto notas internas.</p>
                </div>
              </div>

              <div className="field">
                <label htmlFor="entry-reason">
                  Motivo do registro <span className="field__required">*</span>
                </label>
                <textarea
                  id="entry-reason"
                  className="textarea"
                  rows={4}
                  maxLength={600}
                  placeholder="Descreva o ocorrido com objetividade: o que aconteceu, quando e qual foi o impacto."
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={!ready || saving}
                />
                <div className="field__meta">
                  <span>Mínimo de 5 caracteres. Evite dados pessoais.</span>
                  <span>{reason.length}/600</span>
                </div>
              </div>

              <div className="field">
                <label htmlFor="entry-category">Categoria</label>
                <select
                  id="entry-category"
                  className="select select--full"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  disabled={!ready || saving}
                >
                  {CATEGORIES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <span className="field__label">Gravidade</span>
                <div className="severity-picker" role="radiogroup" aria-label="Gravidade do caso">
                  {SEVERITIES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={severity === item.value}
                      className={`severity-option severity-option--${item.value} ${
                        severity === item.value ? 'is-selected' : ''
                      }`}
                      onClick={() => setSeverity(item.value)}
                      disabled={!ready || saving}
                      title={item.description}
                    >
                      <span className="severity-option__dot" />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <span className="field__label">Evidências (até 3 imagens)</span>

                <div className="evidence-grid">
                  {existingImages.map((image) => (
                    <figure className="evidence-thumb" key={image.id}>
                      <img
                        src={`/api/admin/evidence/${image.id}`}
                        alt={image.filename}
                        title={image.filename}
                        loading="lazy"
                      />
                      <button
                        type="button"
                        className="evidence-thumb__remove"
                        onClick={() => removeExistingImage(image.id)}
                        disabled={saving}
                        aria-label={`Remover ${image.filename}`}
                      >
                        <XIcon size={13} />
                      </button>
                    </figure>
                  ))}

                  {newImages.map((image, index) => (
                    <figure className="evidence-thumb" key={image.preview}>
                      <img src={image.preview} alt={image.file.name} title={image.file.name} />
                      <button
                        type="button"
                        className="evidence-thumb__remove"
                        onClick={() => removeNewImage(index)}
                        disabled={saving}
                        aria-label={`Remover ${image.file.name}`}
                      >
                        <XIcon size={13} />
                      </button>
                    </figure>
                  ))}

                  {existingImages.length + newImages.length < MAX_EVIDENCE_IMAGES && (
                    <button
                      type="button"
                      className="evidence-add"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={!ready || saving}
                    >
                      <PlusIcon size={18} />
                      <span>Anexar imagem</span>
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="evidence-input"
                  onChange={handleFiles}
                  disabled={!ready || saving}
                />

                <div className="field__meta">
                  <span>JPG, PNG ou WebP · até 1 MB por imagem.</span>
                  <span>
                    {existingImages.length + newImages.length}/{MAX_EVIDENCE_IMAGES}
                  </span>
                </div>
                <p className="field-hint">
                  As imagens ficam visíveis apenas para a equipe no painel.
                </p>

                {evidenceError && (
                  <div className="form-error" role="alert">
                    <InfoIcon size={16} />
                    <span>{evidenceError}</span>
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="entry-notes">Notas internas (opcional)</label>
                <textarea
                  id="entry-notes"
                  className="textarea"
                  rows={3}
                  maxLength={1200}
                  placeholder="Contexto extra, links de denúncia, histórico de reincidência…"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  disabled={!ready || saving}
                />
                <div className="field__meta">
                  <span>Não aparece no site público.</span>
                  <span>{notes.length}/1200</span>
                </div>
              </div>

              {formError && (
                <div className="form-error" role="alert">
                  <InfoIcon size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="drawer-note">
                <ShieldIcon size={16} />
                <p>
                  O registro é público e passa a valer imediatamente após salvar. Revise o ID, o
                  motivo e a gravidade antes de confirmar.
                </p>
              </div>
            </section>
          </div>

          <footer className="drawer__foot">
            <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={!canSave}>
              {saving ? (
                <>
                  <SpinnerIcon size={17} />
                  Salvando…
                </>
              ) : isEdit ? (
                <>
                  <PencilIcon size={16} />
                  Salvar alterações
                </>
              ) : (
                <>
                  <PlusIcon size={17} />
                  Adicionar à blacklist
                </>
              )}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  );
}
