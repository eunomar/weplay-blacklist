/**
 * Regras de normalização do ID WePlay.
 *
 * A API pública da WePlay usa IDs com pelo menos 6 caracteres. O formato aceita
 * letras, números, ponto, hífen e underline (até 32 caracteres).
 */
export const ID_PATTERN = /^[0-9A-Za-z._-]{6,32}$/;

export function normalizePlayerId(raw) {
  let value = String(raw ?? '').trim();

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const fromQuery = ['id', 'uid', 'wdid', 'player', 'playerId']
        .map((key) => url.searchParams.get(key))
        .find(Boolean);

      if (fromQuery) {
        value = fromQuery.trim();
      } else {
        const segments = url.pathname.split('/').filter(Boolean);
        value = segments[segments.length - 1] || '';
      }
    } catch {
      // Mantém o valor original para a validação abaixo exibir o erro correto.
    }
  }

  if (value.startsWith('@')) value = value.slice(1).trim();
  return value;
}

export function isValidPlayerId(value) {
  return ID_PATTERN.test(String(value ?? ''));
}

export function toIdKey(value) {
  return String(value ?? '').trim().toLowerCase();
}
