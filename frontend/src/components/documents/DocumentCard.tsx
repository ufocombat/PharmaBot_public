// src/components/documents/DocumentCard.tsx
'use client';

import { Document } from '@/types';
import { formatFileSize, formatDate } from '@/lib/utils';
import { useState, useRef, useEffect } from 'react';

interface DocumentCardProps {
  document: Document;
  onSelect?: (id: string) => void;
  selected?: boolean;
  onDelete?: (id: string) => void;
  onRunOtk?: (id: string) => void;
}

export default function DocumentCard({
  document: doc,
  onSelect,
  selected,
  onDelete,
  onRunOtk
}: DocumentCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      window.document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      window.document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMenu]);

  const canRunOtk = doc.has_processed_answers && doc.google_sheet_url;

  const handleMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(!showMenu);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    onDelete?.(doc.id);
  };

  const handleRunOtk = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    onRunOtk?.(doc.id);
  };

  return (
    <div
      className={`p-4 border rounded-lg cursor-pointer transition-colors relative ${
        selected
          ? 'border-blue-500 bg-blue-900/20'
          : 'border-gray-700 bg-gray-800 hover:border-gray-600'
      }`}
      onClick={() => onSelect?.(doc.id)}
    >
      <div className="flex items-start gap-3">
        <div className="text-3xl flex-shrink-0">📄</div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white truncate">{doc.name}</h3>
          <p className="text-sm text-gray-400 mt-1">
            {formatFileSize(doc.size)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {formatDate(doc.uploaded_at)}
          </p>
          {doc.google_sheet_url && (
            <p className="text-xs text-green-500 mt-1">
              ✓ Экспортировано в Sheets
            </p>
          )}
        </div>

        {/* Three dots menu */}
        <div className="relative flex-shrink-0" ref={menuRef}>
          <button
            onClick={handleMenuClick}
            className="p-1 hover:bg-gray-700 rounded transition-colors"
            title="Действия"
          >
            <svg
              className="w-5 h-5 text-gray-400"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
            </svg>
          </button>

          {/* Dropdown menu */}
          {showMenu && (
            <div className="absolute right-0 top-8 w-48 bg-gray-800 border border-gray-700 rounded-lg shadow-xl z-10">
              <div className="py-1">
                {canRunOtk ? (
                  <button
                    onClick={handleRunOtk}
                    className="w-full px-4 py-2 text-left text-sm text-white hover:bg-gray-700 flex items-center gap-2"
                  >
                    <span>🔍</span>
                    <span>Запустить ОТК</span>
                  </button>
                ) : (
                  <div
                    className="px-4 py-2 text-sm text-gray-500 flex items-center gap-2"
                    title="Сначала обработайте документ и экспортируйте в Google Sheets"
                  >
                    <span>🔍</span>
                    <span>ОТК недоступен</span>
                  </div>
                )}

                {doc.google_sheet_url && (
                  <a
                    href={doc.google_sheet_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="w-full px-4 py-2 text-left text-sm text-white hover:bg-gray-700 flex items-center gap-2 block"
                  >
                    <span>📊</span>
                    <span>Открыть в Sheets</span>
                  </a>
                )}

                <div className="border-t border-gray-700 my-1"></div>

                <button
                  onClick={handleDelete}
                  className="w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-gray-700 flex items-center gap-2"
                >
                  <span>🗑️</span>
                  <span>Удалить</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {selected && (
          <div className="text-blue-500 text-xl flex-shrink-0">✓</div>
        )}
      </div>
    </div>
  );
}
