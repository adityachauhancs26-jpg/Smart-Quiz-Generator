import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Eraser,
  Eye,
  Loader2,
  Send,
  XCircle,
} from 'lucide-react';
import {
  formatMarkingSchemeLabel,
  formatMarksValue,
  getCorrectIndices,
  getQuizMarking,
  isSelectionCorrect,
  type Question,
  type Quiz,
} from '../shared/types.ts';
import { ConfirmModal } from './ConfirmModal.tsx';

interface TakeQuizPageProps {
  quiz: Quiz;
  questions: Question[];
  isSubmitting: boolean;
  onSubmit: (
    answersByQuestionId: Record<string, number[]>,
    meta?: { timedOut?: boolean; allowPartial?: boolean; elapsedSeconds?: number }
  ) => Promise<void>;
  onCancelToReview: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function TakeQuizPage({
  quiz,
  questions,
  isSubmitting,
  onSubmit,
  onCancelToReview,
}: TakeQuizPageProps) {
  const totalDurationSeconds =
    typeof quiz.time_limit_minutes === 'number' && quiz.time_limit_minutes > 0
      ? Math.round(quiz.time_limit_minutes * 60)
      : 0;
  const isTimed = totalDurationSeconds > 0;
  const { marksPerQuestion, negativeMarks } = getQuizMarking(quiz);
  const canSubmitPartial = isTimed || negativeMarks > 0;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [instantFeedback, setInstantFeedback] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(totalDurationSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [confirmEarlyOpen, setConfirmEarlyOpen] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;
  const autoSubmittedRef = useRef(false);
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;

  useEffect(() => {
    setCurrentIndex(0);
    setAnswers({});
    setFlaggedIds({});
    setRevealedIds({});
    setSecondsLeft(totalDurationSeconds);
    setElapsedSeconds(0);
    setConfirmEarlyOpen(false);
    autoSubmittedRef.current = false;
  }, [quiz.id, totalDurationSeconds]);

  useEffect(() => {
    if (isSubmitting || autoSubmittedRef.current) return;

    const timerId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (isTimed) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(timerId);
            if (!autoSubmittedRef.current) {
              autoSubmittedRef.current = true;
              setConfirmEarlyOpen(false);
              void onSubmitRef.current(answersRef.current, {
                timedOut: true,
                allowPartial: true,
                elapsedSeconds: totalDurationSeconds,
              });
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isTimed, isSubmitting, totalDurationSeconds, quiz.id]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const flaggedCount = questions.filter((q) => Boolean(flaggedIds[q.id])).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;
  const progressPercent =
    questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;

  if (!currentQuestion) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-slate-700 mb-4">This quiz does not contain any questions.</p>
        <button
          type="button"
          onClick={onCancelToReview}
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
        >
          Back to Review
        </button>
      </div>
    );
  }

  const correctIndices = getCorrectIndices(currentQuestion);
  const isMulti = correctIndices.length > 1;
  const selectedList = answers[currentQuestion.id] ?? [];
  const hasAnsweredCurrent = selectedList.length > 0;
  const isCurrentFlagged = Boolean(flaggedIds[currentQuestion.id]);
  const showImmediateReveal = instantFeedback && Boolean(revealedIds[currentQuestion.id]);
  const isCurrentCorrect =
    showImmediateReveal && isSelectionCorrect(correctIndices, selectedList);

  const handleToggleOption = (optionIndex: number) => {
    if (isSubmitting || showImmediateReveal) return;

    if (isMulti) {
      setAnswers((prev) => {
        const existing = prev[currentQuestion.id] ?? [];
        const next = existing.includes(optionIndex)
          ? existing.filter((i) => i !== optionIndex)
          : [...existing, optionIndex].sort((a, b) => a - b);
        return {
          ...prev,
          [currentQuestion.id]: next,
        };
      });
      return;
    }

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: [optionIndex],
    }));
    if (instantFeedback) {
      setRevealedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
    }
  };

  const handleClearCurrent = () => {
    if (isSubmitting || showImmediateReveal || !hasAnsweredCurrent) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.id];
      return next;
    });
  };

  const handleToggleFlag = () => {
    if (isSubmitting) return;
    setFlaggedIds((prev) => ({
      ...prev,
      [currentQuestion.id]: !prev[currentQuestion.id],
    }));
  };

  const handleCheckMultiAnswer = () => {
    if (!hasAnsweredCurrent || isSubmitting) return;
    setRevealedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleSubmitClick = () => {
    if (isSubmitting) return;
    if (!allAnswered) {
      if (canSubmitPartial) {
        setConfirmEarlyOpen(true);
      }
      return;
    }
    void onSubmit(answers, {
      timedOut: false,
      allowPartial: false,
      elapsedSeconds: elapsedRef.current,
    });
  };

  const handleConfirmEarlySubmit = async () => {
    setConfirmEarlyOpen(false);
    await onSubmit(answers, {
      timedOut: false,
      allowPartial: true,
      elapsedSeconds: elapsedRef.current,
    });
  };

  const isCriticalTime = isTimed && secondsLeft <= 15;
  const isWarningTime = isTimed && secondsLeft > 15 && secondsLeft <= 60;

  return (
    <section aria-labelledby="take-quiz-heading" className="max-w-3xl mx-auto">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            {quiz.exam_category && (
              <>
                <span className="font-semibold text-blue-700">{quiz.exam_category}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>
              {quiz.source_mode === 'mock'
                ? 'Mock Paper (No AI required)'
                : 'Generated by Gemini'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-medium text-slate-700">
              {formatMarkingSchemeLabel(quiz)}
            </span>
            {quiz.author_name && (
              <>
                <span aria-hidden="true">·</span>
                <span>By {quiz.author_name}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isTimed ? (
              <div
                role="timer"
                aria-live={isWarningTime || isCriticalTime ? 'polite' : 'off'}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums ${
                  isCriticalTime
                    ? 'bg-red-50 border-red-300 text-red-800'
                    : isWarningTime
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                {isCriticalTime || isWarningTime ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isCriticalTime
                    ? `Auto-submit · ${formatClock(secondsLeft)}`
                    : isWarningTime
                    ? `Under 1m · ${formatClock(secondsLeft)}`
                    : `Time left · ${formatClock(secondsLeft)}`}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-mono tabular-nums text-slate-600">
                <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>Elapsed · {formatClock(elapsedSeconds)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setInstantFeedback((prev) => !prev)}
              disabled={answeredCount > 0 || isSubmitting}
              title={
                answeredCount > 0
                  ? 'Mode cannot be changed after answering a question'
                  : 'Reveal the right answer immediately when you check or select an option'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap ${
                instantFeedback
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Instant check: {instantFeedback ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h1 id="take-quiz-heading" className="text-2xl font-bold text-slate-900 text-balance">
            {quiz.topic}
          </h1>
          <span className="text-sm font-mono tabular-nums font-medium text-slate-700 shrink-0">
            Question {currentIndex + 1} of {questions.length}
          </span>
        </div>

        {quiz.source_mode === 'mock' && quiz.source_text && (
          <p className="text-xs text-slate-600 mb-3 leading-relaxed">
            {quiz.source_text}
          </p>
        )}

        <div
          className="w-full h-2 bg-slate-200 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={currentIndex + 1}
          aria-valuemin={1}
          aria-valuemax={questions.length}
          aria-label={`Question ${currentIndex + 1} of ${questions.length}`}
        >
          <div
            className="h-full bg-blue-600 transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Question-number navigator */}
      <nav aria-label="Question navigator" className="mb-6 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="text-xs font-semibold text-slate-700">
            Question palette
          </span>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-500">
            <span>{answeredCount}/{questions.length} answered</span>
            {flaggedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">{flaggedCount} marked</span>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {questions.map((q, idx) => {
            const ans = answers[q.id] ?? [];
            const isAnswered = ans.length > 0;
            const isFlagged = Boolean(flaggedIds[q.id]);
            const isCurrent = idx === currentIndex;
            const isRevealed = instantFeedback && Boolean(revealedIds[q.id]);
            const isWrong =
              isRevealed && !isSelectionCorrect(getCorrectIndices(q), ans);

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Question ${idx + 1} (${
                  isFlagged
                    ? 'marked for review'
                    : !isAnswered
                    ? 'unanswered'
                    : isRevealed
                    ? isWrong
                      ? 'incorrect'
                      : 'correct'
                    : 'answered'
                })`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`min-w-[40px] h-10 px-2.5 rounded-lg text-sm font-mono tabular-nums font-semibold inline-flex items-center justify-center gap-1 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                  isCurrent
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isWrong
                    ? 'bg-red-50 text-red-800 border-red-300 hover:bg-red-100'
                    : isFlagged
                    ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                    : isAnswered
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {idx + 1}
                {!isCurrent && isFlagged && (
                  <Bookmark className="w-3 h-3 text-amber-700" aria-hidden="true" />
                )}
                {!isCurrent && !isFlagged && isAnswered && (
                  isWrong ? (
                    <XCircle className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                  ) : (
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  )
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active question card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p className="text-xs font-semibold text-blue-700">
            {isMulti
              ? 'Multiple correct answers — check all options that apply'
              : 'Single choice — select one option'}
          </p>

          <div className="flex items-center gap-2">
            {hasAnsweredCurrent && !showImmediateReveal && (
              <button
                type="button"
                onClick={handleClearCurrent}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
              >
                <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleFlag}
              disabled={isSubmitting}
              aria-pressed={isCurrentFlagged}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${
                isCurrentFlagged
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              {isCurrentFlagged ? 'Marked' : 'Mark for review'}
            </button>
          </div>
        </div>

        <fieldset>
          <legend className="text-xl font-semibold text-slate-900 leading-snug mb-5">
            <span className="font-mono text-slate-400 mr-2 tabular-nums">
              {currentIndex + 1}.
            </span>
            {currentQuestion.stem}
          </legend>

          <div className="space-y-3">
            {currentQuestion.options.map((opt, optIdx) => {
              const isSelected = selectedList.includes(optIdx);
              const isRightOption = correctIndices.includes(optIdx);
              const inputId = `q-${currentQuestion.id}-opt-${optIdx}`;

              let cardClasses =
                'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300 cursor-pointer';
              if (showImmediateReveal) {
                if (isRightOption) {
                  cardClasses = 'bg-emerald-50 border-emerald-500 text-emerald-950 cursor-default';
                } else if (isSelected) {
                  cardClasses = 'bg-red-50 border-red-400 text-red-950 cursor-default';
                } else {
                  cardClasses = 'bg-slate-50/60 border-slate-200 text-slate-500 cursor-default';
                }
              } else if (isSelected) {
                cardClasses = 'bg-blue-50 border-blue-600 text-slate-950 cursor-pointer';
              }

              return (
                <label
                  key={inputId}
                  htmlFor={inputId}
                  className={`flex items-start justify-between gap-3.5 p-4 rounded-xl border transition-colors min-h-[52px] focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-1 ${cardClasses}`}
                >
                  <div className="flex items-start gap-3.5">
                    <input
                      id={inputId}
                      type={isMulti ? 'checkbox' : 'radio'}
                      name={`question-${currentQuestion.id}`}
                      value={optIdx}
                      checked={isSelected}
                      disabled={showImmediateReveal || isSubmitting}
                      onChange={() => handleToggleOption(optIdx)}
                      className={`mt-1 w-4 h-4 text-blue-600 focus:ring-blue-600 shrink-0 ${
                        isMulti ? 'rounded' : ''
                      }`}
                    />
                    <span className="font-mono text-sm font-semibold text-slate-500 mt-0.5 shrink-0">
                      {OPTION_LETTERS[optIdx]}.
                    </span>
                    <span className="text-base leading-relaxed">{opt}</span>
                  </div>

                  {showImmediateReveal && isRightOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded shrink-0 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {isSelected ? 'Right answer' : 'Missed right answer'}
                    </span>
                  )}

                  {showImmediateReveal && isSelected && !isRightOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-800 bg-red-100 px-2 py-0.5 rounded shrink-0 mt-0.5">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      Your choice
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        {instantFeedback && isMulti && !showImmediateReveal && (
          <div className="mt-4">
            <button
              type="button"
              onClick={handleCheckMultiAnswer}
              disabled={!hasAnsweredCurrent || isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Check selected answers
            </button>
          </div>
        )}

        {showImmediateReveal && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-5 p-4 rounded-xl border ${
              isCurrentCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold mb-1">
              {isCurrentCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Correct!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span>
                    Incorrect — Right answer{correctIndices.length > 1 ? 's' : ''}:{' '}
                    {correctIndices
                      .map((i) => `${OPTION_LETTERS[i]}. ${currentQuestion.options[i]}`)
                      .join('; ')}
                  </span>
                </>
              )}
            </div>
            <p className="text-sm leading-relaxed opacity-90">{currentQuestion.explanation}</p>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0 || isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))
              }
              disabled={currentIndex === questions.length - 1 || isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              Next
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5">
            <button
              type="button"
              onClick={handleSubmitClick}
              disabled={(!allAnswered && !canSubmitPartial) || isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              {isSubmitting
                ? 'Submitting...'
                : !allAnswered && canSubmitPartial
                ? 'Finish & Submit Test'
                : 'Submit Quiz'}
            </button>
            {!allAnswered && (
              <span className="text-xs text-slate-500">
                {negativeMarks > 0
                  ? `${unansweredCount} skipped (0 marks, no -${formatMarksValue(negativeMarks)} deduction)`
                  : isTimed
                  ? `${unansweredCount} unanswered (will count as 0 if submitted early)`
                  : 'Answer all questions to submit'}
              </span>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmEarlyOpen}
        title="Submit test with unanswered questions?"
        description={
          negativeMarks > 0
            ? `You have ${unansweredCount} skipped ${
                unansweredCount === 1 ? 'question' : 'questions'
              }. Skipped questions earn 0 marks with no negative deduction (wrong answers deduct -${formatMarksValue(
                negativeMarks
              )} and right answers earn +${formatMarksValue(
                marksPerQuestion
              )}). Submit now?`
            : `You still have ${unansweredCount} unanswered ${
                unansweredCount === 1 ? 'question' : 'questions'
              }. Unanswered questions will count as 0. Are you sure you want to submit now?`
        }
        confirmLabel="Submit Test"
        busy={isSubmitting}
        onConfirm={() => void handleConfirmEarlySubmit()}
        onCancel={() => setConfirmEarlyOpen(false)}
      />
    </section>
  );
}
