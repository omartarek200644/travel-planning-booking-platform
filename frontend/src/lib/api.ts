const API_URL = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function send(path: string, init: RequestInit) {
  return fetch(`${API_URL}${path}`, {
    ...init,
    cache: 'no-store',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

const NO_RETRY_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let res = await send(path, init);

  const canRetry = !NO_RETRY_PATHS.some((p) => path.startsWith(p));

  if (res.status === 401 && canRetry) {
    const refreshed = await send('/auth/refresh', { method: 'POST' });

    if (refreshed.ok) {
      res = await send(path, init);
    }
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message ?? 'Request failed';
    throw new ApiError(res.status, message);
  }

  return data as T;
}