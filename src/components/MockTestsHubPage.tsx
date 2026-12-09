import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Database,
  Link2,
  LogIn,
  Play,
  PlusCircle,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  EXAM_CATEGORIES,
  formatMarkingSchemeLabel,
  type QuizSummary,
  type UserRole,
} from '../shared/types.ts';

interface MockTestsHubPageProps {
  quizzes: QuizSummary[];
  userRole: UserRole | null;
  currentUserId: string;
  loading: boolean;
  error: string | null;
  seeding: boolean;
  pendingSharedTestPrompt?: boolean;
  onSignInForSharedTest?: () => void;
  onRetry: () => void;
  onStartMockTest: (quizId: string) => void;
  onCreateMockTest: () => void;
  onCopyStudentLink?: (quizId: string, topic: string) => void;
  onLoadSampleMocks: () => void;
}

export function MockTestsHubPage({
  quizzes,
  userRole,
  currentUserId,
  loading,
  error,
  seeding,
  pendingSharedTestPrompt = false,
  onSignInForSharedTest,
  onRetry,
  onStartMockTest,
  onCreateMockTest,
  onCopyStudentLink,
  onLoadSampleMocks,
}: MockTestsHubPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes.filter((quiz) => {
      const cat = quiz.exam_category || 'General';
      if (selectedCategory !== 'All' && cat !== selectedCategory) return false;
      if (!q) return true;
      return (
        quiz.topic.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        (quiz.author_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [quizzes, selectedCategory, searchQuery]);

  const filterOptions = ['All', ...EXAM_CATEGORIES];

  return (
    <section aria-labelledby="mock-hub-heading" className="max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 id="mock-hub-heading" className="text-3xl font-bold text-slate-900 mb-1 text-balance">
            {userRole === 'teacher'
              ? 'Published Student Mock Tests'
              : 'Competitive Exam Mock Tests'}
          </h1>
          <p className="text-base text-slate-600 max-w-2xl">
            {userRole === 'teacher'
              ? 'Mock tests published for competition preparation students. Create custom questions without an API key or test any live paper.'
              : 'Timed mock tests authored by teachers for competition preparation. Your right answers and explanations appear right after you submit.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLoadSampleMocks}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Database className="w-4 h-4" aria-hidden="true" />
            {seeding ? 'Loading mocks...' : 'Load sample mocks'}
          </button>

          <button
            type="button"
            onClick={onCreateMockTest}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            {userRole === 'teacher' ? 'Teacher Portal: Set a Test' : 'Make My Own Mock Test'}
          </button>
        </div>
      </div>

      {pendingSharedTestPrompt && onSignInForSharedTest && (
        <div
          role="status"
          className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-blue-950">
            You opened a shared teacher test link. Sign in with Google to load and attempt this test.
          </p>
          <button
            type="button"
            onClick={onSignInForSharedTest}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            Sign in with Google
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="mb-6 space-y-3">
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search mock tests by topic, exam, or teacher..."
            aria-label="Search mock tests"
            className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by competitive exam category"
          className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit max-w-full"
        >
          {filterOptions.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-label="Loading mock tests">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-4"
            >
              <div className="h-5 bg-slate-200 rounded w-2/3" />
              <div className="h-4 bg-slate-100 rounded w-1/2" />
              <div className="pt-4 border-t border-slate-100 flex gap-2">
                <div className="h-9 bg-slate-200 rounded w-28" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">
            {quizzes.length === 0
              ? 'No published mock tests available yet'
              : 'No mock tests match your filter'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {quizzes.length === 0
              ? userRole === 'teacher'
                ? 'Create and publish custom timed mock tests in Teacher Portal, or load sample competitive mock tests right away.'
                : 'No teacher mock tests have been published yet. Load sample competitive mock tests or make your own personal mock test.'
              : 'Try clearing the search query or switching to "All" exam categories.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {quizzes.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={onLoadSampleMocks}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
                >
                  <Database className="w-4 h-4" aria-hidden="true" />
                  {seeding ? 'Loading...' : 'Load sample mocks'}
                </button>
                <button
                  type="button"
                  onClick={onCreateMockTest}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  {userRole === 'teacher' ? 'Create Mock Test' : 'Make My Own Mock Test'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredQuizzes.map((quiz) => {
            const bestPct =
              quiz.best_score !== null && quiz.best_total
                ? Math.round((quiz.best_score / quiz.best_total) * 100)
                : null;
            const isOwner = quiz.owner_id === currentUserId;
            const category = quiz.exam_category || 'General';
            const timerLabel =
              quiz.time_limit_minutes && quiz.time_limit_minutes > 0
                ? `${quiz.time_limit_minutes} min timed`
                : 'Untimed';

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
                    <span className="font-semibold text-blue-700">{category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {quiz.question_count} {quiz.question_count === 1 ? 'question' : 'questions'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{timerLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatMarkingSchemeLabel(quiz)}
                    </span>
                    {quiz.author_name && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          By {quiz.author_name}
                          {isOwner ? ' (You)' : ''}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-sm text-slate-600">
                    Your best score:{' '}
                    {quiz.best_score !== null && quiz.best_total ? (
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {quiz.best_score}/{quiz.best_total} ({bestPct}%)
                      </span>
                    ) : (
                      <span className="text-slate-500">Not attempted yet</span>
                    )}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartMockTest(quiz.id)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      {quiz.attempt_count > 0 ? 'Retake Mock Test' : 'Start Mock Test'}
                    </button>

                    {userRole === 'teacher' && onCopyStudentLink && (
                      <button
                        type="button"
                        onClick={() => {
                          onCopyStudentLink(quiz.id, quiz.topic);
                          setCopiedId(quiz.id);
                          window.setTimeout(() => {
                            setCopiedId((curr) => (curr === quiz.id ? null : curr));
                          }, 2000);
                        }}
                        title="Copy direct student test link"
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                      >
                        {copiedId === quiz.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {copiedId === quiz.id ? 'Copied' : 'Copy Link'}
                      </button>
                    )}
                  </div>

                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {quiz.attempt_count} {quiz.attempt_count === 1 ? 'attempt' : 'attempts'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
