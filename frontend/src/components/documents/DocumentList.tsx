// src/components/documents/DocumentList.tsx
'use client';

import { Document } from '@/types';
import DocumentCard from './DocumentCard';
import EmptyState from '@/components/common/EmptyState';

interface DocumentListProps {
  documents: Document[];
  selectedIds?: string[];
  onSelect?: (id: string) => void;
  onDelete?: (id: string) => void;
  onRunOtk?: (id: string) => void;
}

export default function DocumentList({
  documents,
  selectedIds = [],
  onSelect,
  onDelete,
  onRunOtk
}: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <EmptyState
        icon="📄"
        title="Нет документов"
        description="Загрузите документы для начала работы"
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
      {documents.map((doc) => (
        <DocumentCard
          key={doc.id}
          document={doc}
          selected={selectedIds.includes(doc.id)}
          onSelect={onSelect}
          onDelete={onDelete}
          onRunOtk={onRunOtk}
        />
      ))}
    </div>
  );
}
