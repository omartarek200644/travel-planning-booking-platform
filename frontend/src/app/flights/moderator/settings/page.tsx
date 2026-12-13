'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';
import { colors, font, space } from '@/lib/theme';
import { Notice, PageHeader } from '@/components/ui';
import AirlineSettingsPanel, { type AirlineSettings } from '../AirlineSettingsPanel';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

async function apiRequest<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message ||
        (response.status === 401
          ? 'Please sign in again.'
          : 'Request failed.'),
    );
  }

  return data as T;
}

function SettingsContent() {
  const { user, loading: authLoading } = useAuth();

  const [airline, setAirline] = useState<AirlineSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;

    if (!user?.assignedAirlineId) {
      setError('No airline is assigned to this moderator account.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadAirline() {
      try {
        setLoading(true);
        setError('');

        const data = await apiRequest<AirlineSettings>(
          `/airlines/${user!.assignedAirlineId}`,
        );

        if (!cancelled) setAirline(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not load airline settings.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAirline();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  const pageWrapper = {
    color: colors.text,
    fontFamily: font.family,
  } as const;

  if (authLoading || loading) {
    return (
      <main style={{ ...pageWrapper, padding: space.xl }}>
        Loading airline settings...
      </main>
    );
  }

  return (
    <main style={pageWrapper}>
      <div
        style={{
          maxWidth: 1000,
          margin: '0 auto',
          padding: `${space.xl}px ${space.lg}px`,
        }}
      >
        <PageHeader
          title="Airline settings"
          description={
            airline ? `${airline.name} (${airline.code})` : undefined
          }
        />

        {error && <Notice tone="danger">{error}</Notice>}

        {airline && (
          <div style={{ marginTop: space.lg }}>
            <AirlineSettingsPanel
              airline={airline}
              onSaved={(updated) => setAirline(updated)}
            />
          </div>
        )}
      </div>
    </main>
  );
}

export default function AirlineSettingsPage() {
  return (
    <RouteGuard requireAuth allowedRoles={['airline_moderator']}>
      <SettingsContent />
    </RouteGuard>
  );
}