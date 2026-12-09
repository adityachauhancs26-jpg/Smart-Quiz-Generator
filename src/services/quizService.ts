import {
  normalizeAnswerSelection,
  type Attempt,
  type AttemptResults,
  type CategoryProgressStat,
  type DifficultyLevel,
  type ExamMockGenerationResponse,
  type GeneratedQuestionDraft,
  type Question,
  type QuestionStyle,
  type Quiz,
  type QuizSummary,
  type QuizWithQuestions,
  type ServiceResult,
  type SourceMode,
  type StudentAttemptEntry,
  type StudentProgressSummary,
  type TeacherAnnouncement,
  type UserRole,
} from '../shared/types.ts';
import {
  MAX_TOPIC_LENGTH,
  validateAnnouncementInput,
  validateExamMockGenInput,
  validateGenerateInput,
  validateManualMockQuizInput,
  validateMarkingScheme,
  validateQuestionDraft,
  validateQuizQuestionsArray,
} from '../shared/validation.ts';
import { SAMPLE_ANNOUNCEMENTS, SAMPLE_COMPETITION_MOCKS, SEED_QUIZZES } from './sampleData.ts';
import type {
  QuizStorageAdapter,
  SubmitAttemptOptions,
  UpdateQuizSettingsPayload,
} from './storage/types.ts';

function fail<T>(context: string, err: unknown): ServiceResult<T> {
  const message =
    err instanceof Error && err.message
      ? err.message
      : 'An unexpected error occurred. Please try again.';
  console.error(`[quizService.${context}]`, err);
  return { ok: false, data: null, error: message };
}

async function parseApiPayload<T>(
  response: Response,
  context: string,
  fallbackLabel: string
): Promise<ServiceResult<T>> {
  const raw = await response.text();
  if (!raw.trim()) {
    const msg =
      response.status === 413
        ? 'The uploaded file is too large to process. Please upload a smaller photo or PDF.'
        : `${fallbackLabel} (${response.status}).`;
    console.error(`[quizService.${context}] Empty response (${response.status})`);
    return { ok: false, data: null, error: msg };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ServiceResult<T>>;
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.ok !== 'boolean') {
      console.error(`[quizService.${context}] Unexpected JSON shape (${response.status})`);
      return { ok: false, data: null, error: `${fallbackLabel} (${response.status}).` };
    }
    if (!response.ok || !parsed.ok || !parsed.data) {
      const errMsg =
        typeof parsed.error === 'string' && parsed.error
          ? parsed.error
          : `${fallbackLabel} (${response.status}).`;
      console.error(`[quizService.${context}] API error:`, errMsg);
      return { ok: false, data: null, error: errMsg };
    }
    return { ok: true, data: parsed.data, error: null };
  } catch {
    const trimmed = raw.trimStart();
    const isHtml = trimmed.startsWith('<!') || trimmed.toLowerCase().startsWith('<html');
    console.error(
      `[quizService.${context}] Non-JSON response (${response.status}):`,
      raw.slice(0, 120)
    );
    const msg =
      response.status === 413
        ? 'The uploaded file is too large to process. Please upload a smaller photo or PDF.'
        : isHtml
        ? `${fallbackLabel}: server returned HTML instead of JSON (${response.status}). Please retry in a moment or switch to Mock mode.`
        : `${fallbackLabel} (${response.status}). Please try again.`;
    return { ok: false, data: null, error: msg };
  }
}

export async function generateQuiz(
  notes: string,
  topic: string,
  count: number,
  mockMode: boolean,
  questionStyle: QuestionStyle = 'mixed'
): Promise<ServiceResult<{ questions: GeneratedQuestionDraft[]; sourceMode: SourceMode }>> {
  // Service-layer validation runs BEFORE any network/AI call
  const validation = validateGenerateInput(notes, topic, count);
  if (!validation.valid) {
    console.error('[quizService.generateQuiz] Validation failed:', validation.message);
    return { ok: false, data: null, error: validation.message };
  }

  try {
    const response = await fetch('/api/ai/generate-quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notes: validation.notes,
        topic: validation.topic,
        count: validation.count,
        mockMode,
        questionStyle,
      }),
    });

    const parsed = await parseApiPayload<{
      questions: GeneratedQuestionDraft[];
      sourceMode: SourceMode;
    }>(response, 'generateQuiz', 'Generation request failed');

    if (!parsed.ok) {
      return parsed;
    }

    const payloadData = parsed.data;

    const aiCheck = validateQuizQuestionsArray(payloadData.questions);
    if (!aiCheck.valid) {
      console.error('[quizService.generateQuiz] Invalid AI payload:', aiCheck.error);
      return { ok: false, data: null, error: aiCheck.error };
    }

    return {
      ok: true,
      data: {
        questions: aiCheck.questions,
        sourceMode: payloadData.sourceMode,
      },
      error: null,
    };
  } catch (err) {
    return fail('generateQuiz', err);
  }
}

export async function generateStudentExamMock(input: {
  exam: string;
  subject: string;
  topicFocus?: string;
  count: number;
  difficulty: DifficultyLevel;
  questionStyle?: QuestionStyle;
  mockMode: boolean;
}): Promise<ServiceResult<ExamMockGenerationResponse>> {
  const check = validateExamMockGenInput(input);
  if (!check.valid) {
    return { ok: false, data: null, error: check.message };
  }

  try {
    const response = await fetch('/api/ai/generate-exam-mock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exam: check.exam,
        subject: check.subject,
        topicFocus: check.topicFocus,
        count: check.count,
        difficulty: check.difficulty,
        questionStyle: check.questionStyle,
        mockMode: input.mockMode,
      }),
    });

    const parsed = await parseApiPayload<ExamMockGenerationResponse>(
      response,
      'generateStudentExamMock',
      'Exam mock generation failed'
    );
    if (!parsed.ok) {
      return parsed;
    }

    const questionsCheck = validateQuizQuestionsArray(parsed.data.questions, check.count);
    if (!questionsCheck.valid) {
      return { ok: false, data: null, error: questionsCheck.error };
    }

    return {
      ok: true,
      data: {
        ...parsed.data,
        questions: questionsCheck.questions,
      },
      error: null,
    };
  } catch (err) {
    return fail('generateStudentExamMock', err);
  }
}

export async function explainMistakes(
  question: Pick<Question, 'stem' | 'options' | 'correct_index' | 'correct_indices' | 'explanation'>,
  selectedSelection: number | number[],
  sourceText: string,
  mockMode: boolean
): Promise<ServiceResult<{ explanation: string; sourceMode: SourceMode }>> {
  const qCheck = validateQuestionDraft(question);
  if (!qCheck.valid) {
    return { ok: false, data: null, error: qCheck.error };
  }
  const selectedIndices = normalizeAnswerSelection(selectedSelection);
  if (selectedIndices.length === 0) {
    return { ok: false, data: null, error: 'Invalid selected answer index.' };
  }

  try {
    const response = await fetch('/api/ai/explain-mistake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: qCheck.question,
        selectedIndex: selectedIndices[0],
        selectedIndices,
        sourceText,
        mockMode,
      }),
    });

    return await parseApiPayload<{
      explanation: string;
      sourceMode: SourceMode;
    }>(response, 'explainMistakes', 'Explanation request failed');
  } catch (err) {
    return fail('explainMistakes', err);
  }
}

const SUPPORTED_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

async function encodeAndCompressPhoto(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const normalizedType = file.type.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();

  // Read raw file first
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });

  // Downscale large smartphone photos (> 1.5 MB) to max 1600px JPEG so upload stays fast & <= 4 MB
  if (file.size <= 1.5 * 1024 * 1024) {
    const commaIdx = dataUrl.indexOf(',');
    return {
      base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
      mimeType: normalizedType,
    };
  }

  return new Promise<{ base64: string; mimeType: string }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable for resizing photo.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.85);
      const commaIdx = compressed.indexOf(',');
      resolve({
        base64: commaIdx >= 0 ? compressed.slice(commaIdx + 1) : compressed,
        mimeType: 'image/jpeg',
      });
    };
    img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
    img.src = dataUrl;
  });
}

async function readFileAsBase64(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

export async function extractNotesFromPhoto(
  file: File,
  mockMode: boolean
): Promise<ServiceResult<{ text: string; sourceMode: SourceMode }>> {
  const rawMime = file.type.toLowerCase();
  const isPdf = rawMime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isPdf && !SUPPORTED_PHOTO_TYPES.has(rawMime)) {
    return {
      ok: false,
      data: null,
      error: 'Please upload a PNG, JPEG, WebP photo or a PDF document of your notes.',
    };
  }

  if (isPdf && file.size > 8 * 1024 * 1024) {
    return {
      ok: false,
      data: null,
      error: 'PDF file is too large (max 8 MB). Please upload a smaller PDF.',
    };
  }

  if (!isPdf && file.size > 15 * 1024 * 1024) {
    return {
      ok: false,
      data: null,
      error: 'Photo file is too large (max 15 MB).',
    };
  }

  try {
    const { base64, mimeType } = isPdf
      ? { base64: await readFileAsBase64(file), mimeType: 'application/pdf' }
      : await encodeAndCompressPhoto(file);

    const response = await fetch('/api/ai/extract-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: base64,
        mimeType,
        mockMode,
      }),
    });

    return await parseApiPayload<{
      text: string;
      sourceMode: SourceMode;
    }>(response, 'extractNotesFromPhoto', 'File extraction failed');
  } catch (err) {
    return fail('extractNotesFromPhoto', err);
  }
}

export async function createQuiz(
  adapter: QuizStorageAdapter,
  userId: string,
  input: {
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
): Promise<ServiceResult<QuizWithQuestions>> {
  if (!userId) {
    return { ok: false, data: null, error: 'You must be signed in to save a quiz.' };
  }

  if (input.author_role === 'student' && input.is_published) {
    return {
      ok: false,
      data: null,
      error: 'PERMISSION_DENIED: Students cannot publish quizzes to Mock Tests.',
    };
  }

  const inputCheck = validateGenerateInput(
    input.source_text,
    input.topic,
    input.questions.length
  );
  if (!inputCheck.valid) {
    console.error('[quizService.createQuiz] Input validation failed:', inputCheck.message);
    return { ok: false, data: null, error: inputCheck.message };
  }

  const markingCheck = validateMarkingScheme(input.marks_per_question, input.negative_marks);
  if (!markingCheck.valid) {
    return { ok: false, data: null, error: markingCheck.message };
  }

  const questionsCheck = validateQuizQuestionsArray(input.questions);
  if (!questionsCheck.valid) {
    console.error('[quizService.createQuiz] Questions validation failed:', questionsCheck.error);
    return { ok: false, data: null, error: questionsCheck.error };
  }

  try {
    const safePublished = input.author_role === 'teacher' ? Boolean(input.is_published) : false;
    const created = await adapter.createQuiz(userId, {
      topic: inputCheck.topic,
      source_text: inputCheck.notes,
      source_mode: input.source_mode,
      questions: questionsCheck.questions,
      exam_category: input.exam_category,
      time_limit_minutes: input.time_limit_minutes,
      marks_per_question: markingCheck.marksPerQuestion,
      negative_marks: markingCheck.negativeMarks,
      is_published: safePublished,
      author_name: input.author_name,
      author_role: input.author_role,
    });
    return { ok: true, data: created, error: null };
  } catch (err) {
    return fail('createQuiz', err);
  }
}

export async function createCustomMockQuiz(
  adapter: QuizStorageAdapter,
  userId: string,
  input: {
    topic: string;
    exam_category?: string;
    time_limit_minutes?: number;
    marks_per_question?: number;
    negative_marks?: number;
    instructions?: string;
    source_mode?: SourceMode;
    is_published?: boolean;
    author_name?: string;
    author_role?: UserRole;
    questions: GeneratedQuestionDraft[];
  }
): Promise<ServiceResult<QuizWithQuestions>> {
  if (!userId) {
    return { ok: false, data: null, error: 'You must be signed in to save a mock test.' };
  }
  if (input.author_role === 'student' && input.is_published) {
    return {
      ok: false,
      data: null,
      error: 'PERMISSION_DENIED: Students cannot publish mock tests to the Teacher Mock Tests Hub.',
    };
  }

  const check = validateManualMockQuizInput({
    topic: input.topic,
    examCategory: input.exam_category,
    timeLimitMinutes: input.time_limit_minutes,
    marksPerQuestion: input.marks_per_question,
    negativeMarks: input.negative_marks,
    instructions: input.instructions,
    questions: input.questions,
  });
  if (!check.valid) {
    return { ok: false, data: null, error: check.message };
  }

  try {
    const safePublished = input.author_role === 'student' ? false : Boolean(input.is_published);
    const effectiveSourceMode: SourceMode = input.source_mode === 'gemini' ? 'gemini' : 'mock';
    let safeSourceText = check.sourceText;
    if (effectiveSourceMode === 'gemini' && safeSourceText.length < 200) {
      safeSourceText = (
        safeSourceText +
        ` Custom AI and previous-year pattern exam mock test for ${check.examCategory} (${check.topic}) with ${check.questions.length} questions, calibrated difficulty, and timed practice scoring.`
      ).slice(0, 8000);
    }
    const created = await adapter.createQuiz(userId, {
      topic: check.topic,
      source_text: safeSourceText,
      source_mode: effectiveSourceMode,
      questions: check.questions,
      exam_category: check.examCategory,
      time_limit_minutes: check.timeLimitMinutes,
      marks_per_question: check.marksPerQuestion,
      negative_marks: check.negativeMarks,
      is_published: safePublished,
      author_name: input.author_name,
      author_role: input.author_role ?? 'teacher',
    });
    return { ok: true, data: created, error: null };
  } catch (err) {
    return fail('createCustomMockQuiz', err);
  }
}

export async function getQuizzes(
  adapter: QuizStorageAdapter,
  userId: string
): Promise<ServiceResult<QuizSummary[]>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to view quizzes.' };
  }
  try {
    const quizzes = await adapter.getQuizzes(userId);
    // Defense-in-depth owner check in service layer
    const ownOnly = quizzes.filter((q) => q.owner_id === userId);
    return { ok: true, data: ownOnly, error: null };
  } catch (err) {
    return fail('getQuizzes', err);
  }
}

export async function getPublishedQuizzes(
  adapter: QuizStorageAdapter,
  userId: string
): Promise<ServiceResult<QuizSummary[]>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to browse mock tests.' };
  }
  try {
    const quizzes = await adapter.getPublishedQuizzes(userId);
    const publishedOnly = quizzes.filter((q) => q.is_published === true);
    return { ok: true, data: publishedOnly, error: null };
  } catch (err) {
    return fail('getPublishedQuizzes', err);
  }
}

export async function getQuiz(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string
): Promise<ServiceResult<QuizWithQuestions>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to view this quiz.' };
  }
  if (!quizId) {
    return { ok: false, data: null, error: 'Quiz ID is required.' };
  }
  try {
    const bundle = await adapter.getQuiz(userId, quizId);
    if (!bundle) {
      return { ok: false, data: null, error: 'Quiz not found.' };
    }
    if (bundle.quiz.owner_id !== userId && bundle.quiz.is_published !== true) {
      return {
        ok: false,
        data: null,
        error: 'PERMISSION_DENIED: You cannot read another user\'s quiz.',
      };
    }
    return { ok: true, data: bundle, error: null };
  } catch (err) {
    return fail('getQuiz', err);
  }
}

export async function setQuizPublished(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string,
  isPublished: boolean,
  callerRole?: UserRole
): Promise<ServiceResult<Quiz>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to update quiz visibility.' };
  }
  if (callerRole === 'student') {
    return {
      ok: false,
      data: null,
      error: 'PERMISSION_DENIED: Only teachers can publish or unpublish mock tests.',
    };
  }
  try {
    const updated = await adapter.setQuizPublished(userId, quizId, isPublished);
    return { ok: true, data: updated, error: null };
  } catch (err) {
    return fail('setQuizPublished', err);
  }
}

export async function updateQuizSettings(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string,
  patch: UpdateQuizSettingsPayload,
  callerRole?: UserRole
): Promise<ServiceResult<Quiz>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to update quiz settings.' };
  }
  if (callerRole === 'student') {
    return {
      ok: false,
      data: null,
      error: 'PERMISSION_DENIED: Only teachers can update Teacher Portal test settings.',
    };
  }
  const trimmedTopic = typeof patch.topic === 'string' ? patch.topic.trim() : '';
  if (!trimmedTopic) {
    return { ok: false, data: null, error: 'Please enter a test title or topic.' };
  }
  if (trimmedTopic.length > MAX_TOPIC_LENGTH) {
    return {
      ok: false,
      data: null,
      error: `Title must be ${MAX_TOPIC_LENGTH} characters or fewer.`,
    };
  }
  const cleanCategory =
    typeof patch.exam_category === 'string' && patch.exam_category.trim()
      ? patch.exam_category.trim().slice(0, 40)
      : 'General';
  const parsedTimer = Number(patch.time_limit_minutes ?? 0);
  if (!Number.isInteger(parsedTimer) || parsedTimer < 0 || parsedTimer > 180) {
    return {
      ok: false,
      data: null,
      error: 'Timer duration must be between 0 and 180 minutes.',
    };
  }

  const markingCheck = validateMarkingScheme(patch.marks_per_question, patch.negative_marks);
  if (!markingCheck.valid) {
    return {
      ok: false,
      data: null,
      error: markingCheck.message,
    };
  }

  try {
    const updated = await adapter.updateQuizSettings(userId, quizId, {
      topic: trimmedTopic,
      exam_category: cleanCategory,
      time_limit_minutes: parsedTimer,
      marks_per_question: markingCheck.marksPerQuestion,
      negative_marks: markingCheck.negativeMarks,
      is_published: Boolean(patch.is_published),
    });
    return { ok: true, data: updated, error: null };
  } catch (err) {
    return fail('updateQuizSettings', err);
  }
}

export async function addQuestion(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string,
  draft: GeneratedQuestionDraft
): Promise<ServiceResult<Question>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to add questions.' };
  }
  const qCheck = validateQuestionDraft(draft);
  if (!qCheck.valid) {
    return { ok: false, data: null, error: qCheck.error };
  }
  try {
    const created = await adapter.addQuestion(userId, quizId, qCheck.question);
    return { ok: true, data: created, error: null };
  } catch (err) {
    return fail('addQuestion', err);
  }
}

export async function updateQuestion(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string,
  questionId: string,
  patch: GeneratedQuestionDraft
): Promise<ServiceResult<Question>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to edit questions.' };
  }
  const qCheck = validateQuestionDraft(patch);
  if (!qCheck.valid) {
    return { ok: false, data: null, error: qCheck.error };
  }
  try {
    const updated = await adapter.updateQuestion(userId, quizId, questionId, qCheck.question);
    return { ok: true, data: updated, error: null };
  } catch (err) {
    return fail('updateQuestion', err);
  }
}

export async function deleteQuestion(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string,
  questionId: string
): Promise<ServiceResult<null>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to delete questions.' };
  }
  try {
    await adapter.deleteQuestion(userId, quizId, questionId);
    return { ok: true, data: null, error: null };
  } catch (err) {
    return fail('deleteQuestion', err);
  }
}

export async function deleteQuiz(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string
): Promise<ServiceResult<null>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to delete quizzes.' };
  }
  try {
    await adapter.deleteQuiz(userId, quizId);
    return { ok: true, data: null, error: null };
  } catch (err) {
    return fail('deleteQuiz', err);
  }
}

export async function startAttempt(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string
): Promise<ServiceResult<Attempt>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to start a quiz attempt.' };
  }
  try {
    const attempt = await adapter.startAttempt(userId, quizId);
    return { ok: true, data: attempt, error: null };
  } catch (err) {
    return fail('startAttempt', err);
  }
}

export async function submitAttempt(
  adapter: QuizStorageAdapter,
  userId: string,
  attemptId: string,
  answersByQuestionId: Record<string, number | number[]>,
  options?: SubmitAttemptOptions
): Promise<ServiceResult<AttemptResults>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to submit answers.' };
  }
  if (!attemptId) {
    return { ok: false, data: null, error: 'Attempt ID is required.' };
  }
  try {
    const results = await adapter.submitAttempt(userId, attemptId, answersByQuestionId, options);
    return { ok: true, data: results, error: null };
  } catch (err) {
    return fail('submitAttempt', err);
  }
}

export async function getAttemptResults(
  adapter: QuizStorageAdapter,
  userId: string,
  attemptId: string
): Promise<ServiceResult<AttemptResults>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to view results.' };
  }
  try {
    const results = await adapter.getAttemptResults(userId, attemptId);
    if (!results) {
      return { ok: false, data: null, error: 'Attempt results not found.' };
    }
    if (results.attempt.user_id !== userId) {
      return {
        ok: false,
        data: null,
        error: 'PERMISSION_DENIED: You cannot access another user\'s attempt.',
      };
    }
    return { ok: true, data: results, error: null };
  } catch (err) {
    return fail('getAttemptResults', err);
  }
}

export async function getQuizAttempts(
  adapter: QuizStorageAdapter,
  userId: string,
  quizId: string
): Promise<ServiceResult<Attempt[]>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to view attempt history.' };
  }
  try {
    const attempts = await adapter.getQuizAttempts(userId, quizId);
    return { ok: true, data: attempts, error: null };
  } catch (err) {
    return fail('getQuizAttempts', err);
  }
}

export async function loadSampleData(
  adapter: QuizStorageAdapter,
  userId: string
): Promise<ServiceResult<{ createdCount: number; firstQuizId: string }>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to seed sample data.' };
  }
  try {
    const createdQuizzes: QuizWithQuestions[] = [];
    for (const template of SEED_QUIZZES) {
      const res = await createQuiz(adapter, userId, {
        topic: template.topic,
        source_text: template.source_text,
        source_mode: 'mock',
        questions: template.questions,
      });
      if (!res.ok) {
        return { ok: false, data: null, error: res.error };
      }
      createdQuizzes.push(res.data);
    }

    // Create 1 completed sample attempt on the first seeded quiz (4/5 score)
    const first = createdQuizzes[0];
    if (first && first.questions.length > 0) {
      const attemptRes = await startAttempt(adapter, userId, first.quiz.id);
      if (attemptRes.ok) {
        const answers: Record<string, number> = {};
        first.questions.forEach((q, idx) => {
          // Answer 4 correctly and 1 incorrectly so "Explain my mistake" is immediately visible
          answers[q.id] = idx === 2 ? (q.correct_index + 1) % 4 : q.correct_index;
        });
        await submitAttempt(adapter, userId, attemptRes.data.id, answers);
      }
    }

    return {
      ok: true,
      data: {
        createdCount: createdQuizzes.length,
        firstQuizId: createdQuizzes[0]?.quiz.id ?? '',
      },
      error: null,
    };
  } catch (err) {
    return fail('loadSampleData', err);
  }
}

export async function loadSampleCompetitionMocks(
  adapter: QuizStorageAdapter,
  userId: string,
  authorName = 'Faculty Mock Bank',
  authorRole: UserRole = 'teacher'
): Promise<ServiceResult<{ createdCount: number }>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to load sample mock tests.' };
  }
  try {
    let createdCount = 0;
    for (const template of SAMPLE_COMPETITION_MOCKS) {
      const res = await createCustomMockQuiz(adapter, userId, {
        topic: template.topic,
        exam_category: template.exam_category,
        time_limit_minutes: template.time_limit_minutes,
        marks_per_question: template.marks_per_question,
        negative_marks: template.negative_marks,
        instructions: template.source_text,
        is_published: true,
        author_name: authorName,
        author_role: authorRole,
        questions: template.questions,
      });
      if (!res.ok) {
        return { ok: false, data: null, error: res.error };
      }
      createdCount += 1;
    }

    if (authorRole === 'teacher') {
      const existingAnnouncements = await adapter.getAnnouncements(userId);
      const existingTitles = new Set(existingAnnouncements.map((a) => a.title));
      for (const notice of SAMPLE_ANNOUNCEMENTS) {
        if (!existingTitles.has(notice.title)) {
          await adapter.createAnnouncement(userId, {
            title: notice.title,
            message: notice.message,
            category: notice.category,
            author_name: authorName,
          });
        }
      }
    }

    return { ok: true, data: { createdCount }, error: null };
  } catch (err) {
    return fail('loadSampleCompetitionMocks', err);
  }
}

export async function getAnnouncements(
  adapter: QuizStorageAdapter,
  userId: string
): Promise<ServiceResult<TeacherAnnouncement[]>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to view notifications.' };
  }
  try {
    const items = await adapter.getAnnouncements(userId);
    return { ok: true, data: items, error: null };
  } catch (err) {
    return fail('getAnnouncements', err);
  }
}

export async function createAnnouncement(
  adapter: QuizStorageAdapter,
  userId: string,
  input: {
    title: string;
    message: string;
    category?: string;
    authorName?: string;
    quizId?: string;
  },
  callerRole?: UserRole
): Promise<ServiceResult<TeacherAnnouncement>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to post notifications.' };
  }
  if (callerRole === 'student') {
    return {
      ok: false,
      data: null,
      error: 'PERMISSION_DENIED: Only teachers can post student notifications.',
    };
  }

  const check = validateAnnouncementInput({
    title: input.title,
    message: input.message,
    category: input.category,
    authorName: input.authorName,
    quizId: input.quizId,
  });
  if (!check.valid) {
    return { ok: false, data: null, error: check.message };
  }

  try {
    const created = await adapter.createAnnouncement(userId, {
      title: check.title,
      message: check.message,
      category: check.category,
      author_name: check.authorName,
      ...(check.quizId ? { quiz_id: check.quizId } : {}),
    });
    return { ok: true, data: created, error: null };
  } catch (err) {
    return fail('createAnnouncement', err);
  }
}

export async function deleteAnnouncement(
  adapter: QuizStorageAdapter,
  userId: string,
  announcementId: string,
  callerRole?: UserRole
): Promise<ServiceResult<null>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to delete notifications.' };
  }
  if (callerRole === 'student') {
    return {
      ok: false,
      data: null,
      error: 'PERMISSION_DENIED: Only teachers can delete student notifications.',
    };
  }
  if (!announcementId) {
    return { ok: false, data: null, error: 'Notification ID is required.' };
  }
  try {
    await adapter.deleteAnnouncement(userId, announcementId);
    return { ok: true, data: null, error: null };
  } catch (err) {
    return fail('deleteAnnouncement', err);
  }
}

export function summarizeStudentProgress(
  entries: StudentAttemptEntry[]
): StudentProgressSummary {
  const totalAttempts = entries.length;
  if (totalAttempts === 0) {
    return {
      totalAttempts: 0,
      uniqueTestsCount: 0,
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
      overallAccuracyPct: 0,
      averageScorePct: 0,
      bestScorePct: 0,
      recentTrendDeltaPct: null,
      categoryStats: [],
      entries: [],
    };
  }

  const uniqueQuizIds = new Set<string>();
  let totalQuestionsAnswered = 0;
  let totalCorrectAnswers = 0;
  let scorePctSum = 0;
  let bestScorePct = 0;

  const byCategory = new Map<
    string,
    {
      attemptsCount: number;
      totalQuestions: number;
      totalCorrect: number;
      scorePctSum: number;
      bestScorePct: number;
    }
  >();

  for (const entry of entries) {
    uniqueQuizIds.add(entry.quizId);
    totalQuestionsAnswered += entry.attempt.total;
    totalCorrectAnswers += entry.attempt.score;
    scorePctSum += entry.scorePct;
    if (entry.scorePct > bestScorePct) {
      bestScorePct = entry.scorePct;
    }

    const cat = entry.examCategory || 'General';
    const curr = byCategory.get(cat) ?? {
      attemptsCount: 0,
      totalQuestions: 0,
      totalCorrect: 0,
      scorePctSum: 0,
      bestScorePct: 0,
    };
    curr.attemptsCount += 1;
    curr.totalQuestions += entry.attempt.total;
    curr.totalCorrect += entry.attempt.score;
    curr.scorePctSum += entry.scorePct;
    if (entry.scorePct > curr.bestScorePct) {
      curr.bestScorePct = entry.scorePct;
    }
    byCategory.set(cat, curr);
  }

  const overallAccuracyPct =
    totalQuestionsAnswered > 0
      ? Math.round((totalCorrectAnswers / totalQuestionsAnswered) * 100)
      : 0;
  const averageScorePct = Math.round(scorePctSum / totalAttempts);

  let recentTrendDeltaPct: number | null = null;
  if (totalAttempts >= 2) {
    const split = Math.floor(totalAttempts / 2);
    const recentSlice = entries.slice(0, split);
    const earlierSlice = entries.slice(split);
    const recentAvg =
      recentSlice.reduce((sum, e) => sum + e.scorePct, 0) / recentSlice.length;
    const earlierAvg =
      earlierSlice.reduce((sum, e) => sum + e.scorePct, 0) / earlierSlice.length;
    recentTrendDeltaPct = Math.round(recentAvg - earlierAvg);
  }

  const categoryStats: CategoryProgressStat[] = Array.from(byCategory.entries())
    .map(([category, stats]) => ({
      category,
      attemptsCount: stats.attemptsCount,
      totalQuestions: stats.totalQuestions,
      totalCorrect: stats.totalCorrect,
      avgScorePct: Math.round(stats.scorePctSum / stats.attemptsCount),
      bestScorePct: stats.bestScorePct,
    }))
    .sort((a, b) => b.attemptsCount - a.attemptsCount || b.avgScorePct - a.avgScorePct);

  return {
    totalAttempts,
    uniqueTestsCount: uniqueQuizIds.size,
    totalQuestionsAnswered,
    totalCorrectAnswers,
    overallAccuracyPct,
    averageScorePct,
    bestScorePct,
    recentTrendDeltaPct,
    categoryStats,
    entries,
  };
}

export async function getStudentProgress(
  adapter: QuizStorageAdapter,
  userId: string
): Promise<ServiceResult<StudentProgressSummary>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to view your progress.' };
  }
  try {
    const entries = await adapter.getStudentAttemptEntries(userId);
    const filtered = entries.filter((e) => e.attempt.user_id === userId);
    return { ok: true, data: summarizeStudentProgress(filtered), error: null };
  } catch (err) {
    return fail('getStudentProgress', err);
  }
}
