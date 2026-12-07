import { redirect } from 'next/navigation';
import { ApiError } from '../../lib/api';
import { adminServerFetch } from './server-api';

interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: string;
}

export async function requireAdmin(): Promise<AdminUser> {
  let user: AdminUser;

  try {
    user = await adminServerFetch<AdminUser>('/auth/me');
  } catch (error) {
    if (
      (error instanceof ApiError && error.status === 401) ||
      (error instanceof Error &&
        error.message === 'Authentication required')
    ) {
      redirect('/login');
    }

    if (error instanceof ApiError && error.status === 403) {
      redirect('/');
    }

    throw error;
  }

  if (user.role !== 'admin') {
    redirect('/');
  }

  return user;
}