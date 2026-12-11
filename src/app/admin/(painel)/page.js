import AdminDashboard from '@/components/admin/AdminDashboard';
import { getServerSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getServerSession();

  return <AdminDashboard userName={session?.sub || 'admin'} />;
}
