import { BookingSummary } from './admin-resources.interface';

/**
 * Contract that Flight Booking Module (Member 3) and Hotel Booking Module (Member 4)
 * must implement to feed data into the Admin Dashboard (Member 2).
 */
export interface IBookingAdminProvider {
  /**
   * Unique identifier for the provider type
   */
  readonly providerType: 'FLIGHT' | 'HOTEL';

  /**
   * Fetch paginated bookings for admin dashboard
   */
  findAllForAdmin(page: number, limit: number): Promise<{ bookings: BookingSummary[]; total: number }>;
}