import type {
  AnnouncementCategory,
  Attempt,
  AttemptResults,
  GeneratedQuestionDraft,
  Question,
  Quiz,
  QuizSummary,
  QuizWithQuestions,
  SourceMode,
  StudentAttemptEntry,
  TeacherAnnouncement,
  UserRole,
} from '../../shared/types.ts';

export interface CreateQuizPayload {
  topic: string;
  source_text: string;
  source_mode: SourceMode;
  questions: GeneratedQuestionDraft[];
  exam_category?: string;
  time_limit_minutes?: number;
  marks_per_question?: number;
  negative_marks?: number;
  is_published?: boolean;
  author_name?: string;
  author_role?: UserRole;
}

export interface SubmitAttemptOptions {
  allowPartialOnTimeout?: boolean;
}

export interface UpdateQuizSettingsPayload {
  topic: string;
  exam_category: string;
  time_limit_minutes: number;
  marks_per_question?: number;
  negative_marks?: number;
  is_published: boolean;
}

export interface CreateAnnouncementPayload {
  title: string;
  message: string;
  category: AnnouncementCategory;
  author_name: string;
  quiz_id?: string;
}

export interface QuizStorageAdapter {
  readonly kind: 'firestore' | 'local';
  createQuiz(userId: string, payload: CreateQuizPayload): Promise<QuizWithQuestions>;
  getQuizzes(userId: string): Promise<QuizSummary[]>;
  getPublishedQuizzes(userId: string): Promise<QuizSummary[]>;
  getQuiz(userId: string, quizId: string): Promise<QuizWithQuestions | null>;
  setQuizPublished(userId: string, quizId: string, isPublished: boolean): Promise<Quiz>;
  updateQuizSettings(
    userId: string,
    quizId: string,
    patch: UpdateQuizSettingsPayload
  ): Promise<Quiz>;
  addQuestion(
    userId: string,
    quizId: string,
    draft: GeneratedQuestionDraft
  ): Promise<Question>;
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
    answersByQuestionId: Record<string, number | number[]>,
    options?: SubmitAttemptOptions
  ): Promise<AttemptResults>;
  getAttemptResults(userId: string, attemptId: string): Promise<AttemptResults | null>;
  getQuizAttempts(userId: string, quizId: string): Promise<Attempt[]>;
  getStudentAttemptEntries(userId: string): Promise<StudentAttemptEntry[]>;
  getAnnouncements(userId: string): Promise<TeacherAnnouncement[]>;
  createAnnouncement(userId: string, payload: CreateAnnouncementPayload): Promise<TeacherAnnouncement>;
  deleteAnnouncement(userId: string, announcementId: string): Promise<void>;
}
