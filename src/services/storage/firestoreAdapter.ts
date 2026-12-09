import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  calculateMarksSummary,
  getCorrectIndices,
  getQuizMarking,
  getSelectedIndices,
  isSelectionCorrect,
  normalizeAnswerSelection,
  roundMarks,
  type AnnouncementCategory,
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
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  CreateAnnouncementPayload,
  CreateQuizPayload,
  QuizStorageAdapter,
  SubmitAttemptOptions,
  UpdateQuizSettingsPayload,
} from './types.ts';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

const FIRESTORE_BATCH_CHUNK_SIZE = 400;

async function commitBatchOperations(
  operations: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = operations.slice(i, i + FIRESTORE_BATCH_CHUNK_SIZE);
    for (const applyOp of slice) {
      applyOp(batch);
    }
    await batch.commit();
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function mapQuizDoc(data: Record<string, unknown>): Quiz {
  return {
    id: String(data.id),
    owner_id: String(data.owner_id),
    topic: String(data.topic),
    source_text: String(data.source_text),
    source_mode: data.source_mode === 'mock' ? 'mock' : 'gemini',
    question_count: Number(data.question_count),
    exam_category: typeof data.exam_category === 'string' ? data.exam_category : undefined,
    time_limit_minutes:
      typeof data.time_limit_minutes === 'number' ? data.time_limit_minutes : undefined,
    marks_per_question:
      typeof data.marks_per_question === 'number' ? data.marks_per_question : 1,
    negative_marks: typeof data.negative_marks === 'number' ? data.negative_marks : 0,
    is_published: typeof data.is_published === 'boolean' ? data.is_published : false,
    author_name: typeof data.author_name === 'string' ? data.author_name : undefined,
    author_role:
      data.author_role === 'teacher' || data.author_role === 'student'
        ? data.author_role
        : undefined,
    created_at: toIsoString(data.created_at),
  };
}

function summarizeFromDocs(
  quizDocs: QueryDocumentSnapshot[],
  attemptDocs: QueryDocumentSnapshot[]
): QuizSummary[] {
  const attemptsByQuiz = new Map<string, Attempt[]>();
  for (const snap of attemptDocs) {
    const data = snap.data();
    if (data.status !== 'submitted') continue;
    const att: Attempt = {
      id: data.id,
      quiz_id: data.quiz_id,
      user_id: data.user_id,
      status: data.status,
      score: data.score,
      total: data.total,
      marks_scored: typeof data.marks_scored === 'number' ? data.marks_scored : undefined,
      max_marks: typeof data.max_marks === 'number' ? data.max_marks : undefined,
      created_at: toIsoString(data.created_at),
      submitted_at: data.submitted_at ? toIsoString(data.submitted_at) : null,
    };
    const list = attemptsByQuiz.get(att.quiz_id) ?? [];
    list.push(att);
    attemptsByQuiz.set(att.quiz_id, list);
  }

  const quizzes: QuizSummary[] = quizDocs.map((snap) => {
    const quiz = mapQuizDoc(snap.data());
    const submittedAttempts = attemptsByQuiz.get(quiz.id) ?? [];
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

  return quizzes.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export class FirestoreQuizAdapter implements QuizStorageAdapter {
  readonly kind = 'firestore' as const;

  async createQuiz(userId: string, payload: CreateQuizPayload): Promise<QuizWithQuestions> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const quizId = generateId('quiz');
    const nowIso = new Date().toISOString();
    const isPublished = Boolean(payload.is_published);

    const quizDocPayload: Record<string, unknown> = {
      id: quizId,
      owner_id: userId,
      topic: payload.topic,
      source_text: payload.source_text,
      source_mode: payload.source_mode,
      question_count: payload.questions.length,
      is_published: isPublished,
      created_at: serverTimestamp(),
    };
    if (payload.exam_category && payload.exam_category.trim()) {
      quizDocPayload.exam_category = payload.exam_category.trim().slice(0, 40);
    }
    if (typeof payload.time_limit_minutes === 'number' && payload.time_limit_minutes >= 0) {
      quizDocPayload.time_limit_minutes = Math.min(180, Math.round(payload.time_limit_minutes));
    }
    const marksPerQuestion =
      typeof payload.marks_per_question === 'number' && payload.marks_per_question > 0
        ? roundMarks(payload.marks_per_question)
        : 1;
    const negativeMarks =
      typeof payload.negative_marks === 'number' && payload.negative_marks > 0
        ? roundMarks(payload.negative_marks)
        : 0;
    quizDocPayload.marks_per_question = marksPerQuestion;
    quizDocPayload.negative_marks = negativeMarks;
    if (payload.author_name && payload.author_name.trim()) {
      quizDocPayload.author_name = payload.author_name.trim().slice(0, 80);
    }
    if (payload.author_role === 'teacher' || payload.author_role === 'student') {
      quizDocPayload.author_role = payload.author_role;
    }

    const quizRef = doc(db, 'quizzes', quizId);
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
      (batch) => batch.set(quizRef, quizDocPayload),
    ];

    const questions: Question[] = payload.questions.map((draft, idx) => {
      const qId = generateId('q');
      const qRef = doc(db, 'questions', qId);
      const correctIndices = getCorrectIndices(draft);
      const qRecord: Question = {
        id: qId,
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
      ops.push((batch) => batch.set(qRef, qRecord));
      return qRecord;
    });

    try {
      await commitBatchOperations(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `quizzes/${quizId}`);
    }

    const quiz: Quiz = {
      id: quizId,
      owner_id: userId,
      topic: payload.topic,
      source_text: payload.source_text,
      source_mode: payload.source_mode,
      question_count: questions.length,
      exam_category: quizDocPayload.exam_category as string | undefined,
      time_limit_minutes: quizDocPayload.time_limit_minutes as number | undefined,
      marks_per_question: marksPerQuestion,
      negative_marks: negativeMarks,
      is_published: isPublished,
      author_name: quizDocPayload.author_name as string | undefined,
      author_role: quizDocPayload.author_role as Quiz['author_role'],
      created_at: nowIso,
    };

    return { quiz, questions };
  }

  async getQuizzes(userId: string): Promise<QuizSummary[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let quizDocs;
    try {
      const q = query(
        collection(db, 'quizzes'),
        where('owner_id', '==', userId),
        limit(100)
      );
      quizDocs = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'quizzes');
    }

    let attemptDocs;
    try {
      const attQ = query(
        collection(db, 'attempts'),
        where('user_id', '==', userId),
        limit(200)
      );
      attemptDocs = await getDocs(attQ);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }

    return summarizeFromDocs(quizDocs.docs, attemptDocs.docs);
  }

  async getPublishedQuizzes(userId: string): Promise<QuizSummary[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let quizDocs;
    try {
      const q = query(
        collection(db, 'quizzes'),
        where('is_published', '==', true),
        limit(100)
      );
      quizDocs = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'quizzes');
    }

    let attemptDocs;
    try {
      const attQ = query(
        collection(db, 'attempts'),
        where('user_id', '==', userId),
        limit(200)
      );
      attemptDocs = await getDocs(attQ);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }

    return summarizeFromDocs(quizDocs.docs, attemptDocs.docs);
  }

  async getQuiz(userId: string, quizId: string): Promise<QuizWithQuestions | null> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let quizSnap;
    try {
      quizSnap = await getDoc(doc(db, 'quizzes', quizId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `quizzes/${quizId}`);
    }

    if (!quizSnap.exists()) return null;
    const data = quizSnap.data();
    const isOwner = data.owner_id === userId;
    const isPublished = data.is_published === true;
    if (!isOwner && !isPublished) {
      throw new Error('PERMISSION_DENIED: You do not have permission to access this quiz.');
    }

    let qSnaps;
    try {
      const qQuery = isOwner
        ? query(
            collection(db, 'questions'),
            where('owner_id', '==', userId),
            where('quiz_id', '==', quizId),
            limit(250)
          )
        : query(
            collection(db, 'questions'),
            where('is_published', '==', true),
            where('quiz_id', '==', quizId),
            limit(250)
          );
      qSnaps = await getDocs(qQuery);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'questions');
    }

    const questions: Question[] = qSnaps.docs
      .map((snap) => {
        const qd = snap.data();
        const correctIndices = getCorrectIndices({
          correct_index: qd.correct_index,
          correct_indices: qd.correct_indices,
        });
        return {
          id: qd.id,
          quiz_id: qd.quiz_id,
          owner_id: qd.owner_id,
          order_index: qd.order_index,
          stem: qd.stem,
          options: [...qd.options] as [string, string, string, string],
          correct_index: correctIndices[0],
          correct_indices: correctIndices,
          explanation: qd.explanation,
          is_published: typeof qd.is_published === 'boolean' ? qd.is_published : false,
        };
      })
      .sort((a, b) => a.order_index - b.order_index);

    return {
      quiz: mapQuizDoc(data),
      questions,
    };
  }

  async setQuizPublished(userId: string, quizId: string, isPublished: boolean): Promise<Quiz> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
      (batch) => batch.update(doc(db, 'quizzes', quizId), { is_published: isPublished }),
      ...quizBundle.questions.map(
        (q) => (batch: ReturnType<typeof writeBatch>) =>
          batch.update(doc(db, 'questions', q.id), { is_published: isPublished })
      ),
    ];

    try {
      await commitBatchOperations(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `quizzes/${quizId}`);
    }

    return {
      ...quizBundle.quiz,
      is_published: isPublished,
    };
  }

  async updateQuizSettings(
    userId: string,
    quizId: string,
    patch: UpdateQuizSettingsPayload
  ): Promise<Quiz> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }

    const marksPerQuestion =
      typeof patch.marks_per_question === 'number' && patch.marks_per_question > 0
        ? roundMarks(patch.marks_per_question)
        : quizBundle.quiz.marks_per_question ?? 1;
    const negativeMarks =
      typeof patch.negative_marks === 'number' && patch.negative_marks >= 0
        ? roundMarks(patch.negative_marks)
        : quizBundle.quiz.negative_marks ?? 0;

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
      (batch) =>
        batch.update(doc(db, 'quizzes', quizId), {
          topic: patch.topic,
          exam_category: patch.exam_category,
          time_limit_minutes: patch.time_limit_minutes,
          marks_per_question: marksPerQuestion,
          negative_marks: negativeMarks,
          is_published: patch.is_published,
        }),
    ];
    if (Boolean(quizBundle.quiz.is_published) !== patch.is_published) {
      for (const q of quizBundle.questions) {
        ops.push((batch) =>
          batch.update(doc(db, 'questions', q.id), { is_published: patch.is_published })
        );
      }
    }

    try {
      await commitBatchOperations(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `quizzes/${quizId}`);
    }

    return {
      ...quizBundle.quiz,
      topic: patch.topic,
      exam_category: patch.exam_category,
      time_limit_minutes: patch.time_limit_minutes,
      marks_per_question: marksPerQuestion,
      negative_marks: negativeMarks,
      is_published: patch.is_published,
    };
  }

  async addQuestion(
    userId: string,
    quizId: string,
    draft: GeneratedQuestionDraft
  ): Promise<Question> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }
    if (quizBundle.questions.length >= MAX_MANUAL_MOCK_QUESTIONS) {
      throw new Error(`A mock test can contain up to ${MAX_MANUAL_MOCK_QUESTIONS} questions.`);
    }

    const qId = generateId('q');
    const correctIndices = getCorrectIndices(draft);
    const created: Question = {
      id: qId,
      quiz_id: quizId,
      owner_id: userId,
      order_index: quizBundle.questions.length,
      stem: draft.stem,
      options: [...draft.options] as [string, string, string, string],
      correct_index: correctIndices[0],
      correct_indices: correctIndices,
      explanation: draft.explanation,
      is_published: Boolean(quizBundle.quiz.is_published),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'questions', qId), created);
    batch.update(doc(db, 'quizzes', quizId), {
      question_count: quizBundle.questions.length + 1,
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `questions/${qId}`);
    }

    return created;
  }

  async updateQuestion(
    userId: string,
    quizId: string,
    questionId: string,
    patch: GeneratedQuestionDraft
  ): Promise<Question> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const qRef = doc(db, 'questions', questionId);
    let qSnap;
    try {
      qSnap = await getDoc(qRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `questions/${questionId}`);
    }

    if (!qSnap.exists()) throw new Error('Question not found.');
    const existing = qSnap.data();
    if (existing.owner_id !== userId || existing.quiz_id !== quizId) {
      throw new Error('PERMISSION_DENIED: You do not own this question.');
    }

    const correctIndices = getCorrectIndices(patch);
    try {
      await updateDoc(qRef, {
        stem: patch.stem,
        options: [...patch.options],
        correct_index: correctIndices[0],
        correct_indices: correctIndices,
        explanation: patch.explanation,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `questions/${questionId}`);
    }

    return {
      id: existing.id,
      quiz_id: existing.quiz_id,
      owner_id: existing.owner_id,
      order_index: existing.order_index,
      stem: patch.stem,
      options: [...patch.options] as [string, string, string, string],
      correct_index: correctIndices[0],
      correct_indices: correctIndices,
      explanation: patch.explanation,
      is_published: typeof existing.is_published === 'boolean' ? existing.is_published : false,
    };
  }

  async deleteQuestion(userId: string, quizId: string, questionId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }
    if (quizBundle.questions.length <= 1) {
      throw new Error('A quiz must keep at least 1 question.');
    }

    const remaining = quizBundle.questions.filter((q) => q.id !== questionId);
    if (remaining.length === quizBundle.questions.length) {
      throw new Error('Question not found.');
    }

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
      (batch) => batch.delete(doc(db, 'questions', questionId)),
    ];
    remaining.forEach((q, idx) => {
      if (q.order_index !== idx) {
        ops.push((batch) => batch.update(doc(db, 'questions', q.id), { order_index: idx }));
      }
    });
    ops.push((batch) =>
      batch.update(doc(db, 'quizzes', quizId), { question_count: remaining.length })
    );

    try {
      await commitBatchOperations(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `questions/${questionId}`);
    }
  }

  async deleteQuiz(userId: string, quizId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.quiz.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this quiz.');
    }

    let attemptSnaps;
    let answerSnaps;
    try {
      attemptSnaps = await getDocs(
        query(
          collection(db, 'attempts'),
          where('user_id', '==', userId),
          where('quiz_id', '==', quizId),
          limit(200)
        )
      );
      answerSnaps = await getDocs(
        query(
          collection(db, 'answers'),
          where('user_id', '==', userId),
          where('quiz_id', '==', quizId),
          limit(500)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
      (batch) => batch.delete(doc(db, 'quizzes', quizId)),
      ...quizBundle.questions.map(
        (q) => (batch: ReturnType<typeof writeBatch>) => batch.delete(doc(db, 'questions', q.id))
      ),
      ...attemptSnaps.docs.map(
        (att) => (batch: ReturnType<typeof writeBatch>) => batch.delete(att.ref)
      ),
      ...answerSnaps.docs.map(
        (ans) => (batch: ReturnType<typeof writeBatch>) => batch.delete(ans.ref)
      ),
    ];

    try {
      await commitBatchOperations(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `quizzes/${quizId}`);
    }
  }

  async startAttempt(userId: string, quizId: string): Promise<Attempt> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.questions.length === 0) {
      throw new Error('This quiz has no questions.');
    }

    const attemptId = generateId('att');
    const attemptRef = doc(db, 'attempts', attemptId);
    const nowIso = new Date().toISOString();

    try {
      await writeBatch(db)
        .set(attemptRef, {
          id: attemptId,
          quiz_id: quizId,
          user_id: userId,
          status: 'in_progress',
          score: 0,
          total: quizBundle.questions.length,
          created_at: serverTimestamp(),
          submitted_at: null,
        })
        .commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `attempts/${attemptId}`);
    }

    return {
      id: attemptId,
      quiz_id: quizId,
      user_id: userId,
      status: 'in_progress',
      score: 0,
      total: quizBundle.questions.length,
      created_at: nowIso,
      submitted_at: null,
    };
  }

  async submitAttempt(
    userId: string,
    attemptId: string,
    answersByQuestionId: Record<string, number | number[]>,
    options?: SubmitAttemptOptions
  ): Promise<AttemptResults> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let attemptSnap;
    try {
      attemptSnap = await getDoc(doc(db, 'attempts', attemptId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `attempts/${attemptId}`);
    }

    if (!attemptSnap.exists()) throw new Error('Attempt not found.');
    const attData = attemptSnap.data();
    if (attData.user_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not own this attempt.');
    }
    if (attData.status === 'submitted') {
      throw new Error('This quiz attempt has already been submitted.');
    }

    const quizBundle = await this.getQuiz(userId, attData.quiz_id);
    if (!quizBundle) throw new Error('Associated quiz not found.');

    const { negativeMarks } = getQuizMarking(quizBundle.quiz);
    const allowPartial = Boolean(options?.allowPartialOnTimeout) || negativeMarks > 0;

    if (!allowPartial) {
      for (const q of quizBundle.questions) {
        const selected = normalizeAnswerSelection(answersByQuestionId[q.id]);
        if (selected.length === 0) {
          throw new Error('Answer all questions to submit.');
        }
      }
    }

    let score = 0;
    const items: AttemptAnswerDetail[] = [];
    const answerOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    for (const q of quizBundle.questions) {
      const selectedIndices = normalizeAnswerSelection(answersByQuestionId[q.id]);
      const correctIndices = getCorrectIndices(q);
      const isCorrect =
        selectedIndices.length > 0 && isSelectionCorrect(correctIndices, selectedIndices);
      if (isCorrect) score += 1;

      if (selectedIndices.length > 0) {
        const ansId = generateId('ans');
        const answerRecord: Answer = {
          id: ansId,
          attempt_id: attemptId,
          quiz_id: quizBundle.quiz.id,
          user_id: userId,
          question_id: q.id,
          selected_index: selectedIndices[0],
          selected_indices: selectedIndices,
        };
        answerOps.push((batch) => batch.set(doc(db, 'answers', ansId), answerRecord));
      }

      items.push({
        question: q,
        selected_index: selectedIndices[0] ?? -1,
        selected_indices: selectedIndices,
        is_correct: isCorrect,
      });
    }

    const summary = calculateMarksSummary(quizBundle.quiz, items);

    answerOps.push((batch) =>
      batch.update(doc(db, 'attempts', attemptId), {
        status: 'submitted',
        score,
        marks_scored: summary.marksScored,
        max_marks: summary.maxMarks,
        submitted_at: serverTimestamp(),
      })
    );

    try {
      await commitBatchOperations(answerOps);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `attempts/${attemptId}`);
    }

    const submittedAttempt: Attempt = {
      id: attemptId,
      quiz_id: quizBundle.quiz.id,
      user_id: userId,
      status: 'submitted',
      score,
      total: quizBundle.questions.length,
      marks_scored: summary.marksScored,
      max_marks: summary.maxMarks,
      created_at: toIsoString(attData.created_at),
      submitted_at: new Date().toISOString(),
    };

    return {
      attempt: submittedAttempt,
      quiz: quizBundle.quiz,
      items,
    };
  }

  async getAttemptResults(userId: string, attemptId: string): Promise<AttemptResults | null> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let attemptSnap;
    try {
      attemptSnap = await getDoc(doc(db, 'attempts', attemptId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `attempts/${attemptId}`);
    }

    if (!attemptSnap.exists()) return null;
    const attData = attemptSnap.data();
    if (attData.user_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to view these results.');
    }

    const quizBundle = await this.getQuiz(userId, attData.quiz_id);
    if (!quizBundle) throw new Error('Associated quiz not found.');

    let answerSnaps;
    try {
      answerSnaps = await getDocs(
        query(
          collection(db, 'answers'),
          where('user_id', '==', userId),
          where('attempt_id', '==', attemptId),
          limit(250)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'answers');
    }

    const answerMap = new Map<string, { selected_index: number; selected_indices?: number[] }>();
    for (const snap of answerSnaps.docs) {
      const ad = snap.data();
      answerMap.set(ad.question_id, {
        selected_index: ad.selected_index,
        selected_indices: ad.selected_indices,
      });
    }

    const items: AttemptAnswerDetail[] = quizBundle.questions.map((question) => {
      const ans = answerMap.get(question.id);
      const selectedIndices = ans ? getSelectedIndices(ans) : [];
      const correctIndices = getCorrectIndices(question);
      return {
        question,
        selected_index: selectedIndices[0] ?? -1,
        selected_indices: selectedIndices,
        is_correct: isSelectionCorrect(correctIndices, selectedIndices),
      };
    });

    return {
      attempt: {
        id: attData.id,
        quiz_id: attData.quiz_id,
        user_id: attData.user_id,
        status: attData.status,
        score: attData.score,
        total: attData.total,
        marks_scored: typeof attData.marks_scored === 'number' ? attData.marks_scored : undefined,
        max_marks: typeof attData.max_marks === 'number' ? attData.max_marks : undefined,
        created_at: toIsoString(attData.created_at),
        submitted_at: attData.submitted_at ? toIsoString(attData.submitted_at) : null,
      },
      quiz: quizBundle.quiz,
      items,
    };
  }

  async getQuizAttempts(userId: string, quizId: string): Promise<Attempt[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let attemptSnaps;
    try {
      attemptSnaps = await getDocs(
        query(
          collection(db, 'attempts'),
          where('user_id', '==', userId),
          where('quiz_id', '==', quizId),
          limit(50)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }

    return attemptSnaps.docs
      .map((snap) => {
        const d = snap.data();
        return {
          id: d.id,
          quiz_id: d.quiz_id,
          user_id: d.user_id,
          status: d.status,
          score: d.score,
          total: d.total,
          marks_scored: typeof d.marks_scored === 'number' ? d.marks_scored : undefined,
          max_marks: typeof d.max_marks === 'number' ? d.max_marks : undefined,
          created_at: toIsoString(d.created_at),
          submitted_at: d.submitted_at ? toIsoString(d.submitted_at) : null,
        } as Attempt;
      })
      .filter((a) => a.status === 'submitted')
      .sort(
        (a, b) =>
          new Date(b.submitted_at ?? b.created_at).getTime() -
          new Date(a.submitted_at ?? a.created_at).getTime()
      );
  }

  async getAnnouncements(userId: string): Promise<TeacherAnnouncement[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let annSnaps;
    try {
      const q = query(
        collection(db, 'announcements'),
        orderBy('created_at', 'desc'),
        limit(30)
      );
      annSnaps = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'announcements');
    }

    return annSnaps.docs.map((snap) => {
      const d = snap.data();
      const cat = d.category;
      const safeCategory: AnnouncementCategory =
        cat === 'Mock Test' || cat === 'Exam Info' || cat === 'Schedule' || cat === 'General'
          ? cat
          : 'Exam Info';
      return {
        id: String(d.id),
        owner_id: String(d.owner_id),
        title: String(d.title),
        message: String(d.message),
        category: safeCategory,
        author_name: String(d.author_name || 'Teacher'),
        ...(typeof d.quiz_id === 'string' && d.quiz_id ? { quiz_id: d.quiz_id } : {}),
        created_at: toIsoString(d.created_at),
      };
    });
  }

  async createAnnouncement(
    userId: string,
    payload: CreateAnnouncementPayload
  ): Promise<TeacherAnnouncement> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const annId = generateId('ann');
    const nowIso = new Date().toISOString();
    const docPayload: Record<string, unknown> = {
      id: annId,
      owner_id: userId,
      title: payload.title,
      message: payload.message,
      category: payload.category,
      author_name: payload.author_name,
      created_at: serverTimestamp(),
    };
    if (payload.quiz_id && payload.quiz_id.trim()) {
      docPayload.quiz_id = payload.quiz_id.trim();
    }

    try {
      await setDoc(doc(db, 'announcements', annId), docPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `announcements/${annId}`);
    }

    return {
      id: annId,
      owner_id: userId,
      title: payload.title,
      message: payload.message,
      category: payload.category,
      author_name: payload.author_name,
      ...(payload.quiz_id ? { quiz_id: payload.quiz_id } : {}),
      created_at: nowIso,
    };
  }

  async deleteAnnouncement(userId: string, announcementId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const ref = doc(db, 'announcements', announcementId);
    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `announcements/${announcementId}`);
    }
    if (!snap.exists()) throw new Error('Announcement not found.');
    if (snap.data().owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to delete this notification.');
    }

    try {
      await deleteDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `announcements/${announcementId}`);
    }
  }

  async getStudentAttemptEntries(userId: string): Promise<StudentAttemptEntry[]> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    let attemptSnaps;
    let ownQuizSnaps;
    let pubQuizSnaps;
    try {
      [attemptSnaps, ownQuizSnaps, pubQuizSnaps] = await Promise.all([
        getDocs(
          query(
            collection(db, 'attempts'),
            where('user_id', '==', userId),
            limit(200)
          )
        ),
        getDocs(
          query(
            collection(db, 'quizzes'),
            where('owner_id', '==', userId),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, 'quizzes'),
            where('is_published', '==', true),
            limit(100)
          )
        ),
      ]);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }

    const quizMap = new Map<string, Quiz>();
    for (const snap of ownQuizSnaps.docs) {
      const q = mapQuizDoc(snap.data());
      quizMap.set(q.id, q);
    }
    for (const snap of pubQuizSnaps.docs) {
      const q = mapQuizDoc(snap.data());
      if (!quizMap.has(q.id)) {
        quizMap.set(q.id, q);
      }
    }

    return attemptSnaps.docs
      .map((snap) => {
        const d = snap.data();
        return {
          id: String(d.id),
          quiz_id: String(d.quiz_id),
          user_id: String(d.user_id),
          status: d.status,
          score: Number(d.score),
          total: Number(d.total),
          marks_scored: typeof d.marks_scored === 'number' ? d.marks_scored : undefined,
          max_marks: typeof d.max_marks === 'number' ? d.max_marks : undefined,
          created_at: toIsoString(d.created_at),
          submitted_at: d.submitted_at ? toIsoString(d.submitted_at) : null,
        } as Attempt;
      })
      .filter((att) => att.status === 'submitted')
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

export const firestoreAdapter = new FirestoreQuizAdapter();
