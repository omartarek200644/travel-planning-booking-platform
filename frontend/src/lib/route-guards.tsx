'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from './auth-context';
import { roleHome } from './role-home';

interface RouteGuardProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  requireGuest?: boolean;
  allowedRoles?: string[];
}

export function RouteGuard({
  children,
  requireAuth = false,
  requireGuest = false,
  allowedRoles,
}: RouteGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;

    if (requireAuth && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (requireGuest && user) {
      router.replace(roleHome(user.role));
      return;
    }

    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
      router.replace(roleHome(user.role));
      return;
    }
  }, [user, loading, requireAuth, requireGuest, allowedRoles, router, pathname]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (requireAuth && !user) return null;
  if (requireGuest && user) return null;
  if (allowedRoles && user && !allowedRoles.includes(user.role)) return null;

  return <>{children}</>;
}

export function withAuthGuard(
  PageComponent: React.ComponentType<any>,
  options: { requireAuth?: boolean; requireGuest?: boolean; allowedRoles?: string[] } = {}
) {
  return function GuardedPage(props: any) {
    return (
      <RouteGuard {...options}>
        <PageComponent {...props} />
      </RouteGuard>
    );
  };
}