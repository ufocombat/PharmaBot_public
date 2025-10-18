// src/components/questions/QuestionSetList.tsx
'use client';

import { QuestionSet } from '@/types/question';
import { useState } from 'react';
import { Search, Plus, MoreVertical } from 'lucide-react';

interface QuestionSetListProps {
  questionSets: QuestionSet[];
  selectedSetId?: string;
  onSelectSet: (setId: string) => void;
  onCreateSet: () => void;
  onDuplicateSet: (setId: string) => void;
  onDeleteSet: (setId: string) => void;
  isLoading?: boolean;
}

export default function QuestionSetList({
  questionSets,
  selectedSetId,
  onSelectSet,
  onCreateSet,
  onDuplicateSet,
  onDeleteSet,
  isLoading = false,
}: QuestionSetListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filteredSets = questionSets.filter((set) =>
    set.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleMenuToggle = (e: React.MouseEvent, setId: string) => {
    e.stopPropagation();
    setOpenMenuId(openMenuId === setId ? null : setId);
  };

  const handleDuplicate = (e: React.MouseEvent, setId: string) => {
    e.stopPropagation();
    setOpenMenuId(null);
    onDuplicateSet(setId);
  };

  const handleDelete = (e: React.MouseEvent, setId: string) => {
    e.stopPropagation();
    setOpenMenuId(null);
    if (confirm('Вы уверены, что хотите удалить этот набор вопросов?')) {
      onDeleteSet(setId);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="text-gray-500">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header with search and create button */}
      <div className="p-4 space-y-3 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Наборы вопросов</h2>
          <button
            onClick={onCreateSet}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
            title="Создать набор"
          >
            <Plus size={16} />
            <span>Новый набор</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск наборов..."
            className="w-full pl-9 pr-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Question sets list */}
      <div className="flex-1 overflow-y-auto p-2">
        {filteredSets.length === 0 ? (
          <div className="text-center text-gray-500 text-sm mt-8">
            {searchQuery ? 'Ничего не найдено' : 'Нет наборов вопросов'}
          </div>
        ) : (
          <div className="space-y-1">
            {filteredSets.map((set) => {
              const isActive = set.id === selectedSetId;
              const isMenuOpen = openMenuId === set.id;

              return (
                <div key={set.id} className="relative">
                  <button
                    onClick={() => onSelectSet(set.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors group ${
                      isActive
                        ? 'bg-gray-700 text-white'
                        : 'text-gray-300 hover:bg-gray-700/50 hover:text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">
                          {set.title}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {set.questionsCount} {set.questionsCount === 1 ? 'вопрос' : 'вопросов'}
                        </div>
                      </div>

                      {/* Context menu button */}
                      <div className="flex items-center">
                        <button
                          onClick={(e) => handleMenuToggle(e, set.id)}
                          className="p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-600 rounded transition-opacity"
                          title="Меню"
                        >
                          <MoreVertical size={16} />
                        </button>
                      </div>
                    </div>
                  </button>

                  {/* Context menu */}
                  {isMenuOpen && (
                    <div className="absolute right-2 top-12 z-10 w-48 bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden">
                      <button
                        onClick={(e) => handleDuplicate(e, set.id)}
                        className="w-full px-4 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
                      >
                        Дублировать
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, set.id)}
                        className="w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-red-900/20 hover:text-red-300 transition-colors"
                      >
                        Удалить
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
