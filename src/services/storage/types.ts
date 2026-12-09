import type {
  Attempt,
  AttemptResults,
  GeneratedQuestionDraft,
  Question,
  QuizSummary,
  QuizWithQuestions,
  SourceMode,
} from '../../shared/types.ts';

export interface CreateQuizPayload {
  topic: string;
  source_text: string;
  source_mode: SourceMode;
  questions: GeneratedQuestionDraft[];
}

export interface QuizStorageAdapter {
  readonly kind: 'firestore' | 'local';
  createQuiz(userId: string, payload: CreateQuizPayload): Promise<QuizWithQuestions>;
  getQuizzes(userId: string): Promise<QuizSummary[]>;
  getQuiz(userId: string, quizId: string): Promise<QuizWithQuestions | null>;
  updateQuestion(
    userId: string,
    quizId: string,
    questionId: string,
    patch: GeneratedQuestionDraft
  ): Promise<Question>;
  deleteQuestion(userId: string, quizId: string, questionId: string): Promise<void>;
  deleteQuiz(userId: string, quizId: string): Promise<void>;
  startAttempt(userId: string, quizId: string): Promise<Attempt>;
  submitAttempt(
    userId: string,
    attemptId: string,
    answersByQuestionId: Record<string, number>
  ): Promise<AttemptResults>;
  getAttemptResults(userId: string, attemptId: string): Promise<AttemptResults | null>;
  getQuizAttempts(userId: string, quizId: string): Promise<Attempt[]>;
}
