import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FolderOpen,
  HelpCircle,
  Loader2,
  PlusCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { exportQuizResultsToPdf } from '../services/pdfExport.ts';
import { explainMistakes } from '../services/quizService.ts';
import {
  calculateMarksSummary,
  formatMarkingSchemeLabel,
  formatMarksValue,
  getCorrectIndices,
  getSelectedIndices,
  type Attempt,
  type AttemptResults,
  type SourceMode,
} from '../shared/types.ts';

interface ResultsPageProps {
  results: AttemptResults;
  pastAttempts: Attempt[];
  mockMode: boolean;
  completionSeconds?: number | null;
  timedOut?: boolean;
  onRetakeQuiz: (quizId: string) => void;
  onCreateNewQuiz: () => void;
  onGoToMyQuizzes: () => void;
  onViewAttempt: (attemptId: string) => void;
  onNotify?: (message: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function getScoreBandMessage(percent: number): { label: string; message: string; toneClass: string } {
  if (percent >= 80) {
    return {
      label: 'Strong mastery',
      message: 'Excellent work — you have a solid grasp of the key concepts in your notes.',
      toneClass: 'text-emerald-700',
    };
  }
  if (percent >= 60) {
    return {
      label: 'Solid progress',
      message: 'Good foundation. Review any missed explanations below to tighten up the details.',
      toneClass: 'text-blue-700',
    };
  }
  return {
    label: 'Keep practicing',
    message: 'Use the mistake explanations below to revisit the notes, then try another pass.',
    toneClass: 'text-amber-700',
  };
}

function formatDurationText(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}

export function ResultsPage({
  results,
  pastAttempts,
  mockMode,
  completionSeconds = null,
  timedOut = false,
  onRetakeQuiz,
  onCreateNewQuiz,
  onGoToMyQuizzes,
  onViewAttempt,
  onNotify,
}: ResultsPageProps) {
  const { attempt, quiz, items } = results;
  const marksSummary = calculateMarksSummary(quiz, items);
  const marksScored =
    typeof attempt.marks_scored === 'number' ? attempt.marks_scored : marksSummary.marksScored;
  const maxMarks =
    typeof attempt.max_marks === 'number' && attempt.max_marks > 0
      ? attempt.max_marks
      : marksSummary.maxMarks;
  const percent =
    maxMarks > 0
      ? Math.max(0, Math.round((marksScored / maxMarks) * 100))
      : attempt.total > 0
      ? Math.round((attempt.score / attempt.total) * 100)
      : 0;
  const band = getScoreBandMessage(percent);
  const hasCustomMarking =
    marksSummary.marksPerQuestion !== 1 || marksSummary.negativeMarks > 0;

  const [aiExplanations, setAiExplanations] = useState<
    Record<string, { text: string; sourceMode: SourceMode }>
  >({});
  const [loadingExplainId, setLoadingExplainId] = useState<string | null>(null);
  const [explainErrors, setExplainErrors] = useState<Record<string, string>>({});
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExportPdf = () => {
    setExportError(null);
    try {
      const filename = exportQuizResultsToPdf(results, aiExplanations);
      onNotify?.(`Exported PDF summary (${filename}).`);
    } catch (err) {
      console.error('[ResultsPage.handleExportPdf]', err);
      setExportError('Could not generate the PDF summary. Please try again.');
    }
  };

  const handleExplainMistake = async (questionId: string, selectedIndices: number[]) => {
    const item = items.find((i) => i.question.id === questionId);
    if (!item) return;

    setLoadingExplainId(questionId);
    setExplainErrors((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });

    const res = await explainMistakes(
      item.question,
      selectedIndices,
      quiz.source_text,
      mockMode
    );

    setLoadingExplainId(null);

    if (res.ok) {
      setAiExplanations((prev) => ({
        ...prev,
        [questionId]: {
          text: res.data.explanation,
          sourceMode: res.data.sourceMode,
        },
      }));
    } else {
      setExplainErrors((prev) => ({
        ...prev,
        [questionId]: res.error,
      }));
    }
  };

  return (
    <section aria-labelledby="results-heading" className="max-w-4xl mx-auto space-y-8">
      {/* Score Hero Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 mb-2">
              {quiz.exam_category && (
                <>
                  <span className="font-semibold text-blue-700">{quiz.exam_category}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span
                className={`font-semibold ${
                  quiz.source_mode === 'mock' ? 'text-amber-700' : 'text-blue-700'
                }`}
              >
                {quiz.source_mode === 'mock'
                  ? 'Mock Test (No AI required)'
                  : 'Generated by Gemini'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{quiz.topic}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatMarkingSchemeLabel(quiz)}</span>
              {typeof completionSeconds === 'number' && completionSeconds >= 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {timedOut
                      ? `Time expired (${formatDurationText(completionSeconds)})`
                      : `Completed in ${formatDurationText(completionSeconds)}`}
                  </span>
                </>
              )}
            </div>

            <h1 id="results-heading" className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
              {hasCustomMarking ? (
                <span className="font-mono tabular-nums">
                  {formatMarksValue(marksScored)}/{formatMarksValue(maxMarks)} marks
                  <span className="text-xl sm:text-2xl font-semibold text-slate-600 ml-3">
                    ({attempt.score}/{attempt.total} right)
                  </span>
                </span>
              ) : (
                <span className="font-mono tabular-nums">
                  {attempt.score}/{attempt.total}, {percent}%
                </span>
              )}
            </h1>

            <p className="text-xs font-mono tabular-nums text-slate-600 mb-2">
              Right: {marksSummary.correctCount} (+
              {formatMarksValue(marksSummary.correctCount * marksSummary.marksPerQuestion)}) · Wrong:{' '}
              {marksSummary.wrongCount} (
              {marksSummary.negativeMarks > 0 && marksSummary.wrongCount > 0
                ? `-${formatMarksValue(marksSummary.wrongCount * marksSummary.negativeMarks)}`
                : '0'}
              ) · Skipped: {marksSummary.unattemptedCount} (0)
            </p>

            <p className={`text-sm font-semibold mb-1 ${band.toneClass}`}>{band.label}</p>
            <p className="text-base text-slate-600 max-w-xl">{band.message}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Export PDF Summary
            </button>
            <button
              type="button"
              onClick={() => onRetakeQuiz(quiz.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Retake quiz
            </button>
            <button
              type="button"
              onClick={onCreateNewQuiz}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              Create new quiz
            </button>
            <button
              type="button"
              onClick={onGoToMyQuizzes}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
              My Quizzes
            </button>
          </div>
        </div>
        {exportError && (
          <p role="alert" className="mt-4 text-sm text-red-700 font-medium">
            {exportError}
          </p>
        )}
      </div>

      {/* Quick Answer Key */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-slate-900">Right Answers (Answer Key)</h2>
          <span className="text-xs text-slate-500">
            Click any question to jump to its explanation below
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((item, idx) => {
            const { question, is_correct } = item;
            const correctIndices = getCorrectIndices(question);
            const selectedIndices = getSelectedIndices(item);
            const isSkipped = selectedIndices.length === 0;
            const selectedLetters =
              selectedIndices.length > 0
                ? selectedIndices.map((i) => OPTION_LETTERS[i]).join(', ')
                : 'Skipped';
            const qMarksDelta = is_correct
              ? `+${formatMarksValue(marksSummary.marksPerQuestion)}`
              : isSkipped
              ? '0'
              : marksSummary.negativeMarks > 0
              ? `-${formatMarksValue(marksSummary.negativeMarks)}`
              : '0';

            return (
              <a
                key={`key-${question.id}`}
                href={`#result-q-${question.id}`}
                className={`flex flex-col gap-1 p-3 rounded-lg border text-sm transition-colors hover:brightness-95 ${
                  is_correct
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : isSkipped
                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                    : 'bg-red-50/70 border-red-200 text-red-950'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900">Question {idx + 1}</span>
                  <span
                    className={`text-xs font-semibold font-mono tabular-nums ${
                      is_correct
                        ? 'text-emerald-700'
                        : isSkipped
                        ? 'text-slate-600'
                        : 'text-red-700'
                    }`}
                  >
                    {is_correct
                      ? `Correct (${qMarksDelta})`
                      : isSkipped
                      ? 'Skipped (0)'
                      : `Pick: ${selectedLetters} (${qMarksDelta})`}
                  </span>
                </div>
                <div className="text-slate-800">
                  <span className="font-semibold text-emerald-800 mr-1">
                    Right answer{correctIndices.length > 1 ? 's' : ''}:
                  </span>
                  <span className="line-clamp-2">
                    {correctIndices
                      .map((i) => `${OPTION_LETTERS[i]}. ${question.options[i]}`)
                      .join('; ')}
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>

      {/* Per-Question Breakdown */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Question-by-question review</h2>

        {items.map((item, idx) => {
          const { question, is_correct } = item;
          const selectedIndices = getSelectedIndices(item);
          const isSkipped = selectedIndices.length === 0;
          const correctIndices = getCorrectIndices(question);
          const aiNote = aiExplanations[question.id];
          const explainError = explainErrors[question.id];
          const isExplaining = loadingExplainId === question.id;
          const qMarksLabel = is_correct
            ? `+${formatMarksValue(marksSummary.marksPerQuestion)}`
            : isSkipped
            ? '0'
            : marksSummary.negativeMarks > 0
            ? `-${formatMarksValue(marksSummary.negativeMarks)}`
            : '0';

          return (
            <article
              id={`result-q-${question.id}`}
              key={question.id}
              className="bg-white border border-slate-200 rounded-xl p-6 scroll-mt-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <h3 className="text-lg font-semibold text-slate-900 leading-snug max-w-2xl">
                  <span className="font-mono text-slate-400 mr-2 tabular-nums">
                    {idx + 1}.
                  </span>
                  {question.stem}
                </h3>

                {is_correct ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold font-mono tabular-nums text-emerald-700 shrink-0 whitespace-nowrap">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    Correct ({qMarksLabel})
                  </span>
                ) : isSkipped ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold font-mono tabular-nums text-slate-600 shrink-0 whitespace-nowrap">
                    Skipped (0 marks)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold font-mono tabular-nums text-red-700 shrink-0 whitespace-nowrap">
                    <XCircle className="w-4 h-4 text-red-600" aria-hidden="true" />
                    Incorrect ({qMarksLabel})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 text-sm">
                <div
                  className={`p-3.5 rounded-lg border ${
                    is_correct
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-red-50 border-red-200 text-red-950'
                  }`}
                >
                  <div className="text-xs font-semibold uppercase tracking-wide opacity-75 mb-1">
                    Your answer{selectedIndices.length > 1 ? 's' : ''}
                  </div>
                  {selectedIndices.length > 0 ? (
                    <ul className="space-y-1 font-medium">
                      {selectedIndices.map((selIdx) => (
                        <li key={selIdx}>
                          {OPTION_LETTERS[selIdx]}. {question.options[selIdx]}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="font-medium">No answer recorded</div>
                  )}
                </div>

                <div className="p-3.5 rounded-lg border bg-emerald-50 border-emerald-200 text-emerald-950">
                  <div className="text-xs font-semibold uppercase tracking-wide opacity-75 mb-1">
                    Correct answer{correctIndices.length > 1 ? 's' : ''}
                  </div>
                  <ul className="space-y-1 font-medium">
                    {correctIndices.map((corrIdx) => (
                      <li key={corrIdx}>
                        {OPTION_LETTERS[corrIdx]}. {question.options[corrIdx]}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-900">Explanation: </span>
                {question.explanation}
              </p>

              {!is_correct && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  {!aiNote && (
                    <button
                      type="button"
                      onClick={() => void handleExplainMistake(question.id, selectedIndices)}
                      disabled={isExplaining}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      {isExplaining ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <HelpCircle className="w-4 h-4" aria-hidden="true" />
                      )}
                      {isExplaining ? 'Explaining mistake...' : 'Explain my mistake'}
                    </button>
                  )}

                  {explainError && (
                    <div
                      role="alert"
                      aria-live="polite"
                      className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-center justify-between gap-3"
                    >
                      <span>{explainError}</span>
                      <button
                        type="button"
                        onClick={() => void handleExplainMistake(question.id, selectedIndices)}
                        className="text-xs font-semibold underline shrink-0"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {aiNote && (
                    <div className="mt-3 bg-blue-50/60 border border-blue-200 rounded-lg p-4">
                      <div className="text-xs font-semibold text-blue-800 mb-1">
                        {aiNote.sourceMode === 'mock'
                          ? 'Mistake breakdown (MOCK – not generated by AI)'
                          : 'Mistake breakdown (Gemini)'}
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed">{aiNote.text}</p>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Past Attempts */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Past attempts on this quiz</h2>
        {pastAttempts.length === 0 ? (
          <p className="text-sm text-slate-500">No submitted attempts recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pastAttempts.map((att) => {
              const attPercent =
                att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
              const isCurrent = att.id === attempt.id;
              const dateLabel = new Date(
                att.submitted_at ?? att.created_at
              ).toLocaleString();

              return (
                <li
                  key={att.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {typeof att.marks_scored === 'number' && typeof att.max_marks === 'number'
                        ? `${formatMarksValue(att.marks_scored)}/${formatMarksValue(
                            att.max_marks
                          )} marks (${att.score}/${att.total})`
                        : `${att.score}/${att.total} (${attPercent}%)`}
                    </span>
                    <span className="text-slate-500">{dateLabel}</span>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-blue-700">
                        Viewing now
                      </span>
                    )}
                  </div>
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => onViewAttempt(att.id)}
                      className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1"
                    >
                      View breakdown
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
