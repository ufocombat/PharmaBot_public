// src/components/chat/DocumentAnalysisMessage.tsx
'use client';

interface DocumentAnalysisMessageProps {
  content: string;
  timestamp: Date;
}

interface ParsedData {
  header: string;
  technicalInfo: { label: string; value: string }[];
  analysisInfo: { label: string; value: string }[];
  warning?: string;
}

function parseDocumentMessage(content: string): ParsedData | null {
  // Check if this is a document analysis message
  if (!content.includes('проиндексирован') && !content.includes('Анализ содержимого')) {
    return null;
  }

  const lines = content.split('\n');
  const result: ParsedData = {
    header: '',
    technicalInfo: [],
    analysisInfo: [],
  };

  let currentSection: 'header' | 'technical' | 'analysis' | 'warning' = 'header';

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip empty lines
    if (!trimmed) continue;

    // Header
    if (trimmed.includes('проиндексирован')) {
      result.header = trimmed;
      currentSection = 'technical';
      continue;
    }

    // Analysis section marker
    if (trimmed.includes('Анализ содержимого')) {
      currentSection = 'analysis';
      continue;
    }

    // Warning marker
    if (trimmed.includes('⚠️ Внимание')) {
      currentSection = 'warning';
      result.warning = trimmed;
      continue;
    }

    // Skip section headers (emoji lines)
    if (trimmed.startsWith('🔍') || trimmed.startsWith('📄') || trimmed.startsWith('✅')) {
      continue;
    }

    // Parse key-value pairs (format: "Label    Value")
    // Match any amount of whitespace (spaces/tabs) between label and value
    const match = trimmed.match(/^([А-Яа-яЁёA-Za-z\s]+?)\s{2,}(.+)$/);
    if (match) {
      const [, label, value] = match;
      const item = { label: label.trim(), value: value.trim() };

      if (currentSection === 'technical') {
        result.technicalInfo.push(item);
      } else if (currentSection === 'analysis') {
        result.analysisInfo.push(item);
      }
    }
  }

  console.log('📊 Parsed document message:', result);
  return result;
}

export default function DocumentAnalysisMessage({ content, timestamp }: DocumentAnalysisMessageProps) {
  const parsedData = parseDocumentMessage(content);

  // If not a document analysis message, return null (will be rendered as regular message)
  if (!parsedData) {
    console.log('⚠️ Not a valid document analysis message');
    return null;
  }

  console.log('✅ Rendering document analysis with:', {
    technicalCount: parsedData.technicalInfo.length,
    analysisCount: parsedData.analysisInfo.length
  });

  const timeString = timestamp.toLocaleTimeString('ru', {
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <div className="document-analysis-message">
      {/* Header */}
      <div className="message-header">
        {parsedData.header}
      </div>

      {/* Technical Info Section */}
      {parsedData.technicalInfo.length > 0 && (
        <div className="technical-section">
          {parsedData.technicalInfo.map((item, index) => (
            <div key={`tech-${index}`} className="info-table-row">
              <div className="info-label">{item.label}</div>
              <div className="info-value">
                {item.value}
                {item.label === 'Файл' && (
                  <button className="attach-icon" title="Скачать файл">
                    📎
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Analysis Section */}
      {parsedData.analysisInfo.length > 0 && (
        <div className="analysis-section">
          <div className="section-header">🔍 Анализ содержимого</div>
          <div className="analysis-table">
            {parsedData.analysisInfo.map((item, index) => (
              <div key={`analysis-${index}`} className="info-table-row">
                <div className="info-label">{item.label}</div>
                <div className="info-value">{item.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Warning */}
      {parsedData.warning && (
        <div className="warning-section">
          <div className="warning-message">{parsedData.warning}</div>
        </div>
      )}

      {/* Timestamp */}
      <div className="message-time">{timeString}</div>

      <style jsx>{`
        .document-analysis-message {
          background: linear-gradient(135deg, #2d5a27, #1a3d15);
          border-radius: 12px;
          padding: 20px;
          color: white;
          margin: 10px 0;
          max-width: 800px;
        }

        .message-header {
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 20px;
          color: white;
        }

        .technical-section,
        .analysis-table {
          margin: 15px 0;
        }

        .section-header {
          font-size: 16px;
          font-weight: 600;
          margin: 20px 0 15px 0;
          color: white;
        }

        .info-table-row {
          display: flex;
          margin-bottom: 8px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 6px;
          overflow: hidden;
          background: rgba(255, 255, 255, 0.05);
        }

        .info-label {
          background: rgba(0, 0, 0, 0.3);
          padding: 12px 16px;
          font-weight: 500;
          min-width: 200px;
          max-width: 200px;
          border-right: 1px solid rgba(255, 255, 255, 0.2);
          color: rgba(255, 255, 255, 0.9);
          display: flex;
          align-items: center;
        }

        .info-value {
          padding: 12px 16px;
          flex: 1;
          font-weight: 600;
          color: white;
          display: flex;
          align-items: center;
          justify-content: space-between;
          word-break: break-word;
        }

        .attach-icon {
          background: none;
          border: none;
          color: rgba(255, 255, 255, 0.7);
          cursor: pointer;
          padding: 4px 8px;
          margin-left: 10px;
          font-size: 16px;
          transition: all 0.2s;
        }

        .attach-icon:hover {
          color: white;
          transform: scale(1.1);
        }

        .warning-section {
          margin-top: 15px;
          padding: 12px;
          background: rgba(255, 193, 7, 0.2);
          border: 1px solid rgba(255, 193, 7, 0.5);
          border-radius: 6px;
        }

        .warning-message {
          font-size: 14px;
          color: #ffd54f;
        }

        .message-time {
          margin-top: 15px;
          font-size: 14px;
          color: rgba(255, 255, 255, 0.6);
        }
      `}</style>
    </div>
  );
}
