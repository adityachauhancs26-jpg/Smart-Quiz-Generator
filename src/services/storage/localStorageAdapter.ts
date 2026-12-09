import {
  calculateMarksSummary,
  getCorrectIndices,
  getQuizMarking,
  getSelectedIndices,
  isSelectionCorrect,
  normalizeAnswerSelection,
  roundMarks,
  type Answer,
  type Attempt,
  type AttemptAnswerDetail,
  type AttemptResults,
  type GeneratedQuestionDraft,
  type Question,
  type Quiz,
  type QuizSummary,
  type QuizWithQuestions,
  type StudentAttemptEntry,
  type TeacherAnnouncement,
} from '../../shared/types.ts';
import { MAX_MANUAL_MOCK_QUESTIONS } from '../../shared/validation.ts';
import type {
  CreateAnnouncementPayload,
  CreateQuizPayload,
  QuizStorageAdapter,
  SubmitAttemptOptions,
  UpdateQuizSettingsPayload,
} from './types.ts';

interface LocalStoreData {
  quizzes: Quiz[];
  questions: Question[];
  attempts: Attempt[];
  answers: Answer[];
  announcements: TeacherAnnouncement[];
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
 * owner-only / published-visibility access rules in code.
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
            announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
          };
        }
      } catch (err) {
        console.error('[LocalStorageQuizAdapter.readStore] Failed to parse localStorage:', err);
      }
      return { quizzes: [], questions: [], attempts: [], answers: [], announcements: [] };
    }
    return this.memoryFallback ?? { quizzes: [], questions: [], attempts: [], answers: [], announcements: [] };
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

  private summarizeQuizzes(
    targetQuizzes: Quiz[],
    attempts: Attempt[],
    userId: string
  ): QuizSummary[] {
    return targetQuizzes.map((quiz) => {
      const submittedAttempts = attempts.filter(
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

  async createQuiz(userId: string, payload: CreateQuizPayload): Promise<QuizWithQuestions> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizId = generateId('quiz');
    const createdAt = new Date().toISOString();
    const isPublished = Boolean(payload.is_published);

    const quiz: Quiz = {
      id: quizId,
      owner_id: userId,
      topic: payload.topic,
      source_text: payload.source_text,
      source_mode: payload.source_mode,
      question_count: payload.questions.length,
      exam_category: payload.exam_category || 'General',
      time_limit_minutes: payload.time_limit_minutes ?? 0,
      marks_per_question:
        typeof payload.marks_per_question === 'number' && payload.marks_per_question > 0
          ? roundMarks(payload.marks_per_question)
          : 1,
      negative_marks:
        typeof payload.negative_marks === 'number' && payload.negative_marks > 0
          ? roundMarks(payload.negative_marks)
          : 0,
      is_published: isPublished,
      author_name: payload.author_name,
      author_role: payload.author_role,
      created_at: createdAt,
    };

    const questions: Question[] = payload.questions.map((draft, idx) => {
      const correctIndices = getCorrectIndices(draft);
      return {
        id: generateId('q'),
        quiz_id: quizId,
        owner_id: userId,
        order_index: idx,
        stem: draft.stem,
        options: [...draft.options] as [string, string, string, string],
        correct_index: correctIndices[0],
        correct_indices: correctIndices,
        explanation: draft.explanation,
        is_published: isPublished,
      };
    });

    store.quizzes.push(quiz);
    store.questions.push(...questions);
    this.writeStore(store);

    return { quiz, questions };
  }

  async getQuizzes(userId: string): Promise<QuizSummary[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const ownQuizzes = store.quizzes
      .filter((q) => q.owner_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return this.summarizeQuizzes(ownQuizzes, store.attempts, userId);
  }

  async getPublishedQuizzes(userId: string): Promise<QuizSummary[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const published = store.quizzes
      .filter((q) => q.is_published === true)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return this.summarizeQuizzes(published, store.attempts, userId);
  }

  async getQuiz(userId: string, quizId: string): Promise<QuizWithQuestions | null> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) return null;
    if (quiz.owner_id !== userId && quiz.is_published !== true) {
      throw new Error('PERMISSION_DENIED: You do not have permission to access this quiz.');
    }

    const questions = store.questions
      .filter((q) => q.quiz_id === quizId && (q.owner_id === userId || quiz.is_published === true))
      .sort((a, b) => a.order_index - b.order_index);

    return { quiz, questions };
  }

  async setQuizPublished(userId: string, quizId: string, isPublished: boolean): Promise<Quiz> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizIdx = store.quizzes.findIndex((q) => q.id === quizId);
    if (quizIdx === -1) throw new Error('Quiz not found.');
    if (store.quizzes[quizIdx].owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to update this quiz.');
    }

    store.quizzes[quizIdx] = {
      ...store.quizzes[quizIdx],
      is_published: isPublished,
    };
    store.questions = store.questions.map((q) =>
      q.quiz_id === quizId ? { ...q, is_published: isPublished } : q
    );
    this.writeStore(store);
    return store.quizzes[quizIdx];
  }

  async updateQuizSettings(
    userId: string,
    quizId: string,
    patch: UpdateQuizSettingsPayload
  ): Promise<Quiz> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizIdx = store.quizzes.findIndex((q) => q.id === quizId);
    if (quizIdx === -1) throw new Error('Quiz not found.');
    if (store.quizzes[quizIdx].owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to update this quiz.');
    }

    const updated: Quiz = {
      ...store.quizzes[quizIdx],
      topic: patch.topic,
      exam_category: patch.exam_category,
      time_limit_minutes: patch.time_limit_minutes,
      marks_per_question:
        typeof patch.marks_per_question === 'number' && patch.marks_per_question > 0
          ? roundMarks(patch.marks_per_question)
          : store.quizzes[quizIdx].marks_per_question ?? 1,
      negative_marks:
        typeof patch.negative_marks === 'number' && patch.negative_marks >= 0
          ? roundMarks(patch.negative_marks)
          : store.quizzes[quizIdx].negative_marks ?? 0,
      is_published: patch.is_published,
    };
    store.quizzes[quizIdx] = updated;
    store.questions = store.questions.map((q) =>
      q.quiz_id === quizId ? { ...q, is_published: patch.is_published } : q
    );
    this.writeStore(store);
    return updated;
  }

  async addQuestion(
    userId: string,
    quizId: string,
    draft: GeneratedQuestionDraft
  ): Promise<Question> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizIdx = store.quizzes.findIndex((q) => q.id === quizId);
    if (quizIdx === -1) throw new Error('Quiz not found.');
    const quiz = store.quizzes[quizIdx];
    if (quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }
    const existingCount = store.questions.filter((q) => q.quiz_id === quizId).length;
    if (existingCount >= MAX_MANUAL_MOCK_QUESTIONS) {
      throw new Error(`A mock test can contain up to ${MAX_MANUAL_MOCK_QUESTIONS} questions.`);
    }

    const correctIndices = getCorrectIndices(draft);
    const created: Question = {
      id: generateId('q'),
      quiz_id: quizId,
      owner_id: userId,
      order_index: existingCount,
      stem: draft.stem,
      options: [...draft.options] as [string, string, string, string],
      correct_index: correctIndices[0],
      correct_indices: correctIndices,
      explanation: draft.explanation,
      is_published: Boolean(quiz.is_published),
    };

    store.questions.push(created);
    store.quizzes[quizIdx] = {
      ...quiz,
      question_count: existingCount + 1,
    };
    this.writeStore(store);
    return created;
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

    const correctIndices = getCorrectIndices(patch);
    const updated: Question = {
      ...store.questions[qIdx],
      stem: patch.stem,
      options: [...patch.options] as [string, string, string, string],
      correct_index: correctIndices[0],
      correct_indices: correctIndices,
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
    if (quiz.owner_id !== userId && quiz.is_published !== true) {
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
    answersByQuestionId: Record<string, number | number[]>,
    options?: SubmitAttemptOptions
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
    if (!quiz || (quiz.owner_id !== userId && quiz.is_published !== true)) {
      throw new Error('PERMISSION_DENIED: Associated quiz not found or unauthorized.');
    }

    const questions = store.questions
      .filter((q) => q.quiz_id === quiz.id)
      .sort((a, b) => a.order_index - b.order_index);

    const { negativeMarks } = getQuizMarking(quiz);
    const allowPartial = Boolean(options?.allowPartialOnTimeout) || negativeMarks > 0;

    if (!allowPartial) {
      for (const q of questions) {
        const selected = normalizeAnswerSelection(answersByQuestionId[q.id]);
        if (selected.length === 0) {
          throw new Error('Answer all questions to submit.');
        }
      }
    }

    let score = 0;
    const savedAnswers: Answer[] = [];
    const items: AttemptAnswerDetail[] = [];

    for (const q of questions) {
      const selectedIndices = normalizeAnswerSelection(answersByQuestionId[q.id]);
      const correctIndices = getCorrectIndices(q);
      const isCorrect =
        selectedIndices.length > 0 && isSelectionCorrect(correctIndices, selectedIndices);
      if (isCorrect) score += 1;

      if (selectedIndices.length > 0) {
        savedAnswers.push({
          id: generateId('ans'),
          attempt_id: attempt.id,
          quiz_id: quiz.id,
          user_id: userId,
          question_id: q.id,
          selected_index: selectedIndices[0],
          selected_indices: selectedIndices,
        });
      }

      items.push({
        question: q,
        selected_index: selectedIndices[0] ?? -1,
        selected_indices: selectedIndices,
        is_correct: isCorrect,
      });
    }

    const summary = calculateMarksSummary(quiz, items);

    const updatedAttempt: Attempt = {
      ...attempt,
      status: 'submitted',
      score,
      total: questions.length,
      marks_scored: summary.marksScored,
      max_marks: summary.maxMarks,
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
    if (!quiz || (quiz.owner_id !== userId && quiz.is_published !== true)) {
      throw new Error('PERMISSION_DENIED: Associated quiz not accessible.');
    }

    const questions = store.questions
      .filter((q) => q.quiz_id === quiz.id)
      .sort((a, b) => a.order_index - b.order_index);
    const attemptAnswers = store.answers.filter(
      (a) => a.attempt_id === attempt.id && a.user_id === userId
    );
    const answerMap = new Map(attemptAnswers.map((a) => [a.question_id, a]));

    const items: AttemptAnswerDetail[] = questions.map((question) => {
      const ans = answerMap.get(question.id);
      const selectedIndices = ans
        ? getSelectedIndices({ selected_index: ans.selected_index, selected_indices: ans.selected_indices })
        : [];
      const correctIndices = getCorrectIndices(question);
      return {
        question,
        selected_index: selectedIndices[0] ?? -1,
        selected_indices: selectedIndices,
        is_correct: isSelectionCorrect(correctIndices, selectedIndices),
      };
    });

    return { attempt, quiz, items };
  }

  async getQuizAttempts(userId: string, quizId: string): Promise<Attempt[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz || (quiz.owner_id !== userId && quiz.is_published !== true)) {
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

  async getAnnouncements(userId: string): Promise<TeacherAnnouncement[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    return [...store.announcements]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 30);
  }

  async createAnnouncement(
    userId: string,
    payload: CreateAnnouncementPayload
  ): Promise<TeacherAnnouncement> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const created: TeacherAnnouncement = {
      id: generateId('ann'),
      owner_id: userId,
      title: payload.title,
      message: payload.message,
      category: payload.category,
      author_name: payload.author_name,
      ...(payload.quiz_id ? { quiz_id: payload.quiz_id } : {}),
      created_at: new Date().toISOString(),
    };
    store.announcements.push(created);
    this.writeStore(store);
    return created;
  }

  async deleteAnnouncement(userId: string, announcementId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const existing = store.announcements.find((a) => a.id === announcementId);
    if (!existing) throw new Error('Announcement not found.');
    if (existing.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to delete this notification.');
    }
    store.announcements = store.announcements.filter((a) => a.id !== announcementId);
    this.writeStore(store);
  }

  async getStudentAttemptEntries(userId: string): Promise<StudentAttemptEntry[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const store = this.readStore();
    const quizMap = new Map(store.quizzes.map((q) => [q.id, q]));

    return store.attempts
      .filter((a) => a.user_id === userId && a.status === 'submitted')
      .sort(
        (a, b) =>
          new Date(b.submitted_at ?? b.created_at).getTime() -
          new Date(a.submitted_at ?? a.created_at).getTime()
      )
      .map((att) => {
        const quiz = quizMap.get(att.quiz_id);
        const quizAvailable = Boolean(
          quiz && (quiz.owner_id === userId || quiz.is_published === true)
        );
        const marksPerQ = quiz ? getQuizMarking(quiz).marksPerQuestion : 1;
        const maxMarks =
          typeof att.max_marks === 'number' && att.max_marks > 0
            ? roundMarks(att.max_marks)
            : roundMarks(att.total * marksPerQ);
        const marksScored =
          typeof att.marks_scored === 'number' ? roundMarks(att.marks_scored) : att.score;
        const accuracyPct = att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
        const scorePct =
          maxMarks > 0
            ? Math.max(0, Math.min(100, Math.round((marksScored / maxMarks) * 100)))
            : accuracyPct;

        return {
          attempt: att,
          quizId: att.quiz_id,
          quizTopic: quiz?.topic || 'Practice Test',
          examCategory: quiz?.exam_category || 'General',
          isTeacherMock: Boolean(quiz?.is_published || quiz?.author_role === 'teacher'),
          quizAvailable,
          marksScored,
          maxMarks,
          accuracyPct,
          scorePct,
        };
      });
  }
}

export const defaultLocalStorageAdapter = new LocalStorageQuizAdapter();
