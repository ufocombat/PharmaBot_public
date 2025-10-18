// src/components/ui/Dropdown.tsx
'use client';

import { useState, useRef, useEffect, ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface DropdownItem {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  variant?: 'default' | 'danger';
}

interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
}

export default function Dropdown({ trigger, items, align = 'right' }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close dropdown on Escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!isOpen && triggerRef.current) {
      // Calculate position when opening
      const rect = triggerRef.current.getBoundingClientRect();
      const menuWidth = 160; // min-w-[160px]

      let left = align === 'right' ? rect.right - menuWidth : rect.left;
      let top = rect.bottom + 4; // mt-1 = 4px

      // Adjust if menu goes off screen
      if (left < 0) left = 8;
      if (left + menuWidth > window.innerWidth) {
        left = window.innerWidth - menuWidth - 8;
      }

      setMenuPosition({ top, left });
    }

    setIsOpen(!isOpen);
  };

  const handleItemClick = (item: DropdownItem, e: React.MouseEvent) => {
    e.stopPropagation();
    item.onClick();
    setIsOpen(false);
  };

  return (
    <>
      {/* Trigger */}
      <div ref={triggerRef} onClick={handleToggle} className="cursor-pointer">
        {trigger}
      </div>

      {/* Menu - rendered via Portal */}
      {isOpen &&
        typeof window !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            className="fixed z-[9999] min-w-[160px] bg-gray-700 border border-gray-600 rounded-md shadow-xl py-1"
            style={{
              top: `${menuPosition.top}px`,
              left: `${menuPosition.left}px`,
            }}
          >
            {items.map((item, index) => (
              <button
                key={index}
                onClick={(e) => handleItemClick(item, e)}
                className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 transition-colors ${
                  item.variant === 'danger'
                    ? 'text-red-400 hover:bg-red-600/20'
                    : 'text-gray-300 hover:bg-gray-600'
                }`}
              >
                {item.icon && <span className="flex-shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}