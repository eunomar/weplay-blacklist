import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { getCollection } from '@/lib/mongo';

const scrypt = promisify(scryptCallback);
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 64;
const DEMO_DIR = path.join(process.cwd(), '.data');
const DEMO_FILE = path.join(DEMO_DIR, 'admin-settings.json');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPasswordHash(password, storedHash) {
  if (!password || typeof storedHash !== 'string') return false;

  try {
    const [algorithm, n, r, p, saltHex, hashHex] = storedHash.split('$');
    if (algorithm !== 'scrypt' || !saltHex || !hashHex) return false;

    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    if (!salt.length || expected.length !== KEY_LENGTH) return false;

    const derived = await scrypt(password, salt, KEY_LENGTH, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: SCRYPT.maxmem,
    });

    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

async function readDemoSettings() {
  try {
    return JSON.parse(await readFile(DEMO_FILE, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function writeDemoSettings(settings) {
  await mkdir(DEMO_DIR, { recursive: true });
  const temporary = `${DEMO_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
  await rename(temporary, DEMO_FILE);
}

export async function getAdminPasswordHash() {
  if (isDemoMode()) {
    const settings = await readDemoSettings();
    return settings?.passwordHash || null;
  }

  const collection = await getCollection('admin_settings');
  const settings = await collection.findOne({ _id: 'admin' });
  return settings?.passwordHash || null;
}

export async function setAdminPasswordHash(passwordHash, updatedBy = 'admin') {
  if (isDemoMode()) {
    await writeDemoSettings({
      passwordHash,
      updatedAt: new Date().toISOString(),
      updatedBy,
    });
    return;
  }

  const collection = await getCollection('admin_settings');
  await collection.updateOne(
    { _id: 'admin' },
    {
      $set: {
        passwordHash,
        updatedAt: new Date(),
        updatedBy,
      },
    },
    { upsert: true }
  );
}
