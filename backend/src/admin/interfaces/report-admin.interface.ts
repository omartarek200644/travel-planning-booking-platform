import { ContentReport } from './admin-resources.interface';

/**
 * Contract that the Reports module must implement to feed data into the Admin Dashboard.
 */
export interface IReportAdminProvider {
  readonly providerType: 'COMMUNITY';

  findAllReportsForAdmin(page: number, limit: number): Promise<{ reports: ContentReport[]; total: number }>;

  // Returns the content the report pointed at (null when dismissed) so the admin can be audited.
  handleReportAction(
    reportId: string,
    action: 'DISMISS' | 'HIDE' | 'DELETE',
  ): Promise<{ contentType: string; contentId: string } | null>;

  // GEN-10: hide or delete any content directly.
  moderateContent(
    contentType: string,
    contentId: string,
    action: 'HIDE' | 'DELETE',
  ): Promise<{ contentType: string; contentId: string }>;

  deleteContent(contentType: string, contentId: string): Promise<void>;
}
