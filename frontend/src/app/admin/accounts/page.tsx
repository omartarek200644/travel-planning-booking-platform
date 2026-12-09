'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';
import { GlobalLoading } from '@/components/global-loading';
import { InlineError } from '@/components/global-error';
import { EmptyState } from '@/components/empty-state';
import styles from './accounts.module.css';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: string;
  createdAt: string;
  isActive: boolean;
}

interface UsersResponse {
  users: User[];
  total: number;
  page: number;
  limit: number;
}

function AdminAccountsPageContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;
  const [saving, setSaving] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search) params.set('search', search);
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('isActive', statusFilter);

      const cookieStore = await (await import('next/headers')).cookies();
      const accessToken = cookieStore.get('access_token');

      const response = await fetch(`${API_URL}/admin/users?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Cookie: `access_token=${encodeURIComponent(accessToken.value)}` } : {}),
        },
        credentials: 'include',
        cache: 'no-store',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to load users' }));
        throw new Error(err.message || 'Failed to load users');
      }

      const data: UsersResponse = await response.json();
      setUsers(data.users);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page, search, roleFilter, statusFilter]);

  const handleRoleChange = async (userId: string, newRole: string) => {
    setSaving(userId);
    setError('');
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      const cookieStore = await (await import('next/headers')).cookies();
      const accessToken = cookieStore.get('access_token');

      const response = await fetch(`${API_URL}/admin/users/${userId}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Cookie: `access_token=${encodeURIComponent(accessToken.value)}` } : {}),
        },
        body: JSON.stringify({ role: newRole }),
        credentials: 'include',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to update role' }));
        throw new Error(err.message || 'Failed to update role');
      }

      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setSaving(null);
    }
  };

  const handleStatusChange = async (userId: string, isActive: boolean) => {
    setSaving(userId);
    setError('');
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      const cookieStore = await (await import('next/headers')).cookies();
      const accessToken = cookieStore.get('access_token');

      const response = await fetch(`${API_URL}/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Cookie: `access_token=${encodeURIComponent(accessToken.value)}` } : {}),
        },
        body: JSON.stringify({ isActive }),
        credentials: 'include',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to update status' }));
        throw new Error(err.message || 'Failed to update status');
      }

      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (userId: string) => {
    if (!window.confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return;
    }
    setSaving(userId);
    setError('');
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      const cookieStore = await (await import('next/headers')).cookies();
      const accessToken = cookieStore.get('access_token');

      const response = await fetch(`${API_URL}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Cookie: `access_token=${encodeURIComponent(accessToken.value)}` } : {}),
        },
        credentials: 'include',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to delete user' }));
        throw new Error(err.message || 'Failed to delete user');
      }

      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setSaving(null);
    }
  };

  const roles = ['user', 'admin', 'airline_moderator', 'hotel_moderator'];
  const filteredRoles = roles.filter(r => r !== user?.role); // Don't show current user's role for self

  if (loading) {
    return <GlobalLoading message="Loading users..." fullScreen />;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Account Management</h1>
        <p>Manage user accounts and roles</p>
      </div>

      {error && <InlineError message={error} onRetry={fetchUsers} />}

      <div className={styles.filters}>
        <input
          type="search"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className={styles.searchInput}
          aria-label="Search users"
        />
        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className={styles.filterSelect}
          aria-label="Filter by role"
        >
          <option value="">All Roles</option>
          {roles.map(role => (
            <option key={role} value={role}>{role.replace('_', ' ')}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className={styles.filterSelect}
          aria-label="Filter by status"
        >
          <option value="">All Status</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon="👥"
          title="No Users Found"
          message={search || roleFilter || statusFilter ? 'Try adjusting your filters' : 'No users in the system'}
        />
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table} role="grid">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className={styles.userCell}>
                        <span className={styles.userName}>{u.fullName || u.firstName + ' ' + u.lastName}</span>
                        <span className={styles.userId}>#{u.id.slice(-8)}</span>
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        disabled={saving === u.id || u.id === user?.id}
                        className={styles.roleSelect}
                        aria-label={`Change role for ${u.fullName}`}
                      >
                        {roles.map(role => (
                          <option key={role} value={role}>{role.replace('_', ' ')}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <label className={styles.statusToggle}>
                        <input
                          type="checkbox"
                          checked={u.isActive}
                          onChange={(e) => handleStatusChange(u.id, e.target.checked)}
                          disabled={saving === u.id || u.id === user?.id}
                          className={styles.statusCheckbox}
                        />
                        <span className={styles.statusSlider} />
                        <span className={styles.statusLabel}>{u.isActive ? 'Active' : 'Inactive'}</span>
                      </label>
                    </td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div className={styles.actions}>
                        {u.id !== user?.id && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            disabled={saving === u.id}
                            className={styles.deleteBtn}
                            aria-label={`Delete ${u.fullName}`}
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.pagination}>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className={styles.pageBtn}
            >
              Previous
            </button>
            <span className={styles.pageInfo}>
              Page {page} of {Math.ceil(total / limit)}
            </span>
            <button
              onClick={() => setPage(p => Math.min(Math.ceil(total / limit), p + 1))}
              disabled={page * limit >= total}
              className={styles.pageBtn}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function AdminAccountsPage() {
  return (
    <RouteGuard requireAuth allowedRoles={['admin']}>
      <AdminAccountsPageContent />
    </RouteGuard>
  );
}