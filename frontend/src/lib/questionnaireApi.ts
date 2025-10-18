// src/lib/questionnaireApi.ts
import api from './api';

export interface QuestionAnswer {
  questionIndex: number;
  questionId: string;
  questionTitle: string;
  questionPrompt: string;
  answer: string;
}

export interface QuestionnaireProcessResponse {
  questionSetId: string;
  questionSetTitle: string;
  totalQuestions: number;
  answers: QuestionAnswer[];
}

export interface QuestionnaireProcessRequest {
  chatId: string;
  questionSetId: string;
}

export interface AddQuestionRequest {
  chatId: string;
  questionText: string;
  answerText: string;
}

export interface AddQuestionResponse {
  success: boolean;
  message: string;
  data: {
    message_id: string;
    questionnaire_name: string;
    question_number: number;
    question_id: string;
    total_questions: number;
    updated_questionnaire: any;
  };
}

export const questionnaireApi = {
  /**
   * Process a complete questionnaire and get all answers
   */
  async processQuestionnaire(
    request: QuestionnaireProcessRequest
  ): Promise<QuestionnaireProcessResponse> {
    const response = await api.post<QuestionnaireProcessResponse>(
      '/questionnaire/process',
      {
        chat_id: request.chatId,
        question_set_id: request.questionSetId
      }
    );
    return response.data;
  },

  /**
   * Add a question to the last completed questionnaire in the chat
   */
  async addQuestionToQuestionnaire(
    request: AddQuestionRequest
  ): Promise<AddQuestionResponse> {
    const response = await api.post<AddQuestionResponse>(
      '/questionnaire/add-question',
      {
        chat_id: request.chatId,
        question_text: request.questionText,
        answer_text: request.answerText
      }
    );
    return response.data;
  }
};
