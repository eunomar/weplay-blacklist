import { redirect } from 'next/navigation';

import LoginForm from '@/components/admin/LoginForm';
import { getAdminContextFromCookies } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Acesso ao painel',
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  let user = null;

  try {
    user = await getAdminContextFromCookies();
  } catch (error) {
    console.error('[login] falha ao validar sessão:', error.message);
  }

  if (user) redirect('/admin');

  return <LoginForm />;
}
