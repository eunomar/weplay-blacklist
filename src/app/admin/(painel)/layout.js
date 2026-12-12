import { redirect } from 'next/navigation';

import { getAdminContextFromCookies } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Painel administrativo',
  robots: { index: false, follow: false },
};

export default async function PainelLayout({ children }) {
  let user = null;

  try {
    user = await getAdminContextFromCookies();
  } catch (error) {
    console.error('[admin] falha ao validar sessão:', error.message);
  }

  if (!user) redirect('/admin/login');

  return children;
}
