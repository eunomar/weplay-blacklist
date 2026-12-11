import { getAdminPasswordHash, verifyPasswordHash } from '@/lib/admin-settings';
import { verifyAdminUsername, verifyEnvironmentPassword } from '@/lib/auth';

/**
 * Verifica usuário + senha. Se houver uma senha alterada no banco, ela tem
 * prioridade sobre a senha inicial definida em ADMIN_PASSWORD.
 */
export async function authenticateAdmin(username, password) {
  if (!verifyAdminUsername(username) || !password) return false;

  const storedHash = await getAdminPasswordHash();
  if (storedHash) return verifyPasswordHash(password, storedHash);

  return verifyEnvironmentPassword(password);
}

/**
 * Usado na troca de senha: valida a senha atual contra o banco (se existir)
 * ou contra a variável ADMIN_PASSWORD (primeiro acesso).
 */
export async function verifyCurrentAdminPassword(password) {
  if (!password) return false;

  const storedHash = await getAdminPasswordHash();
  if (storedHash) return verifyPasswordHash(password, storedHash);

  return verifyEnvironmentPassword(password);
}
