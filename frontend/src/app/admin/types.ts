export interface BookingSummary {
  id: string;
  userEmail: string;
  providerName: string;
  status: string;
  totalPrice: number;
  type: 'FLIGHT' | 'HOTEL';
  createdAt: string;
}

export interface BookingsResponse {
  bookings: BookingSummary[];
  total: number;
}
export interface AuditLog {
  _id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetId?: string;
  targetType?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface AuditLogsResponse {
  logs: AuditLog[];
  total: number;
  page: number;
  limit: number;
}
export interface ContentReport {
  id: string;
  reportedContentId: string;
  contentType: 'POST' | 'COMMENT';
  reason: string;
  status: 'PENDING' | 'DISMISSED' | 'RESOLVED';
}

export interface ReportsResponse {
  reports: ContentReport[];
  total: number;
}

export type ReportAction = 'DISMISS' | 'HIDE' | 'DELETE';