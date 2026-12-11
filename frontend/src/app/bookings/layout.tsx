import { Suspense, type ReactNode } from 'react';
import RequireAuth from '@/components/RequireAuth';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6">Checking your session...</p>}>
      <RequireAuth>{children}</RequireAuth>
    </Suspense>
  );
}