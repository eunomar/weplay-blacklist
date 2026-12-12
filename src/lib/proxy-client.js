import axios from 'axios';

const IPV4_OR_V6 = /^(?:\d{1,3}\.){3}\d{1,3}$|^[0-9a-f:]+$/i;

function normalizeIp(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (IPV4_OR_V6.test(text)) return text;

  try {
    const parsed = JSON.parse(text);
    return String(parsed.ip || parsed.origin || '').trim();
  } catch {
    return '';
  }
}

function axiosProxy(proxy) {
  const config = {
    host: proxy.host,
    port: Number(proxy.port),
  };

  if (proxy.username) {
    config.auth = {
      username: proxy.username,
      password: proxy.password || '',
    };
  }

  return config;
}

export async function getDirectEgressIp() {
  const response = await fetch('https://api.ipify.org?format=json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) throw new Error(`Serviço de IP retornou HTTP ${response.status}.`);

  const data = await response.json();
  const ip = normalizeIp(data.ip);
  if (!ip) throw new Error('Não foi possível identificar o IP de saída.');
  return ip;
}

export async function testProxyConnection(proxy) {
  if (!proxy?.host || !proxy?.port) {
    throw new Error('Proxy não configurado.');
  }

  try {
    const response = await axios.get('https://ifconfig.me/ip', {
      proxy: axiosProxy(proxy),
      timeout: 15_000,
      responseType: 'text',
      transformResponse: [(data) => data],
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const ip = normalizeIp(response.data);
    if (!ip) throw new Error('O proxy respondeu, mas não retornou um IP válido.');
    return ip;
  } catch (error) {
    const status = error.response?.status;
    if (status === 407) {
      throw new Error('O proxy recusou a autenticação (HTTP 407). Confira usuário e senha.');
    }
    if (status) {
      throw new Error(`O proxy respondeu HTTP ${status}.`);
    }
    throw new Error(`Não foi possível conectar pelo proxy (${error.code || error.message}).`);
  }
}
