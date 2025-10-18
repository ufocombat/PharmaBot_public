// src/app/settings/page.tsx
'use client';

import { useState } from 'react';
import PromptEditor from '@/components/settings/PromptEditor';
import ModelsSettings from '@/components/settings/ModelsSettings';
import DataManagement from '@/components/settings/DataManagement';
import GoogleDriveSettings from '@/components/settings/GoogleDriveSettings';
import { Settings as SettingsIcon, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

type TabType = 'models' | 'prompt' | 'data' | 'gdrive';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('models');

  const tabs = [
    { id: 'models' as TabType, label: 'Модели', icon: '🤖' },
    { id: 'prompt' as TabType, label: 'Системный промпт', icon: '📝' },
    { id: 'gdrive' as TabType, label: 'Google Drive', icon: '📁' },
    { id: 'data' as TabType, label: 'Данные', icon: '🗄️' },
  ];

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* Header */}
      <header className="h-16 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-6 flex-shrink-0">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            title="Вернуться на главную"
          >
            <ArrowLeft className="w-5 h-5 text-gray-400 hover:text-white" />
          </Link>
          <SettingsIcon className="w-6 h-6 text-blue-400" />
          <div>
            <h2 className="text-lg font-semibold text-white">Настройки</h2>
            <p className="text-sm text-gray-400">Конфигурация системы</p>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-4xl mx-auto px-6">
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  px-4 py-3 text-sm font-medium transition-colors relative
                  ${activeTab === tab.id
                    ? 'text-blue-400'
                    : 'text-gray-400 hover:text-gray-300'
                  }
                `}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.label}
                {activeTab === tab.id && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 overflow-auto p-6">
        <div className="max-w-4xl mx-auto">
          {activeTab === 'models' && <ModelsSettings />}
          {activeTab === 'prompt' && <PromptEditor />}
          {activeTab === 'gdrive' && <GoogleDriveSettings />}
          {activeTab === 'data' && <DataManagement />}
        </div>
      </main>
    </div>
  );
}
