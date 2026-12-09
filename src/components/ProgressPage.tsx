import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Eye,
  Play,
  PlusCircle,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { summarizeStudentProgress } from '../services/quizService.ts';
import {
  formatMarksValue,
  type StudentAttemptEntry,
  type StudentProgressSummary,
} from '../shared/types.ts';

type ProgressSourceFilter = 'all' | 'teacher' | 'personal';

interface ProgressPageProps {
  progress: StudentProgressSummary | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onReviewAttempt: (attemptId: string, quizId: string) => void;
  onRetakeQuiz: (quizId: string) => void;
  onBrowseMocks: () => void;
  onCreateQuiz: () => void;
}

function getBandStatus(pct: number): { label: string; colorClass: string; barClass: string } {
  if (pct >= 80) {
    return {
      label: 'Strong',
      colorClass: 'text-emerald-700',
      barClass: 'bg-emerald-600',
    };
  }
  if (pct >= 60) {
    return {
      label: 'On track',
      colorClass: 'text-blue-700',
      barClass: 'bg-blue-600',
    };
  }
  return {
    label: 'Needs review',
    colorClass: 'text-amber-700',
    barClass: 'bg-amber-500',
  };
}

export function ProgressPage({
  progress,
  loading,
  error,
  onRetry,
  onReviewAttempt,
  onRetakeQuiz,
  onBrowseMocks,
  onCreateQuiz,
}: ProgressPageProps) {
  const [sourceFilter, setSourceFilter] = useState<ProgressSourceFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const allEntries = progress?.entries ?? [];

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const entry of allEntries) {
      set.add(entry.examCategory || 'General');
    }
    return Array.from(set).sort();
  }, [allEntries]);

  const filteredEntries = useMemo<StudentAttemptEntry[]>(() => {
    return allEntries.filter((entry) => {
      if (sourceFilter === 'teacher' && !entry.isTeacherMock) return false;
      if (sourceFilter === 'personal' && entry.isTeacherMock) return false;
      if (categoryFilter !== 'ALL' && entry.examCategory !== categoryFilter) return false;
      return true;
    });
  }, [allEntries, sourceFilter, categoryFilter]);

  const viewSummary = useMemo(
    () => summarizeStudentProgress(filteredEntries),
    [filteredEntries]
  );

  const recentTrajectory = useMemo(() => {
    return [...filteredEntries].slice(0, 10).reverse();
  }, [filteredEntries]);

  const trendLabel =
    viewSummary.recentTrendDeltaPct === null
      ? 'Need 2+ attempts'
      : viewSummary.recentTrendDeltaPct > 0
      ? `+${viewSummary.recentTrendDeltaPct}% vs earlier`
      : viewSummary.recentTrendDeltaPct < 0
      ? `${viewSummary.recentTrendDeltaPct}% vs earlier`
      : 'Steady pace';

  return (
    <section aria-labelledby="progress-heading" className="max-w-6xl mx-auto space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            id="progress-heading"
            className="text-3xl font-bold tracking-tight text-slate-900 mb-1.5 text-balance"
          >
            Student Progress &amp; Analytics
          </h1>
          <p className="text-base text-slate-600 max-w-2xl">
            Review your completed mock tests, accuracy across exam subjects, score trajectory, and
            full answer breakdowns.
          </p>
        </div>

        {allEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="tablist"
              aria-label="Filter tests by source"
              className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'All Tests' },
                  { id: 'teacher', label: 'Teacher Mocks' },
                  { id: 'personal', label: 'Personal' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={sourceFilter === tab.id}
                  onClick={() => setSourceFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    sourceFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {availableCategories.length > 1 && (
              <label className="sr-only" htmlFor="progress-category-filter">
                Filter by exam subject
              </label>
            )}
            {availableCategories.length > 1 && (
              <select
                id="progress-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <option value="ALL">All Subjects</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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

      {/* Loading Skeleton */}
      {loading && !progress ? (
        <div className="space-y-6" aria-label="Loading progress">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse space-y-3"
              >
                <div className="h-3 bg-slate-200 rounded w-1/2" />
                <div className="h-7 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
              </div>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse h-56" />
        </div>
      ) : allEntries.length === 0 ? (
        /* Empty State */
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <BarChart3 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">
            No completed tests recorded yet
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Complete a teacher mock test or a personal practice quiz to start tracking your score
            trend, subject accuracy, and attempt history.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBrowseMocks}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Browse Mock Tests
            </button>
            <button
              type="button"
              onClick={onCreateQuiz}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              Create Practice Quiz
            </button>
          </div>
        </div>
      ) : filteredEntries.length === 0 ? (
        /* Filtered Empty State */
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            No matching attempts for this filter
          </p>
          <p className="text-sm text-slate-600">
            Try switching back to All Tests or All Subjects to view your full history.
          </p>
          <button
            type="button"
            onClick={() => {
              setSourceFilter('all');
              setCategoryFilter('ALL');
            }}
            className="px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <>
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Tests Completed</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                {viewSummary.totalAttempts}
              </p>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                {viewSummary.uniqueTestsCount}{' '}
                {viewSummary.uniqueTestsCount === 1 ? 'unique paper' : 'unique papers'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Average Score</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                {viewSummary.averageScorePct}%
              </p>
              <p
                className={`text-xs font-medium inline-flex items-center gap-1 ${
                  viewSummary.recentTrendDeltaPct !== null && viewSummary.recentTrendDeltaPct > 0
                    ? 'text-emerald-700'
                    : viewSummary.recentTrendDeltaPct !== null && viewSummary.recentTrendDeltaPct < 0
                    ? 'text-amber-700'
                    : 'text-slate-600'
                }`}
              >
                {viewSummary.recentTrendDeltaPct !== null &&
                  viewSummary.recentTrendDeltaPct > 0 && (
                    <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                {viewSummary.recentTrendDeltaPct !== null &&
                  viewSummary.recentTrendDeltaPct < 0 && (
                    <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                <span className="font-mono tabular-nums">{trendLabel}</span>
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Question Accuracy</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                {viewSummary.overallAccuracyPct}%
              </p>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                {viewSummary.totalCorrectAnswers}/{viewSummary.totalQuestionsAnswered} right answers
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Personal Best</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                {viewSummary.bestScorePct}%
              </p>
              <p
                className={`text-xs font-semibold ${
                  getBandStatus(viewSummary.bestScorePct).colorClass
                }`}
              >
                {getBandStatus(viewSummary.bestScorePct).label} performance
              </p>
            </div>
          </div>

          {/* Charts & Subject Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Score Trend Chart */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Recent Score Trajectory</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chronological scores across your latest {recentTrajectory.length}{' '}
                    {recentTrajectory.length === 1 ? 'attempt' : 'attempts'} (oldest to newest)
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">0% – 100%</span>
              </div>

              <div className="relative h-48 pt-6 pb-2 border-b border-slate-200 flex items-end gap-2 sm:gap-3">
                {/* 80% & 50% Reference Lines */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-[80%] border-t border-dashed border-slate-200"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-[50%] border-t border-dashed border-slate-200"
                />

                {recentTrajectory.map((entry, idx) => {
                  const barHeightPct = Math.max(6, entry.scorePct);
                  const band = getBandStatus(entry.scorePct);
                  return (
                    <div
                      key={entry.attempt.id}
                      className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1.5 group"
                    >
                      <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-700">
                        {entry.scorePct}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onReviewAttempt(entry.attempt.id, entry.quizId)}
                        title={`${entry.quizTopic}: ${entry.scorePct}% (${formatMarksValue(
                          entry.marksScored
                        )}/${formatMarksValue(entry.maxMarks)} marks)`}
                        style={{ height: `${barHeightPct}%` }}
                        className={`w-full max-w-[44px] rounded-t-md transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${band.barClass}`}
                      />
                      <span className="text-[11px] font-mono tabular-nums text-slate-500">
                        #{idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>Click any bar to inspect full question-by-question review.</span>
                <span className="font-mono tabular-nums">
                  {recentTrajectory[recentTrajectory.length - 1]?.quizTopic} (Latest)
                </span>
              </div>
            </div>

            {/* Subject / Exam Category Breakdown */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Accuracy by Subject</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Average net percentage grouped by exam or subject tag
                </p>
              </div>

              <div className="space-y-4">
                {viewSummary.categoryStats.map((cat) => {
                  const band = getBandStatus(cat.avgScorePct);
                  const accuracy =
                    cat.totalQuestions > 0
                      ? Math.round((cat.totalCorrect / cat.totalQuestions) * 100)
                      : 0;
                  return (
                    <div key={cat.category} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">{cat.category}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {cat.attemptsCount} {cat.attemptsCount === 1 ? 'test' : 'tests'} · Avg{' '}
                          <strong className="text-slate-900">{cat.avgScorePct}%</strong> · Acc{' '}
                          {accuracy}%
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${band.barClass}`}
                          style={{ width: `${Math.max(4, cat.avgScorePct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Attempt History Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Attempt History</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Showing {filteredEntries.length}{' '}
                {filteredEntries.length === 1 ? 'attempt' : 'attempts'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">Test &amp; Category</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Marks</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Accuracy</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredEntries.map((entry) => {
                    const band = getBandStatus(entry.scorePct);
                    const dateText = new Date(
                      entry.attempt.submitted_at ?? entry.attempt.created_at
                    ).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });

                    return (
                      <tr key={entry.attempt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-6 min-w-[220px]">
                          <div className="font-semibold text-slate-900">{entry.quizTopic}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            <span>{entry.examCategory}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{entry.isTeacherMock ? 'Teacher Mock' : 'Personal Practice'}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{dateText}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          <span className="font-semibold">
                            {formatMarksValue(entry.marksScored)}/{formatMarksValue(entry.maxMarks)}
                          </span>
                          <span className="text-xs text-slate-500 ml-1.5">
                            ({entry.scorePct}%)
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {entry.attempt.score}/{entry.attempt.total} ({entry.accuracyPct}%)
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`text-xs font-semibold ${band.colorClass}`}>
                            {band.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            {entry.quizAvailable ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onReviewAttempt(entry.attempt.id, entry.quizId)
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  Review
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRetakeQuiz(entry.quizId)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                                >
                                  <Play className="w-3 h-3" aria-hidden="true" />
                                  Retake
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400">Test removed</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
