export type SourceMode = 'gemini' | 'mock';
export type AttemptStatus = 'in_progress' | 'submitted';

export interface Quiz {
  id: string;
  owner_id: string;
  topic: string;
  source_text: string;
  source_mode: SourceMode;
  question_count: number;
  created_at: string; // ISO string in client/local model
}

export interface Question {
  id: string;
  quiz_id: string;
  owner_id: string;
  order_index: number;
  stem: string;
  options: [string, string, string, string];
  correct_index: number; // 0..3
  explanation: string;
}

export interface Attempt {
  id: string;
  quiz_id: string;
  user_id: string;
  status: AttemptStatus;
  score: number;
  total: number;
  created_at: string;
  submitted_at: string | null;
}

export interface Answer {
  id: string;
  attempt_id: string;
  quiz_id: string;
  user_id: string;
  question_id: string;
  selected_index: number; // 0..3
}

export interface GeneratedQuestionDraft {
  stem: string;
  options: [string, string, string, string];
  correct_index: number;
  explanation: string;
}

export interface QuizWithQuestions {
  quiz: Quiz;
  questions: Question[];
}

export interface QuizSummary extends Quiz {
  best_score: number | null;
  best_total: number | null;
  attempt_count: number;
}

export interface AttemptAnswerDetail {
  question: Question;
  selected_index: number;
  is_correct: boolean;
}

export interface AttemptResults {
  attempt: Attempt;
  quiz: Quiz;
  items: AttemptAnswerDetail[];
}

export type ServiceResult<T> =
  | { ok: true; data: T; error: null }
  | { ok: false; data: null; error: string };

export interface AppUser {
  uid: string;
  displayName: string;
  email: string | null;
  isGuest: boolean;
}

export interface TestCaseResult {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}
