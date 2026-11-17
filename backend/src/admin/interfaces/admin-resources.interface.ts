export interface BookingSummary {
  id: string;
  userEmail: string;
  providerName: string;
  status: string;
  totalPrice: number;
  type: 'FLIGHT' | 'HOTEL';
  createdAt: Date; // Required for admin dashboard sorting
}

export interface ContentReport {
  id: string;
  reportedContentId: string;
  contentType: 'POST' | 'COMMENT';
  reason: string;
  status: 'PENDING' | 'DISMISSED' | 'RESOLVED';
}
