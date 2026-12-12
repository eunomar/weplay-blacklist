import {
  getAdminPasswordHash,
  setAdminPasswordHash,
  verifyPasswordHash,
} from '@/lib/admin-settings';
import { getAdminUser, updateAdminUser } from '@/lib/admin-users';
import {
  getOwnerUsername,
  getServerSession,
  getSessionFromRequest,
  verifyEnvironmentPassword,
} from '@/lib/auth';
import { ALL_PERMISSIONS } from '@/lib/permissions';

function normalizeUsername(username) {
  return String(username ?? '').trim().toLowerCase();
}

export function isOwnerUsername(username) {
  const owner = getOwnerUsername();
  return Boolean(owner && normalizeUsername(username) === normalizeUsername(owner));
}

async function resolveContext(username) {
  const normalized = normalizeUsername(username);
  if (!normalized) return null;

  if (isOwnerUsername(normalized)) {
    return {
      username: normalized,
      name: 'Administrador geral',
      role: 'owner',
      permissions: ALL_PERMISSIONS,
    };
  }

  const user = await getAdminUser(normalized);
  if (!user || user.active === false) return null;

  return {
    username: user.username,
    name: user.name,
    role: 'admin',
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
  };
}

/**
 * Autentica o administrador geral (env/banco) ou um administrador adicional.
 * Retorna o contexto do usuário ou null.
 */
export async function authenticateAdmin(username, password) {
  const normalized = normalizeUsername(username);
  if (!normalized || !password) return null;

  if (isOwnerUsername(normalized)) {
    const storedHash = await getAdminPasswordHash();
    const valid = storedHash
      ? await verifyPasswordHash(password, storedHash)
      : verifyEnvironmentPassword(password);

    if (!valid) return null;

    return {
      username: normalized,
      name: 'Administrador geral',
      role: 'owner',
      permissions: ALL_PERMISSIONS,
    };
  }

  const user = await getAdminUser(normalized);
  if (!user || user.active === false) return null;

  const valid = await verifyPasswordHash(password, user.passwordHash);
  if (!valid) return null;

  return {
    username: user.username,
    name: user.name,
    role: 'admin',
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
  };
}

export async function getAdminContextFromRequest(request) {
  const session = getSessionFromRequest(request);
  return resolveContext(session?.sub);
}

export async function getAdminContextFromCookies() {
  const session = await getServerSession();
  return resolveContext(session?.sub);
}

export async function verifyCurrentPasswordForUser(username, password) {
  if (!username || !password) return false;

  if (isOwnerUsername(username)) {
    const storedHash = await getAdminPasswordHash();
    return storedHash
      ? verifyPasswordHash(password, storedHash)
      : verifyEnvironmentPassword(password);
  }

  const user = await getAdminUser(username);
  if (!user || user.active === false) return false;

  return verifyPasswordHash(password, user.passwordHash);
}

export async function setPasswordForUser(username, passwordHash) {
  if (isOwnerUsername(username)) {
    await setAdminPasswordHash(passwordHash, username);
    return;
  }

  const updated = await updateAdminUser(username, { passwordHash });
  if (!updated) throw new Error('ADMIN_USER_NOT_FOUND');
}
