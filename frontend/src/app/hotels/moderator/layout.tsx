import { RouteGuard } from '@/lib/route-guards';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RouteGuard requireAuth allowedRoles={['hotel_moderator']}>
      {children}
    </RouteGuard>
  );
}