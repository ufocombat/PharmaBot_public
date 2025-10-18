// src/types/document.ts

export type IndexStatus = 'pending' | 'indexing' | 'indexed' | 'failed';

export interface Document {
  id: string;
  name: string;
  size: number;
  file_path: string;
  uploaded_at: Date;
  is_active: boolean;
  // RAG/FAISS indexing fields
  index_status: IndexStatus;
  index_path?: string | null;
  index_created_at?: Date | null;
  index_error?: string | null;
  chunk_count?: number | null;
  embedding_model?: string;
  // Q&A processing fields
  has_processed_answers?: boolean;
  google_sheet_id?: string | null;
  google_sheet_url?: string | null;
}

export interface DocumentUploadResponse {
  id: string;
  name: string;
  size: number;
  index_status: IndexStatus;
  chunk_count?: number | null;
}

export interface IndexingStatusResponse {
  fileId: string;
  status: 'ready' | 'pending' | 'processing' | 'error';
  sizeKb?: number;
  fragments?: number;
  message?: string;
}
