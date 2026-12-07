import { cookies } from 'next/headers';
import { apiFetch } from '../../lib/api';

export async function adminServerFetch<T>(
  path: string
): Promise<T> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('access_token');

  if (!accessToken) {
    throw new Error('Authentication required');
  }

  return apiFetch<T>(path, {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Cookie: `access_token=${encodeURIComponent(accessToken.value)}`,
    },
  });
}