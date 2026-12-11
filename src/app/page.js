import PublicHome from '@/components/PublicHome';
import { timeAgo } from '@/lib/format';
import { getRecentPublic, getStats, isDemoMode } from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Consulta de jogadores',
  description:
    'Pesquise o ID de um jogador da WePlay e veja se há registros ativos de golpe, roubo ou conduta tóxica.',
};

export default async function HomePage() {
  let recent = [];
  let stats = { total: 0, highRisk: 0, last7Days: 0, latestAt: null };
  let dbIssue = false;

  try {
    const [recentEntries, summary] = await Promise.all([getRecentPublic(4), getStats()]);
    recent = recentEntries.map((entry) => ({
      ...entry,
      relative: timeAgo(entry.createdAt),
    }));
    stats = summary;
  } catch (error) {
    dbIssue = true;
    console.error('[home] não foi possível carregar os dados:', error.message);
  }

  return (
    <PublicHome
      recent={recent}
      stats={stats}
      demoMode={isDemoMode() && !dbIssue}
      dbIssue={dbIssue}
    />
  );
}
