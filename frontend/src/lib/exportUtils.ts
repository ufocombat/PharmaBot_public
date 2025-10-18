// src/lib/exportUtils.ts
/**
 * Utilities for exporting questionnaire data to JSON format
 */

import { QuestionnaireData } from '@/types/chat';

export interface ExportData {
  questionnaire: {
    name: string;
    type: string;
    status: string;
    completion_date: string;
    total_questions: number;
    answered_questions: number;
  };
  drug_info?: {
    commercial_name?: string;
    active_substance?: string;
    dosage?: string;
    manufacturer?: string;
    document_type?: string;
  };
  questions_and_answers: Array<{
    question_id: number;
    question_text: string;
    answer: string;
    source: 'questionnaire' | 'chat';
    added_from_chat?: boolean;
    chat_timestamp?: string;
    confidence?: number;
    processing_time?: string;
  }>;
  export_info: {
    export_date: string;
    format_version: string;
    generated_by: string;
  };
}

/**
 * Extract dosage information from questionnaire answers
 */
function extractDosage(answers: Record<number, string>): string | null {
  // Search for dosage in all answers
  if (!answers) return null;
  for (const answer of Object.values(answers)) {
    const dosageMatch = answer.match(/(\d+(?:,\d+)?)\s*(мг|г|грамм)/i);
    if (dosageMatch) {
      return dosageMatch[0];
    }
  }
  return null;
}

/**
 * Extract drug name from questionnaire data
 */
function extractDrugName(data: QuestionnaireData): string {
  // Try to find drug name in first question answer
  if (!data.answers) return data.questionnaireName;
  const firstAnswer = data.answers[0];
  if (firstAnswer) {
    // Look for patterns like "препарата — НАЗВАНИЕ" or just capitalized words
    const nameMatch = firstAnswer.match(/препарата\s*[—-]\s*([А-ЯЁ][А-ЯЁ\s]+)/i);
    if (nameMatch) {
      return nameMatch[1].trim();
    }

    // Try to find capitalized words
    const capitalMatch = firstAnswer.match(/[А-ЯЁ]{3,}/);
    if (capitalMatch) {
      return capitalMatch[0];
    }
  }
  return data.questionnaireName;
}

/**
 * Extract active substance from questionnaire data
 */
function extractActiveSubstance(answers: Record<number, string>): string | null {
  // Look in answers for active substance mention
  if (!answers) return null;
  for (const answer of Object.values(answers)) {
    if (answer.toLowerCase().includes('действующее вещество')) {
      // Extract substance name (usually in lowercase after "—" or ":")
      const substanceMatch = answer.match(/[—:]\s*([а-яё\s]+(?:гидрохлорид|натрия|калия)?)/i);
      if (substanceMatch) {
        return substanceMatch[1].trim();
      }
    }
  }
  return null;
}

/**
 * Build export data structure from questionnaire data
 */
export async function buildExportData(data: QuestionnaireData): Promise<ExportData> {
  const currentDate = new Date().toISOString();
  const answeredCount = data.answers ? Object.keys(data.answers).length : 0;

  const drugName = extractDrugName(data);
  const activeSubstance = extractActiveSubstance(data.answers);
  const dosage = extractDosage(data.answers);

  return {
    questionnaire: {
      name: data.questionnaireName,
      type: 'препарат',
      status: 'completed',
      completion_date: data.completedAt || currentDate,
      total_questions: data.questions.length,
      answered_questions: answeredCount,
    },
    drug_info: {
      commercial_name: drugName,
      active_substance: activeSubstance || 'Не определено',
      dosage: dosage || 'Не определено',
      manufacturer: 'Не определено',
      document_type: 'Инструкция по медицинскому применению лекарственного препарата',
    },
    questions_and_answers: data.questions.map((question, index) => ({
      question_id: index + 1,
      question_text: question.title,
      answer: data.answers[index] || 'Нет ответа',
      source: question.addedFromChat ? 'chat' : 'questionnaire',
      added_from_chat: question.addedFromChat || false,
      chat_timestamp: question.chatTimestamp,
      confidence: question.addedFromChat ? undefined : undefined,
      processing_time: question.chatTimestamp || currentDate,
    })),
    export_info: {
      export_date: currentDate,
      format_version: '1.0',
      generated_by: 'PharmaBot Анкетирование',
    },
  };
}

/**
 * Generate filename for export
 */
export function generateFilename(data: QuestionnaireData): string {
  const drugName = extractDrugName(data);
  const date = new Date();
  const dateString = date.toISOString().split('T')[0]; // YYYY-MM-DD
  const timeString = date.toTimeString().split(' ')[0].replace(/:/g, '-'); // HH-MM-SS

  // Sanitize drug name for filename
  const safeDrugName = drugName
    .replace(/[^а-яёА-ЯЁa-zA-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  return `Анкета_${safeDrugName}_${dateString}_${timeString}.json`;
}

/**
 * Download JSON file
 */
export function downloadJSON(jsonString: string, filename: string): void {
  // Create blob with JSON data
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });

  // Create temporary download link
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.style.display = 'none';

  // Add to DOM, click, and remove
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Free memory
  window.URL.revokeObjectURL(url);
}

/**
 * Main export function
 */
export async function exportQuestionnaireToJSON(data: QuestionnaireData): Promise<void> {
  try {
    // Build export data
    const exportData = await buildExportData(data);

    // Convert to JSON with pretty formatting
    const jsonString = JSON.stringify(exportData, null, 2);

    // Generate filename and download
    const filename = generateFilename(data);
    downloadJSON(jsonString, filename);

    return Promise.resolve();
  } catch (error) {
    console.error('Ошибка экспорта:', error);
    throw new Error('Не удалось экспортировать данные анкеты');
  }
}

// ============================================================================
// Question Set Export/Import (for Question Editor)
// ============================================================================

import { QuestionSetWithQuestions } from '@/types/question';

/**
 * Export format for question sets
 */
export interface QuestionSetExport {
  questionnaire: {
    name: string;
    type: string;
    created_date: string;
    updated_date: string;
    total_questions: number;
    description?: string;
  };
  questions: Array<{
    id: string;
    title: string;
    prompt: string;
    required: boolean;
    order: number;
    status: string;
  }>;
  export_info: {
    export_date: string;
    format_version: string;
    generated_by: string;
  };
}

/**
 * Imported question data (without IDs)
 */
export interface ImportedQuestionSet {
  name: string;
  description?: string;
  questions: Array<{
    title: string;
    prompt: string;
    required: boolean;
  }>;
}

/**
 * Export a question set to JSON format
 */
export function exportQuestionSetToJson(
  questionSet: QuestionSetWithQuestions
): QuestionSetExport {
  return {
    questionnaire: {
      name: questionSet.title,
      type: 'набор вопросов',
      created_date: questionSet.createdAt,
      updated_date: questionSet.updatedAt,
      total_questions: questionSet.questionItems.length,
      description: questionSet.description,
    },
    questions: questionSet.questionItems.map((question) => ({
      id: question.id,
      title: question.title,
      prompt: question.prompt,
      required: question.required,
      order: question.order,
      status: question.status,
    })),
    export_info: {
      export_date: new Date().toISOString(),
      format_version: '1.0',
      generated_by: 'PharmaBot Редактор вопросов',
    },
  };
}

/**
 * Parse and validate imported JSON
 */
export function parseQuestionSetJson(jsonContent: string): ImportedQuestionSet {
  try {
    const data = JSON.parse(jsonContent);

    // Validate structure
    if (!data.questionnaire || !data.questions) {
      throw new Error('Неверный формат JSON: отсутствуют обязательные поля');
    }

    if (!data.questionnaire.name) {
      throw new Error('Неверный формат JSON: отсутствует название анкеты');
    }

    if (!Array.isArray(data.questions)) {
      throw new Error('Неверный формат JSON: questions должен быть массивом');
    }

    // Extract questions
    const questions = data.questions.map((q: any, index: number) => {
      if (!q.title || !q.prompt) {
        throw new Error(
          `Вопрос №${index + 1}: отсутствуют обязательные поля (title, prompt)`
        );
      }

      return {
        title: String(q.title),
        prompt: String(q.prompt),
        required: q.required !== undefined ? Boolean(q.required) : true,
      };
    });

    if (questions.length === 0) {
      throw new Error('В анкете должен быть хотя бы один вопрос');
    }

    return {
      name: String(data.questionnaire.name),
      description: data.questionnaire.description
        ? String(data.questionnaire.description)
        : undefined,
      questions,
    };
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Неверный формат JSON файла');
    }
    throw error;
  }
}

/**
 * Download question set as JSON file
 */
export function downloadQuestionSetJson(
  data: QuestionSetExport,
  filename?: string
): void {
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download =
    filename ||
    `Анкета_${data.questionnaire.name.replace(/[/\\?%*:|"<>]/g, '-')}_${
      new Date().toISOString().split('T')[0]
    }.json`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

/**
 * Read file as text
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        resolve(e.target.result as string);
      } else {
        reject(new Error('Не удалось прочитать файл'));
      }
    };
    reader.onerror = () => reject(new Error('Ошибка чтения файла'));
    reader.readAsText(file);
  });
}