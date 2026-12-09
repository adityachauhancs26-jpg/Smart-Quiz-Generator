import type {
  Attempt,
  AttemptResults,
  GeneratedQuestionDraft,
  Question,
  QuizSummary,
  QuizWithQuestions,
  ServiceResult,
  SourceMode,
} from '../shared/types.ts';
import {
  validateGenerateInput,
  validateQuestionDraft,
  validateQuizQuestionsArray,
} from '../shared/validation.ts';
import { SEED_QUIZZES } from './sampleData.ts';
import type { QuizStorageAdapter } from './storage/types.ts';

function fail<T>(context: string, err: unknown): ServiceResult<T> {
  const message =
    err instanceof Error && err.message
      ? err.message
      : 'An unexpected error occurred. Please try again.';
  console.error(`[quizService.${context}]`, err);
  return { ok: false, data: null, error: message };
}

export async function generateQuiz(
  notes: string,
  topic: string,
  count: number,
  mockMode: boolean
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
      }),
    });

    const payload = (await response.json()) as ServiceResult<{
      questions: GeneratedQuestionDraft[];
      sourceMode: SourceMode;
    }>;

    if (!response.ok || !payload.ok || !payload.data) {
      const errMsg = payload.error ?? `Generation request failed (${response.status}).`;
      console.error('[quizService.generateQuiz] API error:', errMsg);
      return { ok: false, data: null, error: errMsg };
    }

    const aiCheck = validateQuizQuestionsArray(payload.data.questions);
    if (!aiCheck.valid) {
      console.error('[quizService.generateQuiz] Invalid AI payload:', aiCheck.error);
      return { ok: false, data: null, error: aiCheck.error };
    }

    return {
      ok: true,
      data: {
        questions: aiCheck.questions,
        sourceMode: payload.data.sourceMode,
      },
      error: null,
    };
  } catch (err) {
    return fail('generateQuiz', err);
  }
}

export async function explainMistakes(
  question: Pick<Question, 'stem' | 'options' | 'correct_index' | 'explanation'>,
  selectedIndex: number,
  sourceText: string,
  mockMode: boolean
): Promise<ServiceResult<{ explanation: string; sourceMode: SourceMode }>> {
  const qCheck = validateQuestionDraft(question);
  if (!qCheck.valid) {
    return { ok: false, data: null, error: qCheck.error };
  }
  if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
    return { ok: false, data: null, error: 'Invalid selected answer index.' };
  }

  try {
    const response = await fetch('/api/ai/explain-mistake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: qCheck.question,
        selectedIndex,
        sourceText,
        mockMode,
      }),
    });

    const payload = (await response.json()) as ServiceResult<{
      explanation: string;
      sourceMode: SourceMode;
    }>;

    if (!response.ok || !payload.ok || !payload.data) {
      const errMsg = payload.error ?? `Explanation request failed (${response.status}).`;
      console.error('[quizService.explainMistakes] API error:', errMsg);
      return { ok: false, data: null, error: errMsg };
    }

    return { ok: true, data: payload.data, error: null };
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

export async function extractNotesFromPhoto(
  file: File,
  mockMode: boolean
): Promise<ServiceResult<{ text: string; sourceMode: SourceMode }>> {
  const mime = file.type.toLowerCase();
  if (!SUPPORTED_PHOTO_TYPES.has(mime)) {
    return {
      ok: false,
      data: null,
      error: 'Please upload a PNG, JPEG, or WebP photo of your notes.',
    };
  }
  if (file.size > 15 * 1024 * 1024) {
    return {
      ok: false,
      data: null,
      error: 'Photo file is too large (max 15 MB).',
    };
  }

  try {
    const { base64, mimeType } = await encodeAndCompressPhoto(file);
    const response = await fetch('/api/ai/extract-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: base64,
        mimeType,
        mockMode,
      }),
    });

    const payload = (await response.json()) as ServiceResult<{
      text: string;
      sourceMode: SourceMode;
    }>;

    if (!response.ok || !payload.ok || !payload.data) {
      const errMsg = payload.error ?? `Photo extraction failed (${response.status}).`;
      console.error('[quizService.extractNotesFromPhoto] API error:', errMsg);
      return { ok: false, data: null, error: errMsg };
    }

    return { ok: true, data: payload.data, error: null };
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
  }
): Promise<ServiceResult<QuizWithQuestions>> {
  if (!userId) {
    return { ok: false, data: null, error: 'You must be signed in to save a quiz.' };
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

  const questionsCheck = validateQuizQuestionsArray(input.questions);
  if (!questionsCheck.valid) {
    console.error('[quizService.createQuiz] Questions validation failed:', questionsCheck.error);
    return { ok: false, data: null, error: questionsCheck.error };
  }

  try {
    const created = await adapter.createQuiz(userId, {
      topic: inputCheck.topic,
      source_text: inputCheck.notes,
      source_mode: input.source_mode,
      questions: questionsCheck.questions,
    });
    return { ok: true, data: created, error: null };
  } catch (err) {
    return fail('createQuiz', err);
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
    if (bundle.quiz.owner_id !== userId) {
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
  answersByQuestionId: Record<string, number>
): Promise<ServiceResult<AttemptResults>> {
  if (!userId) {
    return { ok: false, data: null, error: 'Sign in required to submit answers.' };
  }
  if (!attemptId) {
    return { ok: false, data: null, error: 'Attempt ID is required.' };
  }
  try {
    const results = await adapter.submitAttempt(userId, attemptId, answersByQuestionId);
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
