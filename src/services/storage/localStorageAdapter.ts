import type {
  Answer,
  Attempt,
  AttemptAnswerDetail,
  AttemptResults,
  GeneratedQuestionDraft,
  Question,
  Quiz,
  QuizSummary,
  QuizWithQuestions,
} from '../../shared/types.ts';
import type { CreateQuizPayload, QuizStorageAdapter } from './types.ts';

interface LocalStoreData {
  quizzes: Quiz[];
  questions: Question[];
  attempts: Attempt[];
  answers: Answer[];
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Clearly separated localStorage-backed persistence module matching the exact
 * relational schema (quizzes, questions, attempts, answers) and enforcing
 * owner-only access rules in code.
 */
export class LocalStorageQuizAdapter implements QuizStorageAdapter {
  readonly kind = 'local' as const;
  private readonly storageKey: string;
  private memoryFallback: LocalStoreData | null = null;

  constructor(storageKey = 'smart_quiz_generator_db_v1') {
    this.storageKey = storageKey;
  }

  private readStore(): LocalStoreData {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
          return {
            quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
            questions: Array.isArray(parsed.questions) ? parsed.questions : [],
            attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
            answers: Array.isArray(parsed.answers) ? parsed.answers : [],
          };
        }
      } catch (err) {
        console.error('[LocalStorageQuizAdapter.readStore] Failed to parse localStorage:', err);
      }
      return { quizzes: [], questions: [], attempts: [], answers: [] };
    }
    return this.memoryFallback ?? { quizzes: [], questions: [], attempts: [], answers: [] };
  }

  private writeStore(data: LocalStoreData): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(this.storageKey, JSON.stringify(data));
    } else {
      this.memoryFallback = data;
    }
  }

  clearAll(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(this.storageKey);
    }
    this.memoryFallback = null;
  }

  async createQuiz(userId: string, payload: CreateQuizPayload): Promise<QuizWithQuestions> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizId = generateId('quiz');
    const createdAt = new Date().toISOString();

    const quiz: Quiz = {
      id: quizId,
      owner_id: userId,
      topic: payload.topic,
      source_text: payload.source_text,
      source_mode: payload.source_mode,
      question_count: payload.questions.length,
      created_at: createdAt,
    };

    const questions: Question[] = payload.questions.map((draft, idx) => ({
      id: generateId('q'),
      quiz_id: quizId,
      owner_id: userId,
      order_index: idx,
      stem: draft.stem,
      options: [...draft.options] as [string, string, string, string],
      correct_index: draft.correct_index,
      explanation: draft.explanation,
    }));

    store.quizzes.push(quiz);
    store.questions.push(...questions);
    this.writeStore(store);

    return { quiz, questions };
  }

  async getQuizzes(userId: string): Promise<QuizSummary[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    // Owner-only rule: strictly filter by owner_id === userId
    const ownQuizzes = store.quizzes
      .filter((q) => q.owner_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return ownQuizzes.map((quiz) => {
      const submittedAttempts = store.attempts.filter(
        (a) => a.quiz_id === quiz.id && a.user_id === userId && a.status === 'submitted'
      );
      let bestScore: number | null = null;
      let bestTotal: number | null = null;
      for (const att of submittedAttempts) {
        if (bestScore === null || att.score / att.total > bestScore / (bestTotal || 1)) {
          bestScore = att.score;
          bestTotal = att.total;
        }
      }
      return {
        ...quiz,
        best_score: bestScore,
        best_total: bestTotal,
        attempt_count: submittedAttempts.length,
      };
    });
  }

  async getQuiz(userId: string, quizId: string): Promise<QuizWithQuestions | null> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) return null;
    // Owner-only enforcement in localStorage adapter
    if (quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to access this quiz.');
    }

    const questions = store.questions
      .filter((q) => q.quiz_id === quizId && q.owner_id === userId)
      .sort((a, b) => a.order_index - b.order_index);

    return { quiz, questions };
  }

  async updateQuestion(
    userId: string,
    quizId: string,
    questionId: string,
    patch: GeneratedQuestionDraft
  ): Promise<Question> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) throw new Error('Quiz not found.');
    if (quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to edit this quiz.');
    }

    const qIdx = store.questions.findIndex((q) => q.id === questionId && q.quiz_id === quizId);
    if (qIdx === -1) throw new Error('Question not found.');
    if (store.questions[qIdx].owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this question.');
    }

    const updated: Question = {
      ...store.questions[qIdx],
      stem: patch.stem,
      options: [...patch.options] as [string, string, string, string],
      correct_index: patch.correct_index,
      explanation: patch.explanation,
    };

    store.questions[qIdx] = updated;
    this.writeStore(store);
    return updated;
  }

  async deleteQuestion(userId: string, quizId: string, questionId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizIdx = store.quizzes.findIndex((q) => q.id === quizId);
    if (quizIdx === -1) throw new Error('Quiz not found.');
    if (store.quizzes[quizIdx].owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }

    const quizQuestions = store.questions.filter((q) => q.quiz_id === quizId);
    if (quizQuestions.length <= 1) {
      throw new Error('A quiz must keep at least 1 question.');
    }

    const target = store.questions.find((q) => q.id === questionId && q.quiz_id === quizId);
    if (!target) throw new Error('Question not found.');

    store.questions = store.questions.filter((q) => q.id !== questionId);
    store.answers = store.answers.filter((a) => a.question_id !== questionId);

    // Re-index remaining questions cleanly
    let order = 0;
    for (const q of store.questions) {
      if (q.quiz_id === quizId) {
        q.order_index = order++;
      }
    }
    store.quizzes[quizIdx].question_count = order;
    this.writeStore(store);
  }

  async deleteQuiz(userId: string, quizId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) throw new Error('Quiz not found.');
    if (quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to delete this quiz.');
    }

    const attemptIds = new Set(
      store.attempts.filter((a) => a.quiz_id === quizId).map((a) => a.id)
    );
    store.quizzes = store.quizzes.filter((q) => q.id !== quizId);
    store.questions = store.questions.filter((q) => q.quiz_id !== quizId);
    store.attempts = store.attempts.filter((a) => a.quiz_id !== quizId);
    store.answers = store.answers.filter(
      (ans) => ans.quiz_id !== quizId && !attemptIds.has(ans.attempt_id)
    );
    this.writeStore(store);
  }

  async startAttempt(userId: string, quizId: string): Promise<Attempt> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) throw new Error('Quiz not found.');
    if (quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to take this quiz.');
    }

    const questions = store.questions.filter((q) => q.quiz_id === quizId);
    if (questions.length === 0) {
      throw new Error('This quiz has no questions.');
    }

    const attempt: Attempt = {
      id: generateId('att'),
      quiz_id: quizId,
      user_id: userId,
      status: 'in_progress',
      score: 0,
      total: questions.length,
      created_at: new Date().toISOString(),
      submitted_at: null,
    };

    store.attempts.push(attempt);
    this.writeStore(store);
    return attempt;
  }

  async submitAttempt(
    userId: string,
    attemptId: string,
    answersByQuestionId: Record<string, number>
  ): Promise<AttemptResults> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const attemptIdx = store.attempts.findIndex((a) => a.id === attemptId);
    if (attemptIdx === -1) throw new Error('Attempt not found.');
    const attempt = store.attempts[attemptIdx];
    if (attempt.user_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this attempt.');
    }
    if (attempt.status === 'submitted') {
      throw new Error('This quiz attempt has already been submitted.');
    }

    const quiz = store.quizzes.find((q) => q.id === attempt.quiz_id);
    if (!quiz || quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: Associated quiz not found or unauthorized.');
    }

    const questions = store.questions
      .filter((q) => q.quiz_id === quiz.id)
      .sort((a, b) => a.order_index - b.order_index);

    // Block unanswered submissions
    for (const q of questions) {
      const selected = answersByQuestionId[q.id];
      if (!Number.isInteger(selected) || selected < 0 || selected > 3) {
        throw new Error('Answer all questions to submit.');
      }
    }

    let score = 0;
    const savedAnswers: Answer[] = [];
    const items: AttemptAnswerDetail[] = [];

    for (const q of questions) {
      const selectedIndex = answersByQuestionId[q.id];
      const isCorrect = selectedIndex === q.correct_index;
      if (isCorrect) score += 1;

      savedAnswers.push({
        id: generateId('ans'),
        attempt_id: attempt.id,
        quiz_id: quiz.id,
        user_id: userId,
        question_id: q.id,
        selected_index: selectedIndex,
      });

      items.push({
        question: q,
        selected_index: selectedIndex,
        is_correct: isCorrect,
      });
    }

    const updatedAttempt: Attempt = {
      ...attempt,
      status: 'submitted',
      score,
      total: questions.length,
      submitted_at: new Date().toISOString(),
    };

    store.attempts[attemptIdx] = updatedAttempt;
    store.answers.push(...savedAnswers);
    this.writeStore(store);

    return {
      attempt: updatedAttempt,
      quiz,
      items,
    };
  }

  async getAttemptResults(userId: string, attemptId: string): Promise<AttemptResults | null> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const attempt = store.attempts.find((a) => a.id === attemptId);
    if (!attempt) return null;
    if (attempt.user_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to view these results.');
    }

    const quiz = store.quizzes.find((q) => q.id === attempt.quiz_id);
    if (!quiz || quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: Associated quiz not accessible.');
    }

    const questions = store.questions
      .filter((q) => q.quiz_id === quiz.id)
      .sort((a, b) => a.order_index - b.order_index);
    const attemptAnswers = store.answers.filter(
      (a) => a.attempt_id === attempt.id && a.user_id === userId
    );
    const answerMap = new Map(attemptAnswers.map((a) => [a.question_id, a.selected_index]));

    const items: AttemptAnswerDetail[] = questions.map((question) => {
      const selected = answerMap.get(question.id) ?? -1;
      return {
        question,
        selected_index: selected,
        is_correct: selected === question.correct_index,
      };
    });

    return { attempt, quiz, items };
  }

  async getQuizAttempts(userId: string, quizId: string): Promise<Attempt[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz || quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to view attempts for this quiz.');
    }
    return store.attempts
      .filter((a) => a.quiz_id === quizId && a.user_id === userId && a.status === 'submitted')
      .sort(
        (a, b) =>
          new Date(b.submitted_at ?? b.created_at).getTime() -
          new Date(a.submitted_at ?? a.created_at).getTime()
      );
  }
}

export const defaultLocalStorageAdapter = new LocalStorageQuizAdapter();
