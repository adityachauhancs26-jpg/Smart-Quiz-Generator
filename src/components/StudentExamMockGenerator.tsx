import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckSquare,
  Clock,
  Eye,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DIFFICULTY_LEVELS,
  EXAM_CATEGORIES,
  EXAM_DEFAULT_MARKING,
  EXAM_SUBJECTS_MAP,
  formatMarksValue,
  roundMarks,
  type DifficultyLevel,
  type QuestionStyle,
} from '../shared/types.ts';
import {
  MAX_EXAM_MOCK_QUESTIONS,
  MAX_TOPIC_FOCUS_LENGTH,
  MIN_EXAM_MOCK_QUESTIONS,
} from '../shared/validation.ts';

export interface StudentExamMockConfig {
  exam: string;
  subject: string;
  topicFocus: string;
  count: number;
  difficulty: DifficultyLevel;
  questionStyle: QuestionStyle;
  timeLimitMinutes: number;
  marksPerQuestion: number;
  negativeMarks: number;
}

interface StudentExamMockGeneratorProps {
  mockMode: boolean;
  geminiAvailable: boolean;
  isGenerating: boolean;
  serverError: string | null;
  onDismissServerError: () => void;
  onEnableMockMode: () => void;
  onGenerateExamMock: (
    config: StudentExamMockConfig,
    action: 'start' | 'preview'
  ) => Promise<void>;
}

const QUESTION_COUNT_OPTIONS = [3, 5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200] as const;

const TIMER_OPTIONS = [
  { value: 0, label: 'Untimed practice' },
  { value: 5, label: '5 minutes' },
  { value: 10, label: '10 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 20, label: '20 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 45, label: '45 minutes' },
  { value: 60, label: '60 minutes' },
  { value: 90, label: '90 minutes' },
  { value: 120, label: '120 minutes' },
  { value: 180, label: '180 minutes' },
] as const;

const POSITIVE_MARK_OPTIONS = [1, 2, 4] as const;
const NEGATIVE_MARK_OPTIONS = [
  { value: 0, label: 'No negative (0)' },
  { value: 0.25, label: '-0.25' },
  { value: 0.33, label: '-0.33' },
  { value: 0.5, label: '-0.5' },
  { value: 0.66, label: '-0.66' },
  { value: 0.67, label: '-0.67' },
  { value: 1, label: '-1' },
] as const;

export function StudentExamMockGenerator({
  mockMode,
  geminiAvailable,
  isGenerating,
  serverError,
  onDismissServerError,
  onEnableMockMode,
  onGenerateExamMock,
}: StudentExamMockGeneratorProps) {
  const [exam, setExam] = useState<string>('JEE');
  const [subject, setSubject] = useState<string>(EXAM_SUBJECTS_MAP.JEE[0]);
  const [topicFocus, setTopicFocus] = useState<string>('');
  const [count, setCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Mixed');
  const [questionStyle, setQuestionStyle] = useState<QuestionStyle>('mixed');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(15);
  const [marksPerQuestion, setMarksPerQuestion] = useState<number>(
    EXAM_DEFAULT_MARKING.JEE.marksPerQuestion
  );
  const [negativeMarks, setNegativeMarks] = useState<number>(
    EXAM_DEFAULT_MARKING.JEE.negativeMarks
  );
  const [pendingAction, setPendingAction] = useState<'start' | 'preview' | null>(null);

  const availableSubjects = EXAM_SUBJECTS_MAP[exam] ?? EXAM_SUBJECTS_MAP.General;

  const handleExamChange = (nextExam: string) => {
    onDismissServerError();
    setExam(nextExam);
    const nextSubjects = EXAM_SUBJECTS_MAP[nextExam] ?? EXAM_SUBJECTS_MAP.General;
    setSubject(nextSubjects[0]);
    const presetMarking = EXAM_DEFAULT_MARKING[nextExam] ?? EXAM_DEFAULT_MARKING.General;
    setMarksPerQuestion(presetMarking.marksPerQuestion);
    setNegativeMarks(presetMarking.negativeMarks);
  };

  const triggerGenerate = async (action: 'start' | 'preview') => {
    onDismissServerError();
    setPendingAction(action);
    try {
      await onGenerateExamMock(
        {
          exam,
          subject,
          topicFocus: topicFocus.trim(),
          count,
          difficulty,
          questionStyle,
          timeLimitMinutes,
          marksPerQuestion,
          negativeMarks,
        },
        action
      );
    } finally {
      setPendingAction(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void triggerGenerate('start');
  };

  const maxMarks = roundMarks(count * marksPerQuestion);

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Configure Your Mock Test Paper
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            No manual question writing needed—just pick your exam, subject, question count,
            difficulty, and time limit. Questions are pulled from previous-year papers and generated
            to match the exam pattern.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 whitespace-nowrap shrink-0 self-start">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
          {mockMode ? 'Previous Year Bank' : 'Previous Year + AI'}
        </div>
      </div>

      {!mockMode && !geminiAvailable && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-sm text-amber-900">
            <span className="font-semibold">Gemini API key not configured.</span>{' '}
            Switch to Mock mode to generate immediately from the built-in Previous Year Question
            bank without an API key.
          </div>
          <button
            type="button"
            onClick={onEnableMockMode}
            className="px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0"
          >
            Use Previous Year Bank
          </button>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-red-800">{serverError}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!mockMode && /mock mode|quota|api key/i.test(serverError) && (
              <button
                type="button"
                onClick={onEnableMockMode}
                className="px-3 py-1.5 text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap"
              >
                Use Previous Year Bank
              </button>
            )}
            <button
              type="button"
              onClick={() => void triggerGenerate('start')}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-100 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Row 1: Exam, Subject, Optional Topic Focus */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <label
            htmlFor="student-mock-exam"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-1.5"
          >
            <GraduationCap className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Target Exam
          </label>
          <select
            id="student-mock-exam"
            value={exam}
            onChange={(e) => handleExamChange(e.target.value)}
            disabled={isGenerating}
            className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {EXAM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="student-mock-subject"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-1.5"
          >
            <BookMarked className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Subject
          </label>
          <select
            id="student-mock-subject"
            value={subject}
            onChange={(e) => {
              onDismissServerError();
              setSubject(e.target.value);
            }}
            disabled={isGenerating}
            className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {availableSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="student-mock-focus"
            className="block text-sm font-semibold text-slate-900 mb-1.5"
          >
            Chapter / Topic Focus <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="student-mock-focus"
            type="text"
            value={topicFocus}
            maxLength={MAX_TOPIC_FOCUS_LENGTH}
            onChange={(e) => setTopicFocus(e.target.value)}
            placeholder="e.g., Electrostatics, DBMS, Optics..."
            disabled={isGenerating}
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
      </div>

      {/* Row 2: Difficulty Level, Number of Questions, Timer */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <span
            id="student-mock-difficulty-label"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-1.5"
          >
            <Layers className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Difficulty Level
          </span>
          <div
            role="radiogroup"
            aria-labelledby="student-mock-difficulty-label"
            className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-lg"
          >
            {DIFFICULTY_LEVELS.map((level) => {
              const selected = difficulty === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isGenerating}
                  onClick={() => setDifficulty(level)}
                  className={`py-2 px-1.5 text-xs font-semibold rounded-md transition-colors ${
                    selected
                      ? 'bg-white text-blue-700 shadow-sm border border-blue-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="student-mock-count"
            className="block text-sm font-semibold text-slate-900 mb-1.5"
          >
            No. of Questions ({MIN_EXAM_MOCK_QUESTIONS}–{MAX_EXAM_MOCK_QUESTIONS})
          </label>
          <div className="flex items-center gap-2">
            <input
              id="student-mock-count"
              type="number"
              min={MIN_EXAM_MOCK_QUESTIONS}
              max={MAX_EXAM_MOCK_QUESTIONS}
              value={count}
              onChange={(e) => {
                const raw = Math.round(Number(e.target.value));
                if (Number.isFinite(raw)) {
                  setCount(
                    Math.max(MIN_EXAM_MOCK_QUESTIONS, Math.min(MAX_EXAM_MOCK_QUESTIONS, raw))
                  );
                }
              }}
              disabled={isGenerating}
              className="w-24 px-3 py-2.5 text-sm font-mono tabular-nums font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            <select
              aria-label="Quick select number of questions"
              value={
                QUESTION_COUNT_OPTIONS.includes(count as (typeof QUESTION_COUNT_OPTIONS)[number])
                  ? String(count)
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) {
                  setCount(Number(e.target.value));
                }
              }}
              disabled={isGenerating}
              className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono tabular-nums font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="" disabled>
                Presets...
              </option>
              {QUESTION_COUNT_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'question' : 'questions'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="student-mock-timer"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-1.5"
          >
            <Clock className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Time Limit
          </label>
          <select
            id="student-mock-timer"
            value={timeLimitMinutes}
            onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
            disabled={isGenerating}
            className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {TIMER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 3: Answer Style, Marking Scheme & Paper Blueprint Summary */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="student-mock-style"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
            >
              <CheckSquare className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              Answer Style
            </label>
            <select
              id="student-mock-style"
              value={questionStyle}
              onChange={(e) => setQuestionStyle(e.target.value as QuestionStyle)}
              disabled={isGenerating}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="mixed">Mixed (Single & Multiple)</option>
              <option value="multiple">Multiple correct only</option>
              <option value="single">Single correct only</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="student-mock-marks-pos"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Marks per Right Answer
            </label>
            <select
              id="student-mock-marks-pos"
              value={marksPerQuestion}
              onChange={(e) => setMarksPerQuestion(Number(e.target.value))}
              disabled={isGenerating}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {POSITIVE_MARK_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  +{m} {m === 1 ? 'mark' : 'marks'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="student-mock-marks-neg"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Negative Marking (per Wrong)
            </label>
            <select
              id="student-mock-marks-neg"
              value={negativeMarks}
              onChange={(e) => setNegativeMarks(Number(e.target.value))}
              disabled={isGenerating}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {NEGATIVE_MARK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <span className="font-mono tabular-nums">
            Paper blueprint: <strong>{exam}</strong> · {subject} ·{' '}
            <strong>{count} Qs</strong> · {difficulty} ·{' '}
            {questionStyle === 'multiple'
              ? 'Multiple correct'
              : questionStyle === 'single'
              ? 'Single choice'
              : 'Single & Multiple'}{' '}
            · {timeLimitMinutes > 0 ? `${timeLimitMinutes} min` : 'Untimed'} · +
            {formatMarksValue(marksPerQuestion)} /{' '}
            {negativeMarks > 0 ? `-${formatMarksValue(negativeMarks)}` : '0'} (Max{' '}
            {formatMarksValue(maxMarks)} marks)
          </span>
          <span className="text-slate-500">
            Saves privately to My Quizzes
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs text-slate-600">
          Source:{' '}
          <span className="font-semibold text-slate-900">
            {mockMode
              ? 'Previous-Year Question Bank (offline mode, no API key)'
              : 'Previous-Year Questions + Gemini AI'}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void triggerGenerate('preview')}
            disabled={isGenerating}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isGenerating && pendingAction === 'preview' ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
            {isGenerating && pendingAction === 'preview'
              ? 'Generating...'
              : 'Generate & Preview'}
          </button>

          <button
            type="submit"
            disabled={isGenerating}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isGenerating && pendingAction !== 'preview' ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4" aria-hidden="true" />
            )}
            {isGenerating && pendingAction !== 'preview'
              ? 'Generating Mock Test...'
              : 'Generate & Start Mock Test'}
          </button>
        </div>
      </div>
    </form>
  );
}
