import { ContentReport } from './admin-resources.interface';

/**
 * Contract that Blog/Community Module (Member 6)
 * must implement to feed data into the Admin Dashboard (Member 2).
 */
export interface IReportAdminProvider {
  readonly providerType: 'COMMUNITY';

  findAllReportsForAdmin(page: number, limit: number): Promise<{ reports: ContentReport[]; total: number }>;
  handleReportAction(reportId: string, action: 'DISMISS' | 'HIDE' | 'DELETE'): Promise<void>;
  deleteContent(contentType: string, contentId: string): Promise<void>;
}