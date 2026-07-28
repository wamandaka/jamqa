import { AISummary } from '@jamdev/shared';

export interface IAISummaryProvider {
  /**
   * Generates an automated AI summary and root cause analysis
   * based on console errors, network failures, and DOM state.
   */
  generateReportSummary(reportId: string, reportPayload: any): Promise<AISummary>;
}
