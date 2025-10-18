// src/components/chat/MessageActionPanel.tsx
'use client';

import { useState } from 'react';
import { Plus, Check, Copy, Share2, Star } from 'lucide-react';

interface ActionButton {
  id: string;
  icon: React.ReactNode;
  label: string;
  activeLabel?: string;
  onClick: () => Promise<void> | void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  tooltip?: string;
}

interface MessageActionPanelProps {
  visible: boolean;
  actions: ActionButton[];
}

/**
 * MessageActionPanel - панель действий после отображения ответа
 *
 * Features:
 * - Отображается после текстового ответа с задержкой 0.3-0.5 сек
 * - Поддержка множественных кнопок (до 4-5 на десктопе)
 * - Адаптивность - вертикальный layout на мобильных
 * - Состояния: default, hover, active, loading, success
 * - Плавная анимация появления (fade-in + slide-up)
 */
export default function MessageActionPanel({
  visible,
  actions,
}: MessageActionPanelProps) {
  const [buttonStates, setButtonStates] = useState<Record<string, {
    isLoading: boolean;
    isSuccess: boolean;
  }>>({});

  const handleButtonClick = async (action: ActionButton) => {
    if (action.disabled || buttonStates[action.id]?.isLoading || buttonStates[action.id]?.isSuccess) {
      return;
    }

    try {
      setButtonStates(prev => ({
        ...prev,
        [action.id]: { isLoading: true, isSuccess: false }
      }));

      await action.onClick();

      setButtonStates(prev => ({
        ...prev,
        [action.id]: { isLoading: false, isSuccess: true }
      }));

      // Reset success state after 2 seconds
      setTimeout(() => {
        setButtonStates(prev => ({
          ...prev,
          [action.id]: { isLoading: false, isSuccess: false }
        }));
      }, 2000);

    } catch (error) {
      console.error(`Error executing action ${action.id}:`, error);
      setButtonStates(prev => ({
        ...prev,
        [action.id]: { isLoading: false, isSuccess: false }
      }));
    }
  };

  if (!visible) return null;

  return (
    <div
      className="message-action-panel mt-3 animate-fade-in-up"
      style={{
        animationDelay: '0.3s',
        animationFillMode: 'backwards'
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((action) => {
          const state = buttonStates[action.id] || { isLoading: false, isSuccess: false };
          const isPrimary = action.variant === 'primary';

          return (
            <button
              key={action.id}
              onClick={() => handleButtonClick(action)}
              disabled={action.disabled || state.isLoading || state.isSuccess}
              className={`
                action-button inline-flex items-center gap-2 px-4 py-2
                rounded-lg font-semibold text-sm
                transition-all duration-200
                min-h-[44px] min-w-[44px]
                ${isPrimary
                  ? state.isSuccess
                    ? 'bg-green-900/40 text-green-300 border-2 border-green-700'
                    : 'bg-gray-800 text-green-400 border-2 border-green-600 hover:bg-green-600 hover:text-white hover:border-green-500'
                  : state.isSuccess
                    ? 'bg-green-900/40 text-green-300 border border-green-700'
                    : 'bg-gray-800/60 text-gray-300 border border-gray-600 hover:bg-gray-700 hover:text-white hover:border-gray-500'
                }
                ${!state.isSuccess && !state.isLoading ? 'hover:-translate-y-0.5 hover:shadow-lg' : ''}
                disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
              `}
              title={action.tooltip || action.label}
            >
              {state.isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span className="hidden sm:inline">Загрузка...</span>
                </>
              ) : state.isSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  <span className="hidden sm:inline">{action.activeLabel || 'Готово'}</span>
                </>
              ) : (
                <>
                  {action.icon}
                  <span className="hidden sm:inline">{action.label}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Utility function to create standard action buttons
 */
export function createActionButton(
  id: string,
  type: 'add' | 'copy' | 'share' | 'favorite',
  onClick: () => Promise<void> | void,
  options?: {
    disabled?: boolean;
    variant?: 'primary' | 'secondary';
    tooltip?: string;
  }
): ActionButton {
  const configs = {
    add: {
      icon: <Plus className="w-4 h-4" />,
      label: 'Добавить в анкету',
      activeLabel: 'Добавлено',
      variant: 'primary' as const,
    },
    copy: {
      icon: <Copy className="w-4 h-4" />,
      label: 'Копировать',
      activeLabel: 'Скопировано',
      variant: 'secondary' as const,
    },
    share: {
      icon: <Share2 className="w-4 h-4" />,
      label: 'Поделиться',
      activeLabel: 'Поделено',
      variant: 'secondary' as const,
    },
    favorite: {
      icon: <Star className="w-4 h-4" />,
      label: 'В избранное',
      activeLabel: 'В избранном',
      variant: 'secondary' as const,
    },
  };

  const config = configs[type];

  return {
    id,
    icon: config.icon,
    label: config.label,
    activeLabel: config.activeLabel,
    onClick,
    disabled: options?.disabled || false,
    variant: options?.variant || config.variant,
    tooltip: options?.tooltip,
  };
}
