import {
  DIFFICULTY_LEVELS,
  EXAM_CATEGORIES,
  getCorrectIndices,
  type DifficultyLevel,
  type GeneratedQuestionDraft,
  type QuestionStyle,
} from './types.ts';

export function parseQuestionStyle(val: unknown): QuestionStyle {
  if (val === 'single' || val === 'multiple' || val === 'mixed') {
    return val;
  }
  return 'mixed';
}

export function parseDifficultyLevel(val: unknown): DifficultyLevel {
  if (typeof val === 'string' && (DIFFICULTY_LEVELS as readonly string[]).includes(val)) {
    return val as DifficultyLevel;
  }
  return 'Mixed';
}

export const MIN_NOTES_LENGTH = 200;
export const MAX_NOTES_LENGTH = 8000;
export const MAX_TOPIC_LENGTH = 80;
export const MIN_QUESTIONS_COUNT = 3;
export const MAX_QUESTIONS_COUNT = 200;

export interface QuizInputErrors {
  topic?: string;
  notes?: string;
  count?: string;
}

export function validateGenerateInput(
  notes: unknown,
  topic: unknown,
  count: unknown
): { valid: true; topic: string; notes: string; count: number } | { valid: false; message: string; fieldErrors: QuizInputErrors } {
  const fieldErrors: QuizInputErrors = {};

  const rawNotes = typeof notes === 'string' ? notes : '';
  const trimmedNotes = rawNotes.trim();
  const rawTopic = typeof topic === 'string' ? topic : '';
  const trimmedTopic = rawTopic.trim();
  const parsedCount = typeof count === 'number' ? count : Number(count);

  if (trimmedNotes.length === 0) {
    fieldErrors.notes = 'Please paste your course notes before generating a quiz.';
  } else if (trimmedNotes.length < MIN_NOTES_LENGTH) {
    fieldErrors.notes = `Notes are too short to build a quiz (minimum ${MIN_NOTES_LENGTH} characters; currently ${trimmedNotes.length}).`;
  } else if (trimmedNotes.length > MAX_NOTES_LENGTH) {
    fieldErrors.notes = `Course notes must be ${MAX_NOTES_LENGTH.toLocaleString()} characters or fewer (currently ${trimmedNotes.length.toLocaleString()}).`;
  }

  if (trimmedTopic.length === 0) {
    fieldErrors.topic = 'Please enter a quiz topic.';
  } else if (trimmedTopic.length > MAX_TOPIC_LENGTH) {
    fieldErrors.topic = `Topic must be ${MAX_TOPIC_LENGTH} characters or fewer.`;
  }

  if (!Number.isInteger(parsedCount) || parsedCount < MIN_QUESTIONS_COUNT || parsedCount > MAX_QUESTIONS_COUNT) {
    fieldErrors.count = `Number of questions must be an integer from ${MIN_QUESTIONS_COUNT} to ${MAX_QUESTIONS_COUNT}.`;
  }

  // Prioritize the exact required notes message if notes failed first
  if (fieldErrors.notes || fieldErrors.topic || fieldErrors.count) {
    const message =
      fieldErrors.notes ??
      fieldErrors.topic ??
      fieldErrors.count ??
      'Please check your quiz inputs.';
    return { valid: false, message, fieldErrors };
  }

  return {
    valid: true,
    topic: trimmedTopic,
    notes: trimmedNotes,
    count: parsedCount,
  };
}

export function validateQuestionDraft(q: unknown, index?: number): { valid: true; question: GeneratedQuestionDraft } | { valid: false; error: string } {
  const label = typeof index === 'number' ? `Question ${index + 1}` : 'Question';
  if (!q || typeof q !== 'object') {
    return { valid: false, error: `${label} is malformed.` };
  }
  const obj = q as Record<string, unknown>;
  const stem = typeof obj.stem === 'string' ? obj.stem.trim() : '';
  if (!stem || stem.length > 1000) {
    return { valid: false, error: `${label} must have a non-empty question stem (max 1,000 characters).` };
  }

  if (!Array.isArray(obj.options) || obj.options.length !== 4) {
    return { valid: false, error: `${label} must have exactly 4 answer options.` };
  }

  const cleanedOptions: string[] = [];
  for (let i = 0; i < 4; i++) {
    const opt = typeof obj.options[i] === 'string' ? (obj.options[i] as string).trim() : '';
    if (!opt || opt.length > 500) {
      return { valid: false, error: `${label}, option ${i + 1} cannot be empty (max 500 characters).` };
    }
    cleanedOptions.push(opt);
  }

  let correctIndices: number[] = [];
  if (Array.isArray(obj.correct_indices) && obj.correct_indices.length > 0) {
    const parsed: number[] = [];
    for (const item of obj.correct_indices) {
      const n = typeof item === 'number' ? item : Number(item);
      if (!Number.isInteger(n) || n < 0 || n > 3) {
        return {
          valid: false,
          error: `${label} contains an invalid correct answer index (must be 0–3).`,
        };
      }
      parsed.push(n);
    }
    correctIndices = Array.from(new Set(parsed)).sort((a, b) => a - b);
  } else {
    const correctIndex =
      typeof obj.correct_index === 'number' ? obj.correct_index : Number(obj.correct_index);
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      return { valid: false, error: `${label} must have at least one valid correct answer index (0–3).` };
    }
    correctIndices = [correctIndex];
  }

  if (correctIndices.length < 1 || correctIndices.length > 4) {
    return { valid: false, error: `${label} must have between 1 and 4 correct answers.` };
  }

  const explanation = typeof obj.explanation === 'string' ? obj.explanation.trim() : '';
  if (!explanation || explanation.length > 2000) {
    return { valid: false, error: `${label} must include a non-empty explanation (max 2,000 characters).` };
  }

  return {
    valid: true,
    question: {
      stem,
      options: [cleanedOptions[0], cleanedOptions[1], cleanedOptions[2], cleanedOptions[3]],
      correct_index: correctIndices[0],
      correct_indices: correctIndices,
      explanation,
    },
  };
}

export function shuffleQuestionOptions(question: GeneratedQuestionDraft): GeneratedQuestionDraft {
  const correctSet = new Set(getCorrectIndices(question));
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: correctSet.has(idx),
  }));

  // Fisher-Yates shuffle
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = temp;
  }

  const newCorrectIndices: number[] = [];
  indexed.forEach((item, idx) => {
    if (item.isCorrect) newCorrectIndices.push(idx);
  });

  return {
    stem: question.stem,
    options: [indexed[0].text, indexed[1].text, indexed[2].text, indexed[3].text],
    correct_index: newCorrectIndices[0] ?? 0,
    correct_indices: newCorrectIndices.length > 0 ? newCorrectIndices : [0],
    explanation: question.explanation,
  };
}

export function validateQuizQuestionsArray(
  rawQuestions: unknown,
  expectedCount?: number
): { valid: true; questions: GeneratedQuestionDraft[] } | { valid: false; error: string } {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { valid: false, error: 'AI output did not return any questions.' };
  }

  const validated: GeneratedQuestionDraft[] = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const check = validateQuestionDraft(rawQuestions[i], i);
    if (!check.valid) {
      return { valid: false, error: check.error };
    }
    validated.push(check.question);
  }

  if (typeof expectedCount === 'number' && validated.length !== expectedCount) {
    // Allow if within 3..10 when AI slightly deviates? No, strict check triggers retry once
    return {
      valid: false,
      error: `Expected ${expectedCount} questions but received ${validated.length}.`,
    };
  }

  return { valid: true, questions: validated };
}

export const MAX_MANUAL_MOCK_QUESTIONS = 200;
export const MAX_MARKS_VALUE = 20;

export function validateMarkingScheme(
  rawMarksPerQuestion: unknown,
  rawNegativeMarks: unknown
):
  | { valid: true; marksPerQuestion: number; negativeMarks: number }
  | { valid: false; message: string } {
  const parsedPositive =
    rawMarksPerQuestion === undefined || rawMarksPerQuestion === null || rawMarksPerQuestion === ''
      ? 1
      : Number(rawMarksPerQuestion);
  if (!Number.isFinite(parsedPositive) || parsedPositive <= 0 || parsedPositive > MAX_MARKS_VALUE) {
    return {
      valid: false,
      message: `Marks per correct answer must be greater than 0 and at most ${MAX_MARKS_VALUE}.`,
    };
  }

  const parsedNegative =
    rawNegativeMarks === undefined || rawNegativeMarks === null || rawNegativeMarks === ''
      ? 0
      : Number(rawNegativeMarks);
  if (!Number.isFinite(parsedNegative) || parsedNegative < 0 || parsedNegative > MAX_MARKS_VALUE) {
    return {
      valid: false,
      message: `Negative marking penalty must be between 0 and ${MAX_MARKS_VALUE}.`,
    };
  }

  return {
    valid: true,
    marksPerQuestion: Math.round(parsedPositive * 100) / 100,
    negativeMarks: Math.round(parsedNegative * 100) / 100,
  };
}

export function validateManualMockQuizInput(input: {
  topic: unknown;
  examCategory?: unknown;
  timeLimitMinutes?: unknown;
  marksPerQuestion?: unknown;
  negativeMarks?: unknown;
  instructions?: unknown;
  questions: unknown;
}):
  | {
      valid: true;
      topic: string;
      examCategory: string;
      timeLimitMinutes: number;
      marksPerQuestion: number;
      negativeMarks: number;
      sourceText: string;
      questions: GeneratedQuestionDraft[];
    }
  | { valid: false; message: string } {
  const rawTopic = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (!rawTopic) {
    return { valid: false, message: 'Please enter a mock test title or topic.' };
  }
  if (rawTopic.length > MAX_TOPIC_LENGTH) {
    return {
      valid: false,
      message: `Topic must be ${MAX_TOPIC_LENGTH} characters or fewer.`,
    };
  }

  const rawCategory =
    typeof input.examCategory === 'string' && input.examCategory.trim()
      ? input.examCategory.trim().slice(0, 40)
      : 'General';

  const parsedTimer = Number(input.timeLimitMinutes ?? 0);
  const timeLimitMinutes =
    Number.isInteger(parsedTimer) && parsedTimer >= 0 && parsedTimer <= 180 ? parsedTimer : 0;

  const markingCheck = validateMarkingScheme(input.marksPerQuestion, input.negativeMarks);
  if (!markingCheck.valid) {
    return { valid: false, message: markingCheck.message };
  }

  if (!Array.isArray(input.questions) || input.questions.length === 0) {
    return { valid: false, message: 'Add at least 1 question with 4 options.' };
  }
  if (input.questions.length > MAX_MANUAL_MOCK_QUESTIONS) {
    return {
      valid: false,
      message: `A custom mock test supports up to ${MAX_MANUAL_MOCK_QUESTIONS} questions.`,
    };
  }

  const validatedQuestions: GeneratedQuestionDraft[] = [];
  for (let i = 0; i < input.questions.length; i++) {
    const rawQ = input.questions[i] as Record<string, unknown> | null;
    const normalizedExplanation =
      rawQ && typeof rawQ.explanation === 'string' && rawQ.explanation.trim().length > 0
        ? rawQ.explanation.trim()
        : 'Answer key verified by the test creator.';

    const check = validateQuestionDraft(
      rawQ && typeof rawQ === 'object' ? { ...rawQ, explanation: normalizedExplanation } : rawQ,
      i
    );
    if (!check.valid) {
      return { valid: false, message: check.error };
    }
    validatedQuestions.push(check.question);
  }

  const rawInstructions =
    typeof input.instructions === 'string' ? input.instructions.trim() : '';
  const fallbackSummary = `Custom mock test for ${rawCategory}: ${rawTopic}. Contains ${validatedQuestions.length} question(s) authored in Mock mode.`;
  const sourceText = (rawInstructions || fallbackSummary).slice(0, MAX_NOTES_LENGTH);

  return {
    valid: true,
    topic: rawTopic,
    examCategory: rawCategory,
    timeLimitMinutes,
    marksPerQuestion: markingCheck.marksPerQuestion,
    negativeMarks: markingCheck.negativeMarks,
    sourceText,
    questions: validatedQuestions,
  };
}

export const MAX_ANNOUNCEMENT_TITLE_LENGTH = 120;
export const MAX_ANNOUNCEMENT_MESSAGE_LENGTH = 2000;
export const MAX_AUTHOR_NAME_LENGTH = 80;
export const VALID_ANNOUNCEMENT_CATEGORIES = ['Mock Test', 'Exam Info', 'Schedule', 'General'] as const;
const SAFE_DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function validateAnnouncementInput(input: {
  title: unknown;
  message: unknown;
  category?: unknown;
  authorName?: unknown;
  quizId?: unknown;
}):
  | {
      valid: true;
      title: string;
      message: string;
      category: 'Mock Test' | 'Exam Info' | 'Schedule' | 'General';
      authorName: string;
      quizId?: string;
    }
  | { valid: false; message: string } {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) {
    return { valid: false, message: 'Please enter a notification title.' };
  }
  if (title.length > MAX_ANNOUNCEMENT_TITLE_LENGTH) {
    return {
      valid: false,
      message: `Notification title must be ${MAX_ANNOUNCEMENT_TITLE_LENGTH} characters or fewer.`,
    };
  }

  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (!message) {
    return { valid: false, message: 'Please enter a notification message for students.' };
  }
  if (message.length > MAX_ANNOUNCEMENT_MESSAGE_LENGTH) {
    return {
      valid: false,
      message: `Notification message must be ${MAX_ANNOUNCEMENT_MESSAGE_LENGTH.toLocaleString()} characters or fewer.`,
    };
  }

  const rawCategory = typeof input.category === 'string' ? input.category.trim() : 'Exam Info';
  const category = (VALID_ANNOUNCEMENT_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as 'Mock Test' | 'Exam Info' | 'Schedule' | 'General')
    : 'Exam Info';

  const rawAuthor = typeof input.authorName === 'string' ? input.authorName.trim() : '';
  const authorName = (rawAuthor || 'Teacher').slice(0, MAX_AUTHOR_NAME_LENGTH);

  const rawQuizId = typeof input.quizId === 'string' ? input.quizId.trim() : '';
  if (rawQuizId && !SAFE_DOC_ID_REGEX.test(rawQuizId)) {
    return { valid: false, message: 'Linked mock test ID is invalid.' };
  }

  return {
    valid: true,
    title,
    message,
    category,
    authorName,
    ...(rawQuizId ? { quizId: rawQuizId } : {}),
  };
}

export const MIN_EXAM_MOCK_QUESTIONS = 1;
export const MAX_EXAM_MOCK_QUESTIONS = 200;
export const MAX_SUBJECT_LENGTH = 60;
export const MAX_TOPIC_FOCUS_LENGTH = 80;

export interface ExamMockGenErrors {
  exam?: string;
  subject?: string;
  count?: string;
  difficulty?: string;
}

export function validateExamMockGenInput(input: {
  exam: unknown;
  subject: unknown;
  topicFocus?: unknown;
  count: unknown;
  difficulty?: unknown;
  questionStyle?: unknown;
}):
  | {
      valid: true;
      exam: string;
      subject: string;
      topicFocus: string;
      count: number;
      difficulty: DifficultyLevel;
      questionStyle: QuestionStyle;
    }
  | { valid: false; message: string; fieldErrors: ExamMockGenErrors } {
  const fieldErrors: ExamMockGenErrors = {};

  const rawExam = typeof input.exam === 'string' ? input.exam.trim() : '';
  const exam =
    (EXAM_CATEGORIES as readonly string[]).includes(rawExam) || rawExam === 'Board Exams'
      ? rawExam
      : '';
  if (!exam) {
    fieldErrors.exam = 'Please choose a target exam.';
  }

  const rawSubject = typeof input.subject === 'string' ? input.subject.trim() : '';
  if (!rawSubject) {
    fieldErrors.subject = 'Please select a subject.';
  } else if (rawSubject.length > MAX_SUBJECT_LENGTH) {
    fieldErrors.subject = `Subject must be ${MAX_SUBJECT_LENGTH} characters or fewer.`;
  }

  const parsedCount = typeof input.count === 'number' ? input.count : Number(input.count);
  if (
    !Number.isInteger(parsedCount) ||
    parsedCount < MIN_EXAM_MOCK_QUESTIONS ||
    parsedCount > MAX_EXAM_MOCK_QUESTIONS
  ) {
    fieldErrors.count = `Number of questions must be an integer from ${MIN_EXAM_MOCK_QUESTIONS} to ${MAX_EXAM_MOCK_QUESTIONS}.`;
  }

  const difficulty = parseDifficultyLevel(input.difficulty);
  const questionStyle = parseQuestionStyle(input.questionStyle);
  const rawTopicFocus = typeof input.topicFocus === 'string' ? input.topicFocus.trim() : '';
  const topicFocus = rawTopicFocus.slice(0, MAX_TOPIC_FOCUS_LENGTH);

  if (fieldErrors.exam || fieldErrors.subject || fieldErrors.count) {
    const message =
      fieldErrors.exam ??
      fieldErrors.subject ??
      fieldErrors.count ??
      'Please check your exam mock selections.';
    return { valid: false, message, fieldErrors };
  }

  return {
    valid: true,
    exam,
    subject: rawSubject,
    topicFocus,
    count: parsedCount,
    difficulty,
    questionStyle,
  };
}

export interface SignUpDetailsErrors {
  fullName?: string;
  role?: string;
  targetExam?: string;
  institute?: string;
}

export function validateSignUpDetails(input: {
  fullName?: unknown;
  role?: unknown;
  targetExam?: unknown;
  institute?: unknown;
}):
  | {
      valid: true;
      details: {
        fullName: string;
        role: 'student' | 'teacher';
        targetExam: string;
        institute: string;
      };
    }
  | { valid: false; message: string; fieldErrors: SignUpDetailsErrors } {
  const fieldErrors: SignUpDetailsErrors = {};

  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  if (!fullName) {
    fieldErrors.fullName = 'Please enter your full name before continuing.';
  } else if (fullName.length < 2) {
    fieldErrors.fullName = 'Full name must be at least 2 characters.';
  } else if (fullName.length > 80) {
    fieldErrors.fullName = 'Full name must be 80 characters or fewer.';
  }

  const rawRole = input.role === 'teacher' ? 'teacher' : input.role === 'student' ? 'student' : null;
  if (!rawRole) {
    fieldErrors.role = 'Please select Student or Teacher.';
  }

  const rawExam = typeof input.targetExam === 'string' ? input.targetExam.trim() : '';
  const targetExam = (EXAM_CATEGORIES as readonly string[]).includes(rawExam) ? rawExam : '';
  if (!targetExam) {
    fieldErrors.targetExam = 'Please choose your target exam or class.';
  }

  const institute = typeof input.institute === 'string' ? input.institute.trim() : '';
  if (institute.length > 100) {
    fieldErrors.institute = 'School or institute name must be 100 characters or fewer.';
  }

  if (fieldErrors.fullName || fieldErrors.role || fieldErrors.targetExam || fieldErrors.institute) {
    const message =
      fieldErrors.fullName ??
      fieldErrors.role ??
      fieldErrors.targetExam ??
      fieldErrors.institute ??
      'Please enter your details before signing up.';
    return { valid: false, message, fieldErrors };
  }

  return {
    valid: true,
    details: {
      fullName,
      role: rawRole!,
      targetExam,
      institute,
    },
  };
}

