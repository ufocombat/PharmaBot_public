// src/types/question.ts

// Question model
export interface Question {
  id: string;
  setId: string;
  title: string;
  prompt: string;
  required: boolean;
  order: number;
  status: 'active' | 'disabled';
  createdAt: string;
  updatedAt: string;
}

// Question Set model
export interface QuestionSet {
  id: string;
  title: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  questionsCount: number;
}

// Question Set with questions
export interface QuestionSetWithQuestions extends QuestionSet {
  questionItems: Question[];
}

// Create/Update DTOs
export interface QuestionSetCreate {
  title: string;
  description?: string;
}

export interface QuestionSetUpdate {
  title?: string;
  description?: string;
}

export interface QuestionCreate {
  title: string;
  prompt: string;
  required?: boolean;
}

export interface QuestionUpdate {
  title?: string;
  prompt?: string;
  required?: boolean;
}

export interface QuestionReorderRequest {
  order: string[];
}
