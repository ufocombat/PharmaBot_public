// src/components/chat/TypingIndicator.tsx
'use client';

import { Loader2 } from 'lucide-react';

interface TypingIndicatorProps {
  content?: string;
}

export default function TypingIndicator({ content = 'Печатает...' }: TypingIndicatorProps) {
  return (
    <div className="flex items-start gap-3 mb-4 animate-fade-in">
      {/* AI Avatar */}
      <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-semibold text-sm">
        AI
      </div>

      {/* Typing bubble */}
      <div className="flex-1 bg-gray-700 rounded-lg px-4 py-3 max-w-3xl">
        <div className="flex items-center gap-2 text-gray-300">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">{content}</span>
        </div>
      </div>
    </div>
  );
}
