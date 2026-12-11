import { noStoreJson } from '@/lib/api';
import { getSessionFromRequest } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = getSessionFromRequest(request);
  return noStoreJson({
    authenticated: Boolean(session),
    user: session?.sub || null,
  });
}
