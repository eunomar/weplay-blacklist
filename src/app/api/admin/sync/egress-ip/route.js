import { requireAdmin } from '@/lib/api-auth';
import { apiError, noStoreJson } from '@/lib/api';
import { getDirectEgressIp } from '@/lib/proxy-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(request) {
  const auth = await requireAdmin(request, 'sync.view');
  if (auth.error) return auth.error;

  try {
    const ip = await getDirectEgressIp();
    return noStoreJson({
      ip,
      environment: process.env.VERCEL ? 'vercel' : 'local',
    });
  } catch (error) {
    return apiError(
      `Não foi possível descobrir o IP de saída: ${error.message}`,
      502,
      'EGRESS_IP_UNAVAILABLE'
    );
  }
}
