import { redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Painel administrativo',
  robots: { index: false, follow: false },
};

export default async function PainelLayout({ children }) {
  const session = await getServerSession();
  if (!session) redirect('/admin/login');

  return children;
}
