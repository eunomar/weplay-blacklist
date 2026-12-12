import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { getCollection } from '@/lib/mongo';
import { StoreError } from '@/lib/store-error';

const DEMO_FILE = path.join(process.cwd(), '.data', 'admin-users.json');

function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

function toIso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function normalizeUsername(username) {
  return String(username ?? '').trim().toLowerCase();
}

function toPublicUser(user) {
  if (!user) return null;

  return {
    username: user.username || user._id,
    name: user.name,
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    active: user.active !== false,
    createdAt: toIso(user.createdAt),
    updatedAt: toIso(user.updatedAt),
    createdBy: user.createdBy || null,
  };
}

async function readDemoUsers() {
  try {
    const parsed = JSON.parse(await readFile(DEMO_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeDemoUsers(users) {
  await mkdir(path.dirname(DEMO_FILE), { recursive: true });
  const temporary = `${DEMO_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(users, null, 2)}\n`, 'utf8');
  await rename(temporary, DEMO_FILE);
}

export async function listAdminUsers() {
  if (isDemoMode()) {
    const users = await readDemoUsers();
    return users
      .slice()
      .sort((left, right) => left.username.localeCompare(right.username))
      .map(toPublicUser);
  }

  const collection = await getCollection('admin_users');
  const users = await collection.find({}).sort({ username: 1 }).toArray();
  return users.map(toPublicUser);
}

export async function getAdminUser(username) {
  const normalized = normalizeUsername(username);
  if (!normalized) return null;

  if (isDemoMode()) {
    const users = await readDemoUsers();
    return users.find((user) => user.username === normalized) ?? null;
  }

  const collection = await getCollection('admin_users');
  const user = await collection.findOne({ _id: normalized });
  if (!user) return null;

  return {
    ...user,
    username: normalized,
    createdAt: toIso(user.createdAt),
    updatedAt: toIso(user.updatedAt),
  };
}

export async function createAdminUser(input) {
  const now = new Date();
  const user = {
    username: normalizeUsername(input.username),
    name: input.name,
    passwordHash: input.passwordHash,
    permissions: input.permissions,
    active: input.active !== false,
    createdAt: isDemoMode() ? now.toISOString() : now,
    updatedAt: isDemoMode() ? now.toISOString() : now,
    createdBy: input.createdBy || 'owner',
  };

  if (isDemoMode()) {
    const users = await readDemoUsers();
    if (users.some((item) => item.username === user.username)) {
      throw new StoreError('DUPLICATE_ADMIN', 409, 'Já existe um administrador com esse login.');
    }

    await writeDemoUsers([...users, user]);
    return toPublicUser(user);
  }

  try {
    const collection = await getCollection('admin_users');
    await collection.insertOne({ _id: user.username, ...user });
    return toPublicUser(user);
  } catch (error) {
    if (error?.code === 11000) {
      throw new StoreError('DUPLICATE_ADMIN', 409, 'Já existe um administrador com esse login.');
    }
    throw error;
  }
}

export async function updateAdminUser(username, patch) {
  const normalized = normalizeUsername(username);
  if (!normalized) return null;

  if (isDemoMode()) {
    const users = await readDemoUsers();
    const index = users.findIndex((user) => user.username === normalized);
    if (index === -1) return null;

    users[index] = {
      ...users[index],
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    await writeDemoUsers(users);
    return toPublicUser(users[index]);
  }

  const collection = await getCollection('admin_users');
  const updated = await collection.findOneAndUpdate(
    { _id: normalized },
    { $set: { ...patch, updatedAt: new Date() } },
    { returnDocument: 'after' }
  );

  if (!updated) return null;

  return toPublicUser({ ...updated, username: normalized });
}

export async function deleteAdminUser(username) {
  const normalized = normalizeUsername(username);

  if (isDemoMode()) {
    const users = await readDemoUsers();
    const next = users.filter((user) => user.username !== normalized);
    if (next.length === users.length) return false;
    await writeDemoUsers(next);
    return true;
  }

  const collection = await getCollection('admin_users');
  const result = await collection.deleteOne({ _id: normalized });
  return result.deletedCount === 1;
}
