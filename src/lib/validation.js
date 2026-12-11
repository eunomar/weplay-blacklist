import { CATEGORY_VALUES, SEVERITY_VALUES } from '@/lib/constants';
import { MAX_EVIDENCE_IMAGES } from '@/lib/evidence-constants';
import { isValidPlayerId, normalizePlayerId } from '@/lib/player-id';

const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export const LIMITS = {
  reason: 600,
  notes: 1200,
  evidenceUrl: 800,
  nickname: 64,
  avatar: 800,
};

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(CONTROL_CHARS, '')
    .trim()
    .slice(0, maxLength);
}

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function validateEvidenceUrl(value) {
  if (!value) return { ok: true, value: '' };

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return { ok: false, error: 'O link de evidência deve começar com http:// ou https://.' };
    }
    return { ok: true, value: url.toString().slice(0, LIMITS.evidenceUrl) };
  } catch {
    return { ok: false, error: 'Informe um link de evidência válido.' };
  }
}

export function validateManualPlayer(body) {
  const source = body && typeof body === 'object' ? body : {};
  const nickname = cleanText(source.manualNickname, LIMITS.nickname);

  if (nickname.length < 2) {
    return { ok: false, error: 'Informe o nickname do jogador (mínimo 2 caracteres).' };
  }

  const avatar = cleanText(source.manualAvatar, LIMITS.avatar);

  if (avatar) {
    try {
      const parsed = new URL(avatar);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: 'A URL da foto deve começar com http:// ou https://.' };
      }
    } catch {
      return { ok: false, error: 'Informe uma URL de foto válida.' };
    }
  }

  return { ok: true, value: { nickname, avatar } };
}

const EVIDENCE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateEvidenceImageIds(value) {
  if (value === undefined || value === null) return { ok: true, value: [] };

  if (!Array.isArray(value)) {
    return { ok: false, error: 'Lista de imagens inválida.' };
  }

  if (value.length > MAX_EVIDENCE_IMAGES) {
    return {
      ok: false,
      error: `Anexe no máximo ${MAX_EVIDENCE_IMAGES} imagens.`,
    };
  }

  const ids = value.map(String);
  const unique = [...new Set(ids)];

  if (unique.length !== ids.length) {
    return { ok: false, error: 'Uma imagem foi enviada mais de uma vez.' };
  }

  if (ids.some((id) => !EVIDENCE_ID_PATTERN.test(id))) {
    return { ok: false, error: 'Identificador de imagem inválido.' };
  }

  return { ok: true, value: ids };
}

export function validatePlayerIdInput(raw) {
  const id = normalizePlayerId(raw);

  if (!id) return { ok: false, error: 'Informe o ID WePlay.' };
  if (!isValidPlayerId(id)) {
    return {
      ok: false,
      error:
        'ID inválido. Informe pelo menos 6 caracteres (letras, números, ponto, hífen ou underline).',
    };
  }

  return { ok: true, value: id };
}

/**
 * Valida os campos editoriais de uma entrada.
 * Em modo `partial`, apenas os campos enviados são validados/retornados.
 */
export function validateEntryFields(body, { partial = false } = {}) {
  const source = body && typeof body === 'object' ? body : {};
  const output = {};
  let touched = 0;

  if (!partial || has(source, 'reason')) {
    const reason = cleanText(source.reason, LIMITS.reason);
    if (reason.length < 5) {
      return { ok: false, error: 'Descreva o motivo com pelo menos 5 caracteres.' };
    }
    output.reason = reason;
    touched += 1;
  }

  if (!partial || has(source, 'category')) {
    if (!CATEGORY_VALUES.has(source.category)) {
      return { ok: false, error: 'Selecione uma categoria válida.' };
    }
    output.category = source.category;
    touched += 1;
  }

  if (!partial || has(source, 'severity')) {
    if (!SEVERITY_VALUES.has(source.severity)) {
      return { ok: false, error: 'Selecione uma gravidade válida.' };
    }
    output.severity = source.severity;
    touched += 1;
  }

  if (!partial || has(source, 'evidenceUrl')) {
    const evidence = validateEvidenceUrl(cleanText(source.evidenceUrl, LIMITS.evidenceUrl));
    if (!evidence.ok) return evidence;
    output.evidenceUrl = evidence.value;
    touched += 1;
  }

  if (!partial || has(source, 'notes')) {
    output.notes = cleanText(source.notes, LIMITS.notes);
    touched += 1;
  }

  if (partial && touched === 0) {
    return { ok: false, error: 'Nenhum campo válido para atualizar.' };
  }

  return { ok: true, value: output };
}
