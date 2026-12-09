export type SourceMode = 'gemini' | 'mock';
export type AttemptStatus = 'in_progress' | 'submitted';
export type QuestionStyle = 'mixed' | 'single' | 'multiple';

export const EXAM_CATEGORIES = [
  'General',
  'Class 10 Board Exam',
  'Class 12 Board Exam',
  'JEE',
  'NEET',
  'UPSC',
  'GATE',
  'SSC / Banking',
  'Coding / CS',
] as const;

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard' | 'Mixed';

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = [
  'Easy',
  'Medium',
  'Hard',
  'Mixed',
];

export const EXAM_SUBJECTS_MAP: Record<string, readonly string[]> = {
  'Class 10 Board Exam': [
    'Mathematics',
    'Science (Physics, Chemistry, Biology)',
    'Social Science',
    'English',
    'Computer Applications',
    'Full Syllabus Mixed',
  ],
  'Class 12 Board Exam': [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'Accountancy & Economics',
    'English',
    'Full Syllabus Mixed',
  ],
  JEE: ['Physics', 'Chemistry', 'Mathematics', 'Full Syllabus Mixed'],
  NEET: ['Biology (Botany & Zoology)', 'Physics', 'Chemistry', 'Full Syllabus Mixed'],
  GATE: [
    'Algorithms & Data Structures',
    'Operating Systems',
    'DBMS & SQL',
    'Computer Networks',
    'Discrete Math & Aptitude',
    'Full Syllabus Mixed',
  ],
  UPSC: [
    'Indian Polity & Constitution',
    'History & Culture',
    'Geography & Environment',
    'Economy & Science',
    'Full Syllabus Mixed',
  ],
  'SSC / Banking': [
    'Quantitative Aptitude',
    'Reasoning Ability',
    'English Comprehension',
    'General Awareness',
    'Full Syllabus Mixed',
  ],
  'Board Exams': [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'English & Social Science',
    'Full Syllabus Mixed',
  ],
  'Coding / CS': [
    'Data Structures & Algorithms',
    'Object-Oriented Programming',
    'Databases & System Design',
    'Web & Networking',
    'Full Syllabus Mixed',
  ],
  General: [
    'Quantitative Skills',
    'Logical Reasoning',
    'Science & Technology',
    'General Knowledge',
    'Full Syllabus Mixed',
  ],
};

export const EXAM_DEFAULT_MARKING: Record<
  string,
  { marksPerQuestion: number; negativeMarks: number }
> = {
  'Class 10 Board Exam': { marksPerQuestion: 1, negativeMarks: 0 },
  'Class 12 Board Exam': { marksPerQuestion: 1, negativeMarks: 0 },
  JEE: { marksPerQuestion: 4, negativeMarks: 1 },
  NEET: { marksPerQuestion: 4, negativeMarks: 1 },
  GATE: { marksPerQuestion: 2, negativeMarks: 0.67 },
  UPSC: { marksPerQuestion: 2, negativeMarks: 0.66 },
  'SSC / Banking': { marksPerQuestion: 2, negativeMarks: 0.5 },
  'Board Exams': { marksPerQuestion: 1, negativeMarks: 0 },
  'Coding / CS': { marksPerQuestion: 1, negativeMarks: 0 },
  General: { marksPerQuestion: 1, negativeMarks: 0 },
};

export interface ExamMockGenerationResponse {
  questions: GeneratedQuestionDraft[];
  sourceMode: SourceMode;
  pyqCount: number;
  aiCount: number;
  blueprintSummary: string;
}

export type AnnouncementCategory = 'Mock Test' | 'Exam Info' | 'Schedule' | 'General';

export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'Mock Test',
  'Exam Info',
  'Schedule',
  'General',
];

export interface TeacherAnnouncement {
  id: string;
  owner_id: string;
  title: string;
  message: string;
  category: AnnouncementCategory;
  author_name: string;
  quiz_id?: string;
  created_at: string;
}

export interface StudentNotificationItem {
  id: string;
  kind: 'announcement' | 'mock';
  title: string;
  message: string;
  category: string;
  authorName: string;
  createdAt: string;
  quizId?: string;
  quizMeta?: {
    questionCount: number;
    timeLimitMinutes: number;
    markingLabel: string;
    examCategory: string;
  };
}

export interface Quiz {
  id: string;
  owner_id: string;
  topic: string;
  source_text: string;
  source_mode: SourceMode;
  question_count: number;
  exam_category?: string;
  time_limit_minutes?: number;
  marks_per_question?: number;
  negative_marks?: number;
  is_published?: boolean;
  author_name?: string;
  author_role?: UserRole;
  created_at: string; // ISO string in client/local model
}

export interface Question {
  id: string;
  quiz_id: string;
  owner_id: string;
  order_index: number;
  stem: string;
  options: [string, string, string, string];
  correct_index: number; // 0..3 (primary / first correct index)
  correct_indices?: number[]; // 1..4 unique sorted indices 0..3
  explanation: string;
  is_published?: boolean;
}

export interface Attempt {
  id: string;
  quiz_id: string;
  user_id: string;
  status: AttemptStatus;
  score: number;
  total: number;
  marks_scored?: number;
  max_marks?: number;
  created_at: string;
  submitted_at: string | null;
}

export interface Answer {
  id: string;
  attempt_id: string;
  quiz_id: string;
  user_id: string;
  question_id: string;
  selected_index: number; // 0..3 (primary / first selected index)
  selected_indices?: number[]; // 1..4 unique sorted indices 0..3
}

export interface GeneratedQuestionDraft {
  stem: string;
  options: [string, string, string, string];
  correct_index: number;
  correct_indices?: number[];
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
  selected_indices?: number[];
  is_correct: boolean;
}

export interface AttemptResults {
  attempt: Attempt;
  quiz: Quiz;
  items: AttemptAnswerDetail[];
}

export function normalizeIndices(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= 3);
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

export function getCorrectIndices(
  q: Pick<Question, 'correct_index' | 'correct_indices'>
): number[] {
  const arr = normalizeIndices(q.correct_indices);
  if (arr.length > 0) return arr;
  return Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index <= 3
    ? [q.correct_index]
    : [0];
}

export function isMultiAnswerQuestion(
  q: Pick<Question, 'correct_index' | 'correct_indices'>
): boolean {
  return getCorrectIndices(q).length > 1;
}

export function normalizeAnswerSelection(val: number | number[] | undefined): number[] {
  if (Array.isArray(val)) {
    return normalizeIndices(val);
  }
  if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 3) {
    return [val];
  }
  return [];
}

export function getSelectedIndices(
  detail: Pick<AttemptAnswerDetail, 'selected_index' | 'selected_indices'>
): number[] {
  const arr = normalizeIndices(detail.selected_indices);
  if (arr.length > 0) return arr;
  return detail.selected_index >= 0 && detail.selected_index <= 3 ? [detail.selected_index] : [];
}

export function isSelectionCorrect(
  correctIndices: number[],
  selectedIndices: number[]
): boolean {
  if (correctIndices.length === 0 || correctIndices.length !== selectedIndices.length) {
    return false;
  }
  const a = [...correctIndices].sort((x, y) => x - y);
  const b = [...selectedIndices].sort((x, y) => x - y);
  return a.every((val, idx) => val === b[idx]);
}

export type ServiceResult<T> =
  | { ok: true; data: T; error: null }
  | { ok: false; data: null; error: string };

export type UserRole = 'student' | 'teacher';

export interface SignUpDetails {
  fullName: string;
  role: UserRole;
  targetExam: string;
  institute?: string;
}

export interface AppUser {
  uid: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  isGuest: boolean;
  targetExam?: string;
  institute?: string;
}

export function roundMarks(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatMarksValue(val: number): string {
  const rounded = roundMarks(val);
  if (Object.is(rounded, -0)) return '0';
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function getQuizMarking(
  quiz: Pick<Quiz, 'marks_per_question' | 'negative_marks'>
): { marksPerQuestion: number; negativeMarks: number } {
  const marksPerQuestion =
    typeof quiz.marks_per_question === 'number' && quiz.marks_per_question > 0
      ? roundMarks(quiz.marks_per_question)
      : 1;
  const negativeMarks =
    typeof quiz.negative_marks === 'number' && quiz.negative_marks > 0
      ? roundMarks(quiz.negative_marks)
      : 0;
  return { marksPerQuestion, negativeMarks };
}

export function formatMarkingSchemeLabel(
  quiz: Pick<Quiz, 'marks_per_question' | 'negative_marks'>
): string {
  const { marksPerQuestion, negativeMarks } = getQuizMarking(quiz);
  if (negativeMarks > 0) {
    return `+${formatMarksValue(marksPerQuestion)} / -${formatMarksValue(negativeMarks)}`;
  }
  if (marksPerQuestion !== 1) {
    return `+${formatMarksValue(marksPerQuestion)} per Q · No negative`;
  }
  return 'No negative marking';
}

export function calculateMarksSummary(
  quiz: Pick<Quiz, 'marks_per_question' | 'negative_marks'>,
  items: Pick<AttemptAnswerDetail, 'selected_index' | 'selected_indices' | 'is_correct'>[]
): {
  marksPerQuestion: number;
  negativeMarks: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  marksScored: number;
  maxMarks: number;
} {
  const { marksPerQuestion, negativeMarks } = getQuizMarking(quiz);
  let correctCount = 0;
  let wrongCount = 0;
  let unattemptedCount = 0;

  for (const item of items) {
    const selected = getSelectedIndices(item);
    if (selected.length === 0) {
      unattemptedCount += 1;
    } else if (item.is_correct) {
      correctCount += 1;
    } else {
      wrongCount += 1;
    }
  }

  const maxMarks = roundMarks(items.length * marksPerQuestion);
  const marksScored = roundMarks(correctCount * marksPerQuestion - wrongCount * negativeMarks);

  return {
    marksPerQuestion,
    negativeMarks,
    correctCount,
    wrongCount,
    unattemptedCount,
    marksScored,
    maxMarks,
  };
}

export interface StudentAttemptEntry {
  attempt: Attempt;
  quizId: string;
  quizTopic: string;
  examCategory: string;
  isTeacherMock: boolean;
  quizAvailable: boolean;
  marksScored: number;
  maxMarks: number;
  accuracyPct: number;
  scorePct: number;
}

export interface CategoryProgressStat {
  category: string;
  attemptsCount: number;
  totalQuestions: number;
  totalCorrect: number;
  avgScorePct: number;
  bestScorePct: number;
}

export interface StudentProgressSummary {
  totalAttempts: number;
  uniqueTestsCount: number;
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
  overallAccuracyPct: number;
  averageScorePct: number;
  bestScorePct: number;
  recentTrendDeltaPct: number | null;
  categoryStats: CategoryProgressStat[];
  entries: StudentAttemptEntry[];
}

export interface TestCaseResult {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}
