import crypto from 'node:crypto';
import zlib from 'node:zlib';

import axios from 'axios';

import { ID_PATTERN, normalizePlayerId } from '@/lib/player-id';

/**
 * Integração server-side com o perfil público da WePlay.
 *
 * O navegador nunca recebe a chave nem o payload criptografado: o painel chama
 * apenas /api/admin/weplay/player e esta camada consulta a WePlay.
 *
 * Fluxo baseado no mini-proxy oficial do projeto: AES-128-CBC + resposta que
 * pode vir comprimida com gzip ou deflate (hex).
 */
const AES_KEY = process.env.WEPLAY_AES_KEY || 'dvrugkq9amu7wj0s';
const ENDPOINT =
  process.env.WEPLAY_API_URL || 'https://api-br.weplayapp.com/web_user/get_recharge_info';
const COUNTRY_CODE = process.env.WEPLAY_COUNTRY_CODE || 'BR';
const LANG = process.env.WEPLAY_LANG || 'pt';
const KEY = Buffer.from(AES_KEY, 'utf8');
const CACHE_TTL_MS = 10 * 60 * 1000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36';

const cache = globalThis.__weplayCache instanceof Map ? globalThis.__weplayCache : new Map();
globalThis.__weplayCache = cache;

export class WeplayError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'WeplayError';
    this.status = status;
    this.code = code;
  }
}

function encrypt(text) {
  const cipher = crypto.createCipheriv('aes-128-cbc', KEY, KEY);
  return Buffer.concat([cipher.update(Buffer.from(text, 'utf8')), cipher.final()]).toString(
    'base64'
  );
}

function decrypt(value) {
  const decipher = crypto.createDecipheriv('aes-128-cbc', KEY, KEY);
  const raw = Buffer.concat([
    decipher.update(Buffer.from(String(value).trim(), 'base64')),
    decipher.final(),
  ]);

  if (raw[0] === 0x1f && raw[1] === 0x8b) {
    return JSON.parse(zlib.gunzipSync(raw).toString('utf8'));
  }

  const text = raw.toString('utf8').trim();
  if (/^[0-9a-fA-F]+$/.test(text) && text.length % 2 === 0) {
    return JSON.parse(zlib.inflateSync(Buffer.from(text, 'hex')).toString('utf8'));
  }

  return JSON.parse(text);
}

function normalizeNickname(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 64);
}

function normalizeAvatar(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (!url) return '';

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString().slice(0, 800);
  } catch {
    return '';
  }
}

async function queryUpstream(id, { proxy } = {}) {
  // Mesmo formato usado pelo fluxo público de recarga da WePlay:
  // wdid + país + idioma. O host padrão é o da região Brasil.
  const form = new URLSearchParams({
    wdid: id,
    country_code: COUNTRY_CODE,
    lang: LANG,
  });
  const encryptedBody = encrypt(form.toString());
  const requestHeaders = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'X-ENCRYPTED-VERSION': '3',
    'X-CA': '1',
    Accept: 'application/json',
    Origin: 'https://weplayapp.com',
    Referer: 'https://weplayapp.com/pt/recharge',
    'User-Agent': USER_AGENT,
  };

  let rawText;

  if (proxy?.host && proxy?.port) {
    try {
      const response = await axios.post(ENDPOINT, encryptedBody, {
        proxy: {
          host: proxy.host,
          port: Number(proxy.port),
          ...(proxy.username
            ? { auth: { username: proxy.username, password: proxy.password || '' } }
            : {}),
        },
        timeout: 15_000,
        responseType: 'text',
        transformResponse: [(data) => data],
        headers: requestHeaders,
      });

      rawText = response.data;
    } catch (error) {
      const status = error.response?.status;
      if (status === 407) {
        throw new WeplayError(
          502,
          'WEPLAY_PROXY_AUTH',
          'O proxy recusou a autenticação. Confira usuário e senha.'
        );
      }

      throw new WeplayError(
        502,
        'WEPLAY_PROXY_ERROR',
        status
          ? `O proxy retornou HTTP ${status} ao consultar a WePlay.`
          : `Não foi possível consultar a WePlay pelo proxy (${error.code || error.message}).`
      );
    }
  } else {
    let response;
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: requestHeaders,
        body: encryptedBody,
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      });
    } catch (error) {
      throw new WeplayError(
        502,
        'WEPLAY_UNAVAILABLE',
        `Não foi possível consultar a WePlay (${error.message}).`
      );
    }

    if (!response.ok) {
      throw new WeplayError(
        502,
        'WEPLAY_UPSTREAM_ERROR',
        `A WePlay retornou HTTP ${response.status}.`
      );
    }

    rawText = await response.text();
  }

  let json;
  try {
    json = decrypt(rawText);
  } catch {
    throw new WeplayError(502, 'WEPLAY_INVALID_RESPONSE', 'Resposta inválida da WePlay.');
  }

  const player = json && json.result;

  if (json && Number(json.code) !== 200 && !(player && player.nickname)) {
    const upstreamMessage =
      typeof json.msg === 'string' && json.msg.trim() ? json.msg.trim().slice(0, 160) : '';

    if (Number(json.code) === 4120020) {
      throw new WeplayError(
        502,
        'WEPLAY_QUERY_REJECTED',
        'A WePlay recusou a consulta. Confira o ID e tente novamente em alguns minutos.'
      );
    }

    throw new WeplayError(
      502,
      'WEPLAY_UPSTREAM_REJECTED',
      upstreamMessage
        ? `A WePlay recusou a consulta: ${upstreamMessage}`
        : 'A WePlay recusou a consulta.'
    );
  }

  if (!player) return null;

  const nickname = normalizeNickname(player.nickname);
  const avatar = normalizeAvatar(player.head_img_url);
  if (!nickname) return null;

  return { playerId: id, nickname, avatar, head_img_url: avatar };
}

/**
 * Busca nickname + avatar públicos de um ID WePlay.
 * Cache em memória por 10 minutos, inclusive para "não encontrado".
 */
export async function lookupWeplayPlayer(rawId, options = {}) {
  const fresh = Boolean(options.fresh);
  const id = normalizePlayerId(rawId);

  if (!id) {
    throw new WeplayError(400, 'WEPLAY_ID_REQUIRED', 'Informe o ID WePlay.');
  }

  if (!ID_PATTERN.test(id)) {
    throw new WeplayError(
      400,
      'WEPLAY_INVALID_ID',
      'ID WePlay inválido. Informe pelo menos 6 caracteres (letras, números, ponto, hífen ou underline).'
    );
  }

  const cached = cache.get(id);
  if (!fresh && cached && cached.expiresAt > Date.now()) {
    if (cached.value === null) {
      throw new WeplayError(
        404,
        'WEPLAY_NOT_FOUND',
        `Nenhum jogador encontrado com o ID "${id}".`
      );
    }
    return cached.value;
  }

  const value = await queryUpstream(id, { proxy: options.proxy });
  cache.set(id, { value, expiresAt: Date.now() + CACHE_TTL_MS });

  if (cache.size > 5000) {
    cache.delete(cache.keys().next().value);
  }

  if (!value) {
    throw new WeplayError(
      404,
      'WEPLAY_NOT_FOUND',
      `Nenhum jogador encontrado com o ID "${id}".`
    );
  }

  return value;
}
