import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { getAdminContextFromRequest } from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = await getAdminContextFromRequest(request);
    return noStoreJson({
      authenticated: Boolean(user),
      user,
    });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
