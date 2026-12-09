import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  Copy,
  FilePlus2,
  Loader2,
  Plus,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import {
  EXAM_CATEGORIES,
  formatMarksValue,
  roundMarks,
  type GeneratedQuestionDraft,
  type UserRole,
} from '../shared/types.ts';
import {
  MAX_MANUAL_MOCK_QUESTIONS,
  MAX_MARKS_VALUE,
  MAX_TOPIC_LENGTH,
  validateManualMockQuizInput,
} from '../shared/validation.ts';

interface DraftBuilderQuestion {
  stem: string;
  options: [string, string, string, string];
  correct_indices: number[];
  isMultiple: boolean;
  explanation: string;
}

interface ManualMockBuilderProps {
  userRole: UserRole | null;
  isSignedIn: boolean;
  isSaving: boolean;
  onSaveMockTest: (payload: {
    topic: string;
    exam_category: string;
    time_limit_minutes: number;
    marks_per_question: number;
    negative_marks: number;
    instructions: string;
    is_published: boolean;
    questions: GeneratedQuestionDraft[];
    startImmediately: boolean;
  }) => Promise<boolean>;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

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
];

const QUESTION_COUNT_PRESETS = [1, 3, 5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200] as const;
const POSITIVE_MARK_PRESETS = [1, 2, 4] as const;
const NEGATIVE_MARK_PRESETS = [
  { value: 0, label: 'None (0)' },
  { value: 0.25, label: '-0.25' },
  { value: 0.33, label: '-0.33' },
  { value: 0.5, label: '-0.5' },
  { value: 1, label: '-1' },
] as const;

function createEmptyQuestion(): DraftBuilderQuestion {
  return {
    stem: '',
    options: ['', '', '', ''],
    correct_indices: [0],
    isMultiple: false,
    explanation: '',
  };
}

function isQuestionDirty(q: DraftBuilderQuestion): boolean {
  return (
    q.stem.trim().length > 0 ||
    q.options.some((opt) => opt.trim().length > 0) ||
    q.explanation.trim().length > 0
  );
}

const SAMPLE_TEACHER_TEMPLATE = {
  topic: 'JEE Physics: Kinematics & Projectile Motion Test',
  examCategory: 'JEE',
  timeLimitMinutes: 15,
  marksPerQuestion: 4,
  negativeMarks: 1,
  instructions:
    'Attempt questions carefully: +4 for right answers, -1 for wrong picks, and 0 for skipped questions. Auto-submits when time ends.',
  questions: [
    {
      stem: 'A projectile is launched at 45° with speed u on level ground. At the highest point, its speed is:',
      options: ['u / √2', 'u / 2', '0', 'u'],
      correct_indices: [0],
      isMultiple: false,
      explanation: 'At maximum height, vertical velocity is zero while horizontal component u cos 45° = u / √2 remains.',
    },
    {
      stem: 'Which quantities remain constant during ideal projectile motion near Earth’s surface? (Select all that apply)',
      options: [
        'Horizontal component of velocity',
        'Vertical acceleration (g downward)',
        'Vertical component of velocity',
        'Kinetic energy at every point',
      ],
      correct_indices: [0, 1],
      isMultiple: true,
      explanation: 'Without air drag, horizontal velocity is constant and vertical acceleration stays g downward.',
    },
    {
      stem: 'If the initial speed of a projectile is doubled keeping the launch angle fixed, the maximum horizontal range becomes:',
      options: ['4 times', '2 times', '√2 times', 'Unchanged'],
      correct_indices: [0],
      isMultiple: false,
      explanation: 'Range R = (u² sin 2θ) / g, so doubling u increases range by 2² = 4 times.',
    },
  ] as DraftBuilderQuestion[],
};

export function ManualMockBuilder({
  userRole,
  isSignedIn,
  isSaving,
  onSaveMockTest,
}: ManualMockBuilderProps) {
  const isTeacher = userRole === 'teacher';
  const [topic, setTopic] = useState('');
  const [examCategory, setExamCategory] = useState<string>('JEE');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(15);
  const [useCustomTimer, setUseCustomTimer] = useState<boolean>(false);
  const [marksPerQuestion, setMarksPerQuestion] = useState<number>(4);
  const [useCustomPositive, setUseCustomPositive] = useState<boolean>(false);
  const [negativeMarks, setNegativeMarks] = useState<number>(1);
  const [useCustomNegative, setUseCustomNegative] = useState<boolean>(false);
  const [instructions, setInstructions] = useState('');
  const [isPublished, setIsPublished] = useState<boolean>(isTeacher);
  const [questions, setQuestions] = useState<DraftBuilderQuestion[]>([createEmptyQuestion()]);
  const [pendingShrinkCount, setPendingShrinkCount] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const applyTargetQuestionCount = (rawTarget: number, forceTrim = false) => {
    const target = Math.max(1, Math.min(MAX_MANUAL_MOCK_QUESTIONS, Math.round(rawTarget)));
    setFormError(null);
    if (target === questions.length) {
      setPendingShrinkCount(null);
      return;
    }
    if (target > questions.length) {
      setPendingShrinkCount(null);
      const additions = Array.from({ length: target - questions.length }, () => createEmptyQuestion());
      setQuestions((prev) => [...prev, ...additions]);
      return;
    }
    const trailing = questions.slice(target);
    const hasDirtyTrailing = trailing.some(isQuestionDirty);
    if (hasDirtyTrailing && !forceTrim) {
      setPendingShrinkCount(target);
      return;
    }
    setPendingShrinkCount(null);
    setQuestions((prev) => prev.slice(0, target));
  };

  const updateQuestionField = (
    idx: number,
    updater: (prev: DraftBuilderQuestion) => DraftBuilderQuestion
  ) => {
    setFormError(null);
    setPendingShrinkCount(null);
    setQuestions((prev) => prev.map((q, i) => (i === idx ? updater(q) : q)));
  };

  const handleToggleAnswerMode = (idx: number, multiple: boolean) => {
    updateQuestionField(idx, (q) => ({
      ...q,
      isMultiple: multiple,
      correct_indices: multiple
        ? q.correct_indices.length > 0
          ? q.correct_indices
          : [0]
        : [q.correct_indices[0] ?? 0],
    }));
  };

  const handleSelectCorrectOption = (qIdx: number, optIdx: number) => {
    updateQuestionField(qIdx, (q) => {
      if (!q.isMultiple) {
        return { ...q, correct_indices: [optIdx] };
      }
      const exists = q.correct_indices.includes(optIdx);
      if (exists) {
        if (q.correct_indices.length === 1) return q;
        return {
          ...q,
          correct_indices: q.correct_indices.filter((i) => i !== optIdx),
        };
      }
      return {
        ...q,
        correct_indices: [...q.correct_indices, optIdx].sort((a, b) => a - b),
      };
    });
  };

  const handleAddQuestion = () => {
    if (questions.length >= MAX_MANUAL_MOCK_QUESTIONS) return;
    setFormError(null);
    setPendingShrinkCount(null);
    setQuestions((prev) => [...prev, createEmptyQuestion()]);
  };

  const handleDuplicateQuestion = (idx: number) => {
    if (questions.length >= MAX_MANUAL_MOCK_QUESTIONS) return;
    const source = questions[idx];
    const copy: DraftBuilderQuestion = {
      stem: source.stem,
      options: [...source.options] as [string, string, string, string],
      correct_indices: [...source.correct_indices],
      isMultiple: source.isMultiple,
      explanation: source.explanation,
    };
    setPendingShrinkCount(null);
    setQuestions((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setFormError(null);
    setPendingShrinkCount(null);
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const submitWithMode = async (startImmediately: boolean) => {
    setFormError(null);
    const formattedQuestions: GeneratedQuestionDraft[] = questions.map((q) => ({
      stem: q.stem,
      options: q.options,
      correct_index: q.correct_indices[0] ?? 0,
      correct_indices: [...q.correct_indices].sort((a, b) => a - b),
      explanation: q.explanation,
    }));

    const check = validateManualMockQuizInput({
      topic,
      examCategory,
      timeLimitMinutes,
      marksPerQuestion,
      negativeMarks,
      instructions,
      questions: formattedQuestions,
    });

    if (!check.valid) {
      setFormError(check.message);
      return;
    }

    const savedOk = await onSaveMockTest({
      topic: check.topic,
      exam_category: check.examCategory,
      time_limit_minutes: check.timeLimitMinutes,
      marks_per_question: check.marksPerQuestion,
      negative_marks: check.negativeMarks,
      instructions: check.sourceText,
      is_published: isTeacher ? isPublished : false,
      questions: check.questions,
      startImmediately,
    });

    if (savedOk && !startImmediately) {
      setTopic('');
      setInstructions('');
      setQuestions([createEmptyQuestion()]);
      setPendingShrinkCount(null);
      setFormError(null);
    }
  };

  const handleLoadTemplate = () => {
    setFormError(null);
    setPendingShrinkCount(null);
    setTopic(SAMPLE_TEACHER_TEMPLATE.topic);
    setExamCategory(SAMPLE_TEACHER_TEMPLATE.examCategory);
    setTimeLimitMinutes(SAMPLE_TEACHER_TEMPLATE.timeLimitMinutes);
    setUseCustomTimer(false);
    setMarksPerQuestion(SAMPLE_TEACHER_TEMPLATE.marksPerQuestion);
    setUseCustomPositive(false);
    setNegativeMarks(SAMPLE_TEACHER_TEMPLATE.negativeMarks);
    setUseCustomNegative(false);
    setInstructions(SAMPLE_TEACHER_TEMPLATE.instructions);
    setIsPublished(isTeacher);
    setQuestions(
      SAMPLE_TEACHER_TEMPLATE.questions.map((q) => ({
        stem: q.stem,
        options: [...q.options] as [string, string, string, string],
        correct_indices: [...q.correct_indices],
        isMultiple: q.isMultiple,
        explanation: q.explanation,
      }))
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitWithMode(false);
  };

  const maxTotalMarks = roundMarks(questions.length * (marksPerQuestion > 0 ? marksPerQuestion : 1));

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {isTeacher
              ? 'Set a New Test for Students'
              : 'Build Your Own Personal Mock Test'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Decide the number of questions, timer duration, positive and negative marking, and
            options A–D.{' '}
            {isTeacher
              ? isSignedIn
                ? 'Published tests appear for your students in Mock Tests and via shareable test links.'
                : 'Works completely without an API key; sign in with Google anytime to publish across student devices.'
              : 'Your custom mock test saves privately to My Quizzes for timed self-practice (no API key required).'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadTemplate}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50 whitespace-nowrap shrink-0 self-start"
        >
          <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
          Prefill Sample Test
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {/* Mock Test Settings */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-2">
          <label
            htmlFor="manual-mock-topic"
            className="block text-sm font-semibold text-slate-900 mb-1.5"
          >
            Mock Test Title / Topic
          </label>
          <input
            id="manual-mock-topic"
            type="text"
            value={topic}
            maxLength={MAX_TOPIC_LENGTH}
            onChange={(e) => {
              setTopic(e.target.value);
              setFormError(null);
            }}
            placeholder="e.g., JEE Physics: Electrostatics Mock #1"
            disabled={isSaving}
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>

        <div>
          <label
            htmlFor="manual-exam-category"
            className="block text-sm font-semibold text-slate-900 mb-1.5"
          >
            Exam / Subject
          </label>
          <select
            id="manual-exam-category"
            value={examCategory}
            onChange={(e) => setExamCategory(e.target.value)}
            disabled={isSaving}
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
            htmlFor="manual-time-limit"
            className="block text-sm font-semibold text-slate-900 mb-1.5"
          >
            Timer Duration
          </label>
          {useCustomTimer ? (
            <div className="flex items-center gap-2">
              <input
                id="manual-time-limit"
                type="number"
                min={0}
                max={180}
                value={timeLimitMinutes}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(180, Math.round(Number(e.target.value) || 0)));
                  setTimeLimitMinutes(val);
                }}
                disabled={isSaving}
                aria-label="Custom timer minutes (0 to 180)"
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <button
                type="button"
                onClick={() => setUseCustomTimer(false)}
                className="px-2.5 py-2.5 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 whitespace-nowrap"
              >
                Presets
              </button>
            </div>
          ) : (
            <select
              id="manual-time-limit"
              value={
                TIMER_OPTIONS.some((o) => o.value === timeLimitMinutes)
                  ? String(timeLimitMinutes)
                  : 'custom'
              }
              onChange={(e) => {
                if (e.target.value === 'custom') {
                  setUseCustomTimer(true);
                } else {
                  setTimeLimitMinutes(Number(e.target.value));
                }
              }}
              disabled={isSaving}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {TIMER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value="custom">Custom minutes...</option>
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className={isTeacher ? 'md:col-span-2' : 'md:col-span-3'}>
          <label
            htmlFor="manual-instructions"
            className="block text-sm font-semibold text-slate-900 mb-1.5"
          >
            Syllabus / Exam Instructions (optional)
          </label>
          <input
            id="manual-instructions"
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="e.g., Covers Gauss Law, Electric Potential, and Capacitance. No negative marking."
            disabled={isSaving}
            className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>

        {isTeacher && (
          <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer md:mt-6">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              disabled={isSaving}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <span className="font-semibold text-slate-900 block">
                Publish to Student Mock Tests
              </span>
              Make visible to competition-prep students
            </span>
          </label>
        )}
      </div>

      {/* Test Structure: Question Count & Marking Scheme */}
      <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="manual-question-count"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              No. of Questions (1–{MAX_MANUAL_MOCK_QUESTIONS})
            </label>
            <div className="flex items-center gap-2">
              <input
                id="manual-question-count"
                type="number"
                min={1}
                max={MAX_MANUAL_MOCK_QUESTIONS}
                value={questions.length}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 1) {
                    applyTargetQuestionCount(val);
                  }
                }}
                disabled={isSaving}
                className="w-24 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <select
                aria-label="Quick select number of questions"
                value={
                  QUESTION_COUNT_PRESETS.includes(questions.length as (typeof QUESTION_COUNT_PRESETS)[number])
                    ? String(questions.length)
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) {
                    applyTargetQuestionCount(Number(e.target.value));
                  }
                }}
                disabled={isSaving}
                className="flex-1 min-w-0 px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <option value="" disabled>
                  Presets...
                </option>
                {QUESTION_COUNT_PRESETS.map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'question' : 'questions'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="manual-marks-positive"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              Marks per Right Answer
            </label>
            {useCustomPositive ? (
              <div className="flex items-center gap-2">
                <input
                  id="manual-marks-positive"
                  type="number"
                  min={0.5}
                  max={MAX_MARKS_VALUE}
                  step={0.5}
                  value={marksPerQuestion}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (Number.isFinite(num)) {
                      setMarksPerQuestion(
                        Math.max(0.25, Math.min(MAX_MARKS_VALUE, roundMarks(num)))
                      );
                    }
                  }}
                  disabled={isSaving}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setUseCustomPositive(false)}
                  className="px-2.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                >
                  Presets
                </button>
              </div>
            ) : (
              <select
                id="manual-marks-positive"
                value={
                  POSITIVE_MARK_PRESETS.includes(marksPerQuestion as (typeof POSITIVE_MARK_PRESETS)[number])
                    ? String(marksPerQuestion)
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setUseCustomPositive(true);
                  } else {
                    setMarksPerQuestion(Number(e.target.value));
                  }
                }}
                disabled={isSaving}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {POSITIVE_MARK_PRESETS.map((m) => (
                  <option key={m} value={m}>
                    +{m} {m === 1 ? 'mark' : 'marks'}
                  </option>
                ))}
                <option value="custom">Custom marks...</option>
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="manual-marks-negative"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              Negative Marking (per Wrong)
            </label>
            {useCustomNegative ? (
              <div className="flex items-center gap-2">
                <input
                  id="manual-marks-negative"
                  type="number"
                  min={0}
                  max={MAX_MARKS_VALUE}
                  step={0.05}
                  value={negativeMarks}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (Number.isFinite(num)) {
                      setNegativeMarks(Math.max(0, Math.min(MAX_MARKS_VALUE, roundMarks(num))));
                    }
                  }}
                  disabled={isSaving}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setUseCustomNegative(false)}
                  className="px-2.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                >
                  Presets
                </button>
              </div>
            ) : (
              <select
                id="manual-marks-negative"
                value={
                  NEGATIVE_MARK_PRESETS.some((p) => p.value === negativeMarks)
                    ? String(negativeMarks)
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setUseCustomNegative(true);
                  } else {
                    setNegativeMarks(Number(e.target.value));
                  }
                }}
                disabled={isSaving}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {NEGATIVE_MARK_PRESETS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="custom">Custom penalty...</option>
              </select>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-600 font-mono tabular-nums pt-1 border-t border-slate-200/70">
          Scoring rule: +{formatMarksValue(marksPerQuestion)} right ·{' '}
          {negativeMarks > 0 ? `-${formatMarksValue(negativeMarks)} wrong` : '0 wrong (no negative)'}{' '}
          · 0 skipped · Max {formatMarksValue(maxTotalMarks)} marks ({questions.length} Qs)
        </p>

        {pendingShrinkCount !== null && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-300 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950"
          >
            <span>
              Reducing to <strong>{pendingShrinkCount}</strong> questions will remove{' '}
              {questions.length - pendingShrinkCount} trailing question(s) where you already typed
              content.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingShrinkCount(null)}
                className="px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Keep all {questions.length}
              </button>
              <button
                type="button"
                onClick={() => applyTargetQuestionCount(pendingShrinkCount, true)}
                className="px-2.5 py-1.5 font-semibold text-white bg-amber-700 rounded-md hover:bg-amber-800"
              >
                Trim to {pendingShrinkCount}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Question Cards */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
            Questions ({questions.length} / {MAX_MANUAL_MOCK_QUESTIONS})
          </h3>
          <button
            type="button"
            onClick={handleAddQuestion}
            disabled={isSaving || questions.length >= MAX_MANUAL_MOCK_QUESTIONS}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Question
          </button>
        </div>

        {questions.length > 3 && (
          <nav
            aria-label="Jump to question slot"
            className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1 rounded-lg bg-slate-50/70 border border-slate-200/80"
          >
            {questions.map((q, idx) => {
              const filled =
                q.stem.trim().length > 0 && q.options.every((opt) => opt.trim().length > 0);
              return (
                <a
                  key={`jump-${idx}`}
                  href={`#builder-q-${idx}`}
                  className={`min-w-[36px] h-8 px-2 rounded-md text-xs font-mono tabular-nums font-semibold inline-flex items-center justify-center border transition-colors ${
                    filled
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Q{idx + 1}
                </a>
              );
            })}
          </nav>
        )}

        {questions.map((q, qIdx) => (
          <div
            id={`builder-q-${qIdx}`}
            key={qIdx}
            className="border border-slate-200 rounded-xl p-5 bg-slate-50/40 space-y-4 scroll-mt-20"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-900 font-mono tabular-nums">
                Question {qIdx + 1}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label={`Question ${qIdx + 1} answer type`}
                  className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleAnswerMode(qIdx, false)}
                    disabled={isSaving}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      !q.isMultiple
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Single correct
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAnswerMode(qIdx, true)}
                    disabled={isSaving}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      q.isMultiple
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Multiple correct
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleDuplicateQuestion(qIdx)}
                  disabled={isSaving || questions.length >= MAX_MANUAL_MOCK_QUESTIONS}
                  title="Duplicate question"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Duplicate
                </button>

                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(qIdx)}
                    disabled={isSaving}
                    aria-label={`Remove question ${qIdx + 1}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor={`q-stem-${qIdx}`}
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Question text
              </label>
              <textarea
                id={`q-stem-${qIdx}`}
                rows={2}
                value={q.stem}
                onChange={(e) =>
                  updateQuestionField(qIdx, (prev) => ({ ...prev, stem: e.target.value }))
                }
                placeholder="Write your question here..."
                disabled={isSaving}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Answer options —{' '}
                <span className="font-normal text-slate-500">
                  {q.isMultiple
                    ? 'Check all correct options'
                    : 'Select the one correct option'}
                </span>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {q.options.map((optVal, optIdx) => {
                  const isCorrect = q.correct_indices.includes(optIdx);
                  return (
                    <div
                      key={optIdx}
                      className={`flex items-center gap-2.5 p-2 rounded-lg border transition-colors ${
                        isCorrect
                          ? 'bg-emerald-50/70 border-emerald-400'
                          : 'bg-white border-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCorrectOption(qIdx, optIdx)}
                        disabled={isSaving}
                        aria-label={`Mark option ${OPTION_LETTERS[optIdx]} as correct`}
                        aria-pressed={isCorrect}
                        className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                          isCorrect
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 border-slate-300 text-slate-500 hover:border-slate-400'
                        }`}
                      >
                        {q.isMultiple ? (
                          isCorrect ? (
                            <CheckSquare className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Square className="w-4 h-4" aria-hidden="true" />
                          )
                        ) : isCorrect ? (
                          <Check className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <span className="text-xs font-bold">{OPTION_LETTERS[optIdx]}</span>
                        )}
                      </button>

                      <input
                        type="text"
                        value={optVal}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          updateQuestionField(qIdx, (prev) => {
                            const nextOpts = [...prev.options] as [
                              string,
                              string,
                              string,
                              string,
                            ];
                            nextOpts[optIdx] = nextVal;
                            return { ...prev, options: nextOpts };
                          });
                        }}
                        placeholder={`Option ${OPTION_LETTERS[optIdx]}`}
                        aria-label={`Question ${qIdx + 1} Option ${OPTION_LETTERS[optIdx]}`}
                        disabled={isSaving}
                        className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor={`q-exp-${qIdx}`}
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Solution / Explanation (optional — shown after student submits)
              </label>
              <input
                id={`q-exp-${qIdx}`}
                type="text"
                value={q.explanation}
                onChange={(e) =>
                  updateQuestionField(qIdx, (prev) => ({
                    ...prev,
                    explanation: e.target.value,
                  }))
                }
                placeholder="Explain why the marked option(s) are right (defaults cleanly if left blank)"
                disabled={isSaving}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleAddQuestion}
          disabled={isSaving || questions.length >= MAX_MANUAL_MOCK_QUESTIONS}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Another Question
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void submitWithMode(true)}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isTeacher ? 'Save & Preview Test' : 'Save & Start Mock Test'}
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            {isSaving
              ? 'Saving...'
              : isTeacher
              ? isPublished
                ? 'Publish Test for Students'
                : 'Save Draft Test'
              : 'Save to My Quizzes'}
          </button>
        </div>
      </div>
    </form>
  );
}
