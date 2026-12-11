'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export default function RequireAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading || user) return;
    const current = pathname + window.location.search;
    router.replace(`/login?next=${encodeURIComponent(current)}`);
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return <p className="p-6">Checking your session...</p>;
  }

  return <>{children}</>;
}