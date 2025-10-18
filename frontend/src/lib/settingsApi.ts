// src/lib/settingsApi.ts
import api from './api';

export interface ModelSettings {
  llm_model: string;
  embedding_model: string;
}

export interface AvailableModels {
  llm_models: string[];
  embedding_models: string[];
}

export interface GoogleDriveSettings {
  folder_id: string | null;
  enabled: boolean;
}

export const settingsApi = {
  async getAvailableModels(): Promise<AvailableModels> {
    const response = await api.get<AvailableModels>('/settings/models');
    return response.data;
  },

  async getCurrentModels(): Promise<ModelSettings> {
    const response = await api.get<ModelSettings>('/settings/models/current');
    return response.data;
  },

  async updateModels(settings: ModelSettings): Promise<ModelSettings> {
    const response = await api.post<ModelSettings>('/settings/models', settings);
    return response.data;
  },

  async getGoogleDriveSettings(): Promise<GoogleDriveSettings> {
    const response = await api.get<GoogleDriveSettings>('/settings/gdrive');
    return response.data;
  },

  async updateGoogleDriveSettings(settings: GoogleDriveSettings): Promise<GoogleDriveSettings> {
    const response = await api.put<GoogleDriveSettings>('/settings/gdrive', settings);
    return response.data;
  },

  async testGoogleDriveConnection(): Promise<{ success: boolean; message: string; folder_id: string }> {
    const response = await api.post('/settings/gdrive/test');
    return response.data;
  }
};
