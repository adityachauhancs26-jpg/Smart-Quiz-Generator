import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Database,
  Eye,
  Globe,
  Lock,
  Play,
  PlusCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { QuizSummary, UserRole } from '../shared/types.ts';
import { ConfirmModal } from './ConfirmModal.tsx';

interface MyQuizzesPageProps {
  quizzes: QuizSummary[];
  userRole?: UserRole | null;
  loading: boolean;
  error: string | null;
  seeding: boolean;
  onRetry: () => void;
  onTakeQuiz: (quizId: string) => void;
  onReviewQuiz: (quizId: string) => void;
  onTogglePublish: (quizId: string, nextPublished: boolean) => Promise<void>;
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onCreateNew: () => void;
  onLoadSampleData: () => void;
}

export function MyQuizzesPage({
  quizzes,
  userRole = null,
  loading,
  error,
  seeding,
  onRetry,
  onTakeQuiz,
  onReviewQuiz,
  onTogglePublish,
  onDeleteQuiz,
  onCreateNew,
  onLoadSampleData,
}: MyQuizzesPageProps) {
  const [quizToDelete, setQuizToDelete] = useState<QuizSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!quizToDelete) return;
    setDeleting(true);
    await onDeleteQuiz(quizToDelete.id);
    setDeleting(false);
    setQuizToDelete(null);
  };

  const handleToggle = async (quiz: QuizSummary) => {
    setPublishingId(quiz.id);
    await onTogglePublish(quiz.id, !quiz.is_published);
    setPublishingId(null);
  };

  return (
    <section aria-labelledby="my-quizzes-heading" className="max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 id="my-quizzes-heading" className="text-3xl font-bold text-slate-900 mb-1">
            My Quizzes
          </h1>
          <p className="text-base text-slate-600">
            {userRole === 'teacher'
              ? 'Manage your Teacher mock tests, set visibility for competition-prep students, edit questions, or preview attempts.'
              : 'Your personal mock tests and practice quizzes. Build your own timed mock sets, review questions, or retake anytime.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLoadSampleData}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Database className="w-4 h-4" aria-hidden="true" />
            {seeding ? 'Loading samples...' : 'Load sample data'}
          </button>

          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            Create Mock Test
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-label="Loading quizzes">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-4"
            >
              <div className="h-5 bg-slate-200 rounded w-2/3" />
              <div className="h-4 bg-slate-100 rounded w-1/2" />
              <div className="pt-4 border-t border-slate-100 flex gap-2">
                <div className="h-9 bg-slate-200 rounded w-20" />
                <div className="h-9 bg-slate-100 rounded w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">No quizzes saved yet</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {userRole === 'teacher'
              ? 'Author a custom timed mock test with your own questions and options, or load sample quizzes to explore right away.'
              : 'Build your own custom timed mock test with positive/negative marking or generate from your notes.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              Create your first quiz
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              {seeding ? 'Loading...' : 'Load sample data'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {quizzes.map((quiz) => {
            const dateStr = new Date(quiz.created_at).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });
            const bestPct =
              quiz.best_score !== null && quiz.best_total
                ? Math.round((quiz.best_score / quiz.best_total) * 100)
                : null;
            const timerLabel =
              quiz.time_limit_minutes && quiz.time_limit_minutes > 0
                ? `${quiz.time_limit_minutes} min timed`
                : 'Untimed';
            const isPublished = Boolean(quiz.is_published);
            const isToggling = publishingId === quiz.id;

            return (
              <article
                key={quiz.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 mb-2">
                    {quiz.topic}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-3">
                    {quiz.exam_category && (
                      <>
                        <span className="font-semibold text-blue-700">{quiz.exam_category}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-mono tabular-nums">
                      {quiz.question_count} {quiz.question_count === 1 ? 'question' : 'questions'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{timerLabel}</span>
                    {userRole === 'teacher' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={isPublished ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                          {isPublished ? 'Published to Mock Tests' : 'Private draft'}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{dateStr}</span>
                  </div>

                  <p className="text-sm text-slate-600">
                    Best score:{' '}
                    {quiz.best_score !== null && quiz.best_total ? (
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {quiz.best_score}/{quiz.best_total} ({bestPct}%)
                      </span>
                    ) : (
                      <span className="text-slate-500">Not attempted yet</span>
                    )}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onTakeQuiz(quiz.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Take
                    </button>
                    <button
                      type="button"
                      onClick={() => onReviewQuiz(quiz.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit / Review
                    </button>
                    {userRole === 'teacher' && (
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => void handleToggle(quiz)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50 ${
                          isPublished
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isPublished ? (
                          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {isToggling
                          ? 'Updating...'
                          : isPublished
                          ? 'Published'
                          : 'Publish'}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setQuizToDelete(quiz)}
                    aria-label={`Delete quiz ${quiz.topic}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(quizToDelete)}
        title="Delete this quiz?"
        description={`Are you sure you want to delete "${quizToDelete?.topic ?? ''}"? All of its questions, attempts, and answers will be permanently removed.`}
        confirmLabel="Delete quiz"
        variant="danger"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setQuizToDelete(null)}
      />
    </section>
  );
}
