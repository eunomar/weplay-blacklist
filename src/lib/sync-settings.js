import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { getCollection } from '@/lib/mongo';
import { decryptSecret, encryptSecret } from '@/lib/secret-box';

const DEMO_FILE = path.join(process.cwd(), '.data', 'sync-settings.json');
const SETTINGS_ID = 'weplay_sync';

function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

function toIso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function normalize(document) {
  if (!document) return null;

  return {
    proxyHost: document.proxyHost || '',
    proxyPort: document.proxyPort ? Number(document.proxyPort) : null,
    proxyUsername: document.proxyUsername || '',
    proxyPassword: decryptSecret(document.proxyPasswordEnc),
    updatedAt: toIso(document.updatedAt),
    updatedBy: document.updatedBy || null,
  };
}

function publicSettings(settings) {
  if (!settings) {
    return {
      configured: false,
      proxyHost: '',
      proxyPort: null,
      proxyUsername: '',
      hasPassword: false,
      updatedAt: null,
      updatedBy: null,
    };
  }

  return {
    configured: Boolean(settings.proxyHost && settings.proxyPort),
    proxyHost: settings.proxyHost,
    proxyPort: settings.proxyPort,
    proxyUsername: settings.proxyUsername,
    hasPassword: Boolean(settings.proxyPassword),
    updatedAt: settings.updatedAt,
    updatedBy: settings.updatedBy,
  };
}

async function readDemoSettings() {
  try {
    return JSON.parse(await readFile(DEMO_FILE, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function writeDemoSettings(document) {
  await mkdir(path.dirname(DEMO_FILE), { recursive: true });
  const temporary = `${DEMO_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  await rename(temporary, DEMO_FILE);
}

export async function getSyncSettings() {
  if (isDemoMode()) {
    return normalize(await readDemoSettings());
  }

  const collection = await getCollection('sync_settings');
  return normalize(await collection.findOne({ _id: SETTINGS_ID }));
}

export async function getPublicSyncSettings() {
  return publicSettings(await getSyncSettings());
}

export async function saveSyncSettings(input, actor = 'admin') {
  const existing = await getSyncSettings();
  const password = String(input.password || '');
  const passwordEnc = password
    ? encryptSecret(password)
    : existing
      ? encryptSecret(existing.proxyPassword)
      : '';

  const document = {
    proxyHost: String(input.host || '').trim(),
    proxyPort: Number(input.port),
    proxyUsername: String(input.username || '').trim(),
    proxyPasswordEnc: passwordEnc,
    updatedAt: isDemoMode() ? new Date().toISOString() : new Date(),
    updatedBy: actor,
  };

  if (isDemoMode()) {
    await writeDemoSettings(document);
  } else {
    const collection = await getCollection('sync_settings');
    await collection.updateOne(
      { _id: SETTINGS_ID },
      { $set: document, $setOnInsert: { _id: SETTINGS_ID } },
      { upsert: true }
    );
  }

  return publicSettings(normalize(document));
}

export async function getProxyConfig() {
  const settings = await getSyncSettings();
  if (!settings?.proxyHost || !settings?.proxyPort) return null;

  return {
    host: settings.proxyHost,
    port: settings.proxyPort,
    username: settings.proxyUsername,
    password: settings.proxyPassword,
  };
}
