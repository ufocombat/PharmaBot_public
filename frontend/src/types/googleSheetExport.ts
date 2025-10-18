/**
 * Types for Google Sheets exports
 */

export interface GoogleSheetExport {
  id: string;
  title: string;
  questionnaire_name: string | null;
  drug_name: string | null;
  spreadsheet_id: string;
  spreadsheet_url: string;
  chat_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoogleSheetExportListResponse {
  total: number;
  items: GoogleSheetExport[];
}

export interface ExportToSheetsRequest {
  questionnaire_name: string;
  questions_and_answers: Array<{
    question: string;
    answer: string;
  }>;
  chat_id?: string;
}

export interface ExportToSheetsResponse {
  success: boolean;
  spreadsheet_id: string;
  spreadsheet_url: string;
  message: string;
  folder_id?: string;
  questionnaire_name: string;
  questions_count: number;
  export_id: string;
}
