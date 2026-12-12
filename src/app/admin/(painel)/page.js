import { redirect } from 'next/navigation';

import AdminDashboard from '@/components/admin/AdminDashboard';
import { getAdminContextFromCookies } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  let user = null;

  try {
    user = await getAdminContextFromCookies();
  } catch (error) {
    console.error('[admin] falha ao carregar o usuário:', error.message);
  }

  if (!user) redirect('/admin/login');

  return <AdminDashboard currentUser={user} />;
}
