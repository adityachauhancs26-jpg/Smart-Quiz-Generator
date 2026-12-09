import type { GeneratedQuestionDraft } from './types.ts';

export const MIN_NOTES_LENGTH = 200;
export const MAX_NOTES_LENGTH = 8000;
export const MAX_TOPIC_LENGTH = 80;
export const MIN_QUESTIONS_COUNT = 3;
export const MAX_QUESTIONS_COUNT = 10;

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

  const correctIndex = typeof obj.correct_index === 'number' ? obj.correct_index : Number(obj.correct_index);
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    return { valid: false, error: `${label} must have a valid correct answer index (0–3).` };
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
      correct_index: correctIndex,
      explanation,
    },
  };
}

export function shuffleQuestionOptions(question: GeneratedQuestionDraft): GeneratedQuestionDraft {
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correct_index,
  }));

  // Fisher-Yates shuffle
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = temp;
  }

  const newCorrectIndex = indexed.findIndex((item) => item.isCorrect);
  return {
    stem: question.stem,
    options: [indexed[0].text, indexed[1].text, indexed[2].text, indexed[3].text],
    correct_index: newCorrectIndex >= 0 ? newCorrectIndex : 0,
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
