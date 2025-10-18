// src/lib/documentApi.ts
import api from './api';

export interface DocumentAnalysis {
  drugName: string | null;
  activeSubstance: string | null;
  pharmacologyGroup: string | null;
  dosageForm: string | null;
  indication: string | null;
  error?: string;
}

export interface AnalysisResult {
  success: boolean;
  analysis?: DocumentAnalysis;
  error?: string;
}

export const documentApi = {
  async analyzeDocument(documentId: string): Promise<AnalysisResult> {
    const response = await api.post<AnalysisResult>(
      `/documents/${documentId}/analyze`
    );
    return response.data;
  },

  async updateMessageWithAnalysis(
    documentId: string,
    chatId: string,
    analysis: DocumentAnalysis | undefined,
    wasReused: boolean
  ): Promise<{ success: boolean; message_id: string }> {
    const response = await api.post(
      `/documents/${documentId}/update-with-analysis`,
      {
        chatId,
        analysis,
        wasReused
      }
    );
    return response.data;
  }
};
