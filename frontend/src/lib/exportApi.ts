// src/lib/exportApi.ts
import api from './api';
import type {
  GoogleSheetExport,
  GoogleSheetExportListResponse,
  ExportToSheetsRequest,
  ExportToSheetsResponse
} from '@/types/googleSheetExport';

export interface ExportStatusResponse {
  available: boolean;
  enabled: boolean;
  folder_configured: boolean;
  folder_id: string | null;
  message: string;
}

export const exportApi = {
  /**
   * Export questionnaire to Google Sheets
   */
  async exportToGoogleSheets(request: ExportToSheetsRequest): Promise<ExportToSheetsResponse> {
    const response = await api.post<ExportToSheetsResponse>(
      '/export/questionnaire/google-sheets',
      request
    );
    return response.data;
  },

  /**
   * Check if Google Sheets export is available
   */
  async checkExportStatus(): Promise<ExportStatusResponse> {
    const response = await api.get<ExportStatusResponse>(
      '/export/questionnaire/google-sheets/status'
    );
    return response.data;
  },

  /**
   * Get list of all Google Sheets exports
   */
  async listExports(params?: {
    skip?: number;
    limit?: number;
    search?: string;
  }): Promise<GoogleSheetExportListResponse> {
    const response = await api.get<GoogleSheetExportListResponse>(
      '/export/google-sheets',
      { params }
    );
    return response.data;
  },

  /**
   * Get a specific export by ID
   */
  async getExport(exportId: string): Promise<GoogleSheetExport> {
    const response = await api.get<GoogleSheetExport>(
      `/export/google-sheets/${exportId}`
    );
    return response.data;
  },

  /**
   * Delete an export record
   */
  async deleteExport(exportId: string): Promise<{ success: boolean; message: string }> {
    const response = await api.delete<{ success: boolean; message: string }>(
      `/export/google-sheets/${exportId}`
    );
    return response.data;
  }
};
