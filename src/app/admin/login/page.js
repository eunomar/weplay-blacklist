import { redirect } from 'next/navigation';

import LoginForm from '@/components/admin/LoginForm';
import { getServerSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Acesso ao painel',
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) redirect('/admin');

  return <LoginForm />;
}
