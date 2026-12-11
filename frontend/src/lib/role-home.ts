export function roleHome(role?: string | null): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'airline_moderator':
      return '/flights/moderator';
    case 'hotel_moderator':
      return '/hotels/moderator';
    default:
      return '/';
  }
}