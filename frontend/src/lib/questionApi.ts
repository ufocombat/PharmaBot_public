// src/lib/questionApi.ts
import api from './api';
import {
  QuestionSet,
  QuestionSetWithQuestions,
  QuestionSetCreate,
  QuestionSetUpdate,
  Question,
  QuestionCreate,
  QuestionUpdate,
  QuestionReorderRequest,
} from '@/types/question';

export const questionApi = {
  // Question Set operations
  async listQuestionSets(
    query?: string,
    offset = 0,
    limit = 100
  ): Promise<QuestionSet[]> {
    const response = await api.get<QuestionSet[]>('/question-sets', {
      params: { query, offset, limit },
    });
    return response.data;
  },

  async getQuestionSet(
    setId: string,
    includeQuestions = false
  ): Promise<QuestionSetWithQuestions> {
    const response = await api.get<QuestionSetWithQuestions>(
      `/question-sets/${setId}`,
      {
        params: includeQuestions ? { include: 'questions' } : {},
      }
    );
    return response.data;
  },

  async createQuestionSet(data: QuestionSetCreate): Promise<QuestionSet> {
    const response = await api.post<QuestionSet>('/question-sets', data);
    return response.data;
  },

  async updateQuestionSet(
    setId: string,
    data: QuestionSetUpdate
  ): Promise<QuestionSet> {
    const response = await api.patch<QuestionSet>(
      `/question-sets/${setId}`,
      data
    );
    return response.data;
  },

  async deleteQuestionSet(setId: string): Promise<void> {
    await api.delete(`/question-sets/${setId}`);
  },

  async duplicateQuestionSet(setId: string): Promise<QuestionSet> {
    const response = await api.post<QuestionSet>(
      `/question-sets/${setId}/duplicate`
    );
    return response.data;
  },

  // Question operations
  async createQuestion(
    setId: string,
    data: QuestionCreate
  ): Promise<Question> {
    const response = await api.post<Question>(
      `/question-sets/${setId}/questions`,
      data
    );
    return response.data;
  },

  async updateQuestion(
    questionId: string,
    data: QuestionUpdate
  ): Promise<Question> {
    const response = await api.patch<Question>(
      `/questions/${questionId}`,
      data
    );
    return response.data;
  },

  async deleteQuestion(questionId: string): Promise<void> {
    await api.delete(`/questions/${questionId}`);
  },

  async duplicateQuestion(questionId: string): Promise<Question> {
    const response = await api.post<Question>(
      `/questions/${questionId}/duplicate`
    );
    return response.data;
  },

  async reorderQuestions(
    setId: string,
    data: QuestionReorderRequest
  ): Promise<{ status: string; message: string }> {
    const response = await api.patch<{ status: string; message: string }>(
      `/question-sets/${setId}/questions/reorder`,
      data
    );
    return response.data;
  },
};
