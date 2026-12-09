import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type { CreateQuizPayload, QuizStorageAdapter } from './types.ts';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export class FirestoreQuizAdapter implements QuizStorageAdapter {
  readonly kind = 'firestore' as const;

  async createQuiz(userId: string, payload: CreateQuizPayload): Promise<QuizWithQuestions> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');
    const quizId = generateId('quiz');
    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);

    const quizRef = doc(db, 'quizzes', quizId);
    batch.set(quizRef, {
      id: quizId,
      owner_id: userId,
      topic: payload.topic,
      source_text: payload.source_text,
      source_mode: payload.source_mode,
      question_count: payload.questions.length,
      created_at: serverTimestamp(),
    });

    const questions: Question[] = payload.questions.map((draft, idx) => {
      const qId = generateId('q');
      const qRef = doc(db, 'questions', qId);
      const qRecord: Question = {
        id: qId,
        quiz_id: quizId,
        owner_id: userId,
        order_index: idx,
        stem: draft.stem,
        options: [...draft.options] as [string, string, string, string],
        correct_index: draft.correct_index,
        explanation: draft.explanation,
      };
      batch.set(qRef, qRecord);
      return qRecord;
    });

    try {
      await batch.commit();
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

    const attemptsByQuiz = new Map<string, Attempt[]>();
    for (const snap of attemptDocs.docs) {
      const data = snap.data();
      if (data.status !== 'submitted') continue;
      const att: Attempt = {
        id: data.id,
        quiz_id: data.quiz_id,
        user_id: data.user_id,
        status: data.status,
        score: data.score,
        total: data.total,
        created_at: toIsoString(data.created_at),
        submitted_at: data.submitted_at ? toIsoString(data.submitted_at) : null,
      };
      const list = attemptsByQuiz.get(att.quiz_id) ?? [];
      list.push(att);
      attemptsByQuiz.set(att.quiz_id, list);
    }

    const quizzes: QuizSummary[] = quizDocs.docs.map((snap) => {
      const data = snap.data();
      const quiz: Quiz = {
        id: data.id,
        owner_id: data.owner_id,
        topic: data.topic,
        source_text: data.source_text,
        source_mode: data.source_mode,
        question_count: data.question_count,
        created_at: toIsoString(data.created_at),
      };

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
    if (data.owner_id !== userId) {
      throw new Error('PERMISSION_DENIED: You do not have permission to access this quiz.');
    }

    let qSnaps;
    try {
      const qQuery = query(
        collection(db, 'questions'),
        where('owner_id', '==', userId),
        where('quiz_id', '==', quizId),
        limit(50)
      );
      qSnaps = await getDocs(qQuery);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'questions');
    }

    const questions: Question[] = qSnaps.docs
      .map((snap) => {
        const qd = snap.data();
        return {
          id: qd.id,
          quiz_id: qd.quiz_id,
          owner_id: qd.owner_id,
          order_index: qd.order_index,
          stem: qd.stem,
          options: [...qd.options] as [string, string, string, string],
          correct_index: qd.correct_index,
          explanation: qd.explanation,
        };
      })
      .sort((a, b) => a.order_index - b.order_index);

    return {
      quiz: {
        id: data.id,
        owner_id: data.owner_id,
        topic: data.topic,
        source_text: data.source_text,
        source_mode: data.source_mode,
        question_count: data.question_count,
        created_at: toIsoString(data.created_at),
      },
      questions,
    };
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

    try {
      await updateDoc(qRef, {
        stem: patch.stem,
        options: [...patch.options],
        correct_index: patch.correct_index,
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
      correct_index: patch.correct_index,
      explanation: patch.explanation,
    };
  }

  async deleteQuestion(userId: string, quizId: string, questionId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');
    if (quizBundle.questions.length <= 1) {
      throw new Error('A quiz must keep at least 1 question.');
    }

    const remaining = quizBundle.questions.filter((q) => q.id !== questionId);
    if (remaining.length === quizBundle.questions.length) {
      throw new Error('Question not found.');
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, 'questions', questionId));
    remaining.forEach((q, idx) => {
      if (q.order_index !== idx) {
        batch.update(doc(db, 'questions', q.id), { order_index: idx });
      }
    });
    batch.update(doc(db, 'quizzes', quizId), { question_count: remaining.length });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `questions/${questionId}`);
    }
  }

  async deleteQuiz(userId: string, quizId: string): Promise<void> {
    if (!userId) throw new Error('PERMISSION_DENIED: User must be signed in.');

    const quizBundle = await this.getQuiz(userId, quizId);
    if (!quizBundle) throw new Error('Quiz not found.');

    let attemptSnaps;
    let answerSnaps;
    try {
      attemptSnaps = await getDocs(
        query(collection(db, 'attempts'), where('user_id', '==', userId), where('quiz_id', '==', quizId), limit(100))
      );
      answerSnaps = await getDocs(
        query(collection(db, 'answers'), where('user_id', '==', userId), where('quiz_id', '==', quizId), limit(300))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, 'quizzes', quizId));
    for (const q of quizBundle.questions) {
      batch.delete(doc(db, 'questions', q.id));
    }
    for (const att of attemptSnaps.docs) {
      batch.delete(att.ref);
    }
    for (const ans of answerSnaps.docs) {
      batch.delete(ans.ref);
    }

    try {
      await batch.commit();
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
    answersByQuestionId: Record<string, number>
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

    for (const q of quizBundle.questions) {
      const selected = answersByQuestionId[q.id];
      if (!Number.isInteger(selected) || selected < 0 || selected > 3) {
        throw new Error('Answer all questions to submit.');
      }
    }

    let score = 0;
    const items: AttemptAnswerDetail[] = [];
    const batch = writeBatch(db);

    for (const q of quizBundle.questions) {
      const selectedIndex = answersByQuestionId[q.id];
      const isCorrect = selectedIndex === q.correct_index;
      if (isCorrect) score += 1;

      const ansId = generateId('ans');
      const answerRecord: Answer = {
        id: ansId,
        attempt_id: attemptId,
        quiz_id: quizBundle.quiz.id,
        user_id: userId,
        question_id: q.id,
        selected_index: selectedIndex,
      };
      batch.set(doc(db, 'answers', ansId), answerRecord);

      items.push({
        question: q,
        selected_index: selectedIndex,
        is_correct: isCorrect,
      });
    }

    batch.update(doc(db, 'attempts', attemptId), {
      status: 'submitted',
      score,
      submitted_at: serverTimestamp(),
    });

    try {
      await batch.commit();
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
          limit(50)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'answers');
    }

    const answerMap = new Map<string, number>();
    for (const snap of answerSnaps.docs) {
      const ad = snap.data();
      answerMap.set(ad.question_id, ad.selected_index);
    }

    const items: AttemptAnswerDetail[] = quizBundle.questions.map((question) => {
      const selected = answerMap.get(question.id) ?? -1;
      return {
        question,
        selected_index: selected,
        is_correct: selected === question.correct_index,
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
}

export const firestoreAdapter = new FirestoreQuizAdapter();
