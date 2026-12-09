import { type ChangeEvent, type DragEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardEdit,
  FileText,
  FileUp,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { extractNotesFromPhoto } from '../services/quizService.ts';
import { SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC } from '../services/sampleData.ts';
import {
  EXAM_CATEGORIES,
  type GeneratedQuestionDraft,
  type QuestionStyle,
  type SourceMode,
  type UserRole,
} from '../shared/types.ts';
import {
  MAX_NOTES_LENGTH,
  MAX_QUESTIONS_COUNT,
  MAX_TOPIC_LENGTH,
  MIN_NOTES_LENGTH,
  MIN_QUESTIONS_COUNT,
  type QuizInputErrors,
  validateGenerateInput,
} from '../shared/validation.ts';
import { ManualMockBuilder } from './ManualMockBuilder.tsx';
import {
  type StudentExamMockConfig,
  StudentExamMockGenerator,
} from './StudentExamMockGenerator.tsx';

export type CreateBuilderTab = 'manual' | 'notes';

interface CreateQuizPageProps {
  activeTab: CreateBuilderTab;
  onTabChange: (tab: CreateBuilderTab) => void;
  topic: string;
  notes: string;
  count: number;
  questionStyle: QuestionStyle;
  examCategory: string;
  timeLimitMinutes: number;
  marksPerQuestion: number;
  negativeMarks: number;
  mockMode: boolean;
  geminiAvailable: boolean;
  isSignedIn: boolean;
  userRole: UserRole | null;
  isGenerating: boolean;
  isSavingManual: boolean;
  serverError: string | null;
  onTopicChange: (val: string) => void;
  onNotesChange: (val: string) => void;
  onCountChange: (val: number) => void;
  onQuestionStyleChange: (val: QuestionStyle) => void;
  onExamCategoryChange: (val: string) => void;
  onTimeLimitMinutesChange: (val: number) => void;
  onMarksPerQuestionChange: (val: number) => void;
  onNegativeMarksChange: (val: number) => void;
  onDismissServerError: () => void;
  onEnableMockMode: () => void;
  onGenerate: () => void;
  onGenerateExamMock: (
    config: StudentExamMockConfig,
    action: 'start' | 'preview'
  ) => Promise<void>;
  onSaveManualMockTest: (payload: {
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

interface AttachedPhotoState {
  file: File;
  previewUrl: string;
  status: 'extracting' | 'done' | 'error';
  sourceMode?: SourceMode;
  error?: string;
}

const NOTES_QUESTION_PRESETS = [3, 5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200] as const;

const NOTES_TIMER_OPTIONS = [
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

export function CreateQuizPage({
  activeTab,
  onTabChange,
  topic,
  notes,
  count,
  questionStyle,
  examCategory,
  timeLimitMinutes,
  marksPerQuestion,
  negativeMarks,
  mockMode,
  geminiAvailable,
  isSignedIn,
  userRole,
  isGenerating,
  isSavingManual,
  serverError,
  onTopicChange,
  onNotesChange,
  onCountChange,
  onQuestionStyleChange,
  onExamCategoryChange,
  onTimeLimitMinutesChange,
  onMarksPerQuestionChange,
  onNegativeMarksChange,
  onDismissServerError,
  onEnableMockMode,
  onGenerate,
  onGenerateExamMock,
  onSaveManualMockTest,
}: CreateQuizPageProps) {
  const [fieldErrors, setFieldErrors] = useState<QuizInputErrors>({});
  const [attachedPhoto, setAttachedPhoto] = useState<AttachedPhotoState | null>(null);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const notesRef = useRef(notes);
  notesRef.current = notes;

  useEffect(() => {
    return () => {
      if (attachedPhoto?.previewUrl) {
        URL.revokeObjectURL(attachedPhoto.previewUrl);
      }
    };
  }, [attachedPhoto]);

  const trimmedLength = notes.trim().length;
  const isLengthValid = trimmedLength >= MIN_NOTES_LENGTH && trimmedLength <= MAX_NOTES_LENGTH;
  const isBusy = isGenerating || attachedPhoto?.status === 'extracting';

  const handleLoadSampleNotes = () => {
    onTopicChange(SAMPLE_NOTES_TOPIC);
    onNotesChange(SAMPLE_NOTES_TEXT);
    setFieldErrors({});
    onDismissServerError();
  };

  const isPdfFile = (file: File) =>
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  const processAttachedFile = async (file: File) => {
    onDismissServerError();
    if (attachedPhoto?.previewUrl) {
      URL.revokeObjectURL(attachedPhoto.previewUrl);
    }

    const previewUrl = isPdfFile(file) ? '' : URL.createObjectURL(file);
    setAttachedPhoto({
      file,
      previewUrl,
      status: 'extracting',
    });

    const res = await extractNotesFromPhoto(file, mockMode);
    if (res.ok) {
      const currentNotes = notesRef.current.trim();
      const combined = currentNotes
        ? `${currentNotes}\n\n${res.data.text}`.slice(0, MAX_NOTES_LENGTH)
        : res.data.text.slice(0, MAX_NOTES_LENGTH);
      onNotesChange(combined);
      setFieldErrors((prev) => ({ ...prev, notes: undefined }));
      setAttachedPhoto({
        file,
        previewUrl,
        status: 'done',
        sourceMode: res.data.sourceMode,
      });
    } else {
      setAttachedPhoto({
        file,
        previewUrl,
        status: 'error',
        error: res.error,
      });
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void processAttachedFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPhoto(false);
    if (isBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type.startsWith('image/') || isPdfFile(file))) {
      void processAttachedFile(file);
    }
  };

  const handleRemovePhoto = () => {
    if (attachedPhoto?.previewUrl) {
      URL.revokeObjectURL(attachedPhoto.previewUrl);
    }
    setAttachedPhoto(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onDismissServerError();

    const check = validateGenerateInput(notes, topic, count);
    if (!check.valid) {
      setFieldErrors(check.fieldErrors);
      return;
    }

    setFieldErrors({});
    onGenerate();
  };

  const isTeacher = userRole === 'teacher';
  const effectiveTab: CreateBuilderTab = activeTab;

  return (
    <section aria-labelledby="create-quiz-heading" className="max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1
            id="create-quiz-heading"
            className="text-3xl font-bold tracking-tight text-slate-900 mb-2 text-balance"
          >
            {isTeacher
              ? 'Teacher Portal — Create & Time Quizzes'
              : 'Create a Personal Mock Test or Quiz'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            {effectiveTab === 'manual'
              ? isTeacher
                ? 'Author questions and options A–D manually, set an exam category and countdown timer, and publish directly for students—no API key required.'
                : 'Select your target exam, subject, number of questions, difficulty level, and timer—questions are generated from previous-year papers and AI.'
              : 'Paste study notes or upload a photo/PDF to build a timed or untimed practice quiz with single- and multiple-correct answers.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Quiz creation method"
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg shrink-0 self-start md:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'manual'}
            onClick={() => onTabChange('manual')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              effectiveTab === 'manual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isTeacher ? (
              <ClipboardEdit className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {isTeacher ? 'Teacher Mock Builder' : 'Exam Mock Generator'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'notes'}
            onClick={() => onTabChange('notes')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              effectiveTab === 'notes'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Notes to Quiz
          </button>
        </div>
      </div>

      {effectiveTab === 'manual' ? (
        isTeacher ? (
          <ManualMockBuilder
            userRole={userRole}
            isSignedIn={isSignedIn}
            isSaving={isSavingManual}
            onSaveMockTest={onSaveManualMockTest}
          />
        ) : (
          <StudentExamMockGenerator
            mockMode={mockMode}
            geminiAvailable={geminiAvailable}
            isGenerating={isGenerating}
            serverError={serverError}
            onDismissServerError={onDismissServerError}
            onEnableMockMode={onEnableMockMode}
            onGenerateExamMock={onGenerateExamMock}
          />
        )
      ) : (
        <>
          {!mockMode && !geminiAvailable && (
            <div
              role="status"
              className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-sm text-amber-900">
                <span className="font-semibold">No Gemini API key configured.</span>{' '}
                Switch to Mock mode or use the{' '}
                {isTeacher ? 'Teacher Mock Builder' : 'Exam Mock Generator'} tab without an API key.
              </div>
              <button
                type="button"
                onClick={onEnableMockMode}
                className="px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0"
              >
                Use Mock mode
              </button>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
                    className="px-3.5 py-1.5 text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                  >
                    Switch to Mock mode
                  </button>
                )}
                <button
                  type="button"
                  onClick={onGenerate}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="quiz-topic"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Topic
                </label>
                <input
                  id="quiz-topic"
                  type="text"
                  value={topic}
                  maxLength={MAX_TOPIC_LENGTH}
                  onChange={(e) => {
                    onTopicChange(e.target.value);
                    if (fieldErrors.topic) {
                      setFieldErrors((prev) => ({ ...prev, topic: undefined }));
                    }
                  }}
                  placeholder="e.g., Cellular Respiration & ATP"
                  aria-invalid={Boolean(fieldErrors.topic)}
                  aria-describedby={fieldErrors.topic ? 'quiz-topic-error' : 'quiz-topic-hint'}
                  disabled={isGenerating}
                  className={`w-full px-3.5 py-2.5 text-base text-slate-900 bg-white border rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors ${
                    fieldErrors.topic ? 'border-red-500' : 'border-slate-300'
                  }`}
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div aria-live="polite" className="text-sm">
                    {fieldErrors.topic ? (
                      <p id="quiz-topic-error" className="text-red-600 font-medium">
                        {fieldErrors.topic}
                      </p>
                    ) : (
                      <p id="quiz-topic-hint" className="text-xs text-slate-500">
                        Short title for your study set (up to {MAX_TOPIC_LENGTH} characters).
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                    {topic.trim().length}/{MAX_TOPIC_LENGTH}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="quiz-count"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Questions ({MIN_QUESTIONS_COUNT}–{MAX_QUESTIONS_COUNT})
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="quiz-count"
                    type="number"
                    min={MIN_QUESTIONS_COUNT}
                    max={MAX_QUESTIONS_COUNT}
                    value={count}
                    onChange={(e) => {
                      const raw = Math.round(Number(e.target.value));
                      if (Number.isFinite(raw)) {
                        onCountChange(
                          Math.max(MIN_QUESTIONS_COUNT, Math.min(MAX_QUESTIONS_COUNT, raw))
                        );
                      }
                      if (fieldErrors.count) {
                        setFieldErrors((prev) => ({ ...prev, count: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.count)}
                    aria-describedby={fieldErrors.count ? 'quiz-count-error' : undefined}
                    disabled={isGenerating}
                    className="w-20 px-3 py-2.5 text-base font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
                  />
                  <select
                    aria-label="Quick select number of questions"
                    value={
                      NOTES_QUESTION_PRESETS.includes(count as (typeof NOTES_QUESTION_PRESETS)[number])
                        ? String(count)
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        onCountChange(Number(e.target.value));
                      }
                      if (fieldErrors.count) {
                        setFieldErrors((prev) => ({ ...prev, count: undefined }));
                      }
                    }}
                    disabled={isGenerating}
                    className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
                  >
                    <option value="" disabled>
                      Presets...
                    </option>
                    {NOTES_QUESTION_PRESETS.map((n) => (
                      <option key={n} value={n}>
                        {n} questions
                      </option>
                    ))}
                  </select>
                </div>
                <div aria-live="polite">
                  {fieldErrors.count && (
                    <p id="quiz-count-error" className="mt-1.5 text-sm text-red-600 font-medium">
                      {fieldErrors.count}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="quiz-answer-style"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Answer style
                </label>
                <select
                  id="quiz-answer-style"
                  value={questionStyle}
                  onChange={(e) => onQuestionStyleChange(e.target.value as QuestionStyle)}
                  disabled={isGenerating}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
                >
                  <option value="mixed">Mixed (Single & Multiple)</option>
                  <option value="multiple">Multiple correct only</option>
                  <option value="single">Single correct only</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="notes-exam-category"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Exam / Subject
                </label>
                <select
                  id="notes-exam-category"
                  value={examCategory}
                  onChange={(e) => onExamCategoryChange(e.target.value)}
                  disabled={isGenerating}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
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
                  htmlFor="notes-time-limit"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Timer Duration
                </label>
                <select
                  id="notes-time-limit"
                  value={timeLimitMinutes}
                  onChange={(e) => onTimeLimitMinutesChange(Number(e.target.value))}
                  disabled={isGenerating}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
                >
                  {NOTES_TIMER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="notes-marks-positive"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Marks per Right Answer
                </label>
                <select
                  id="notes-marks-positive"
                  value={marksPerQuestion}
                  onChange={(e) => onMarksPerQuestionChange(Number(e.target.value))}
                  disabled={isGenerating}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
                >
                  <option value={1}>+1 mark</option>
                  <option value={2}>+2 marks</option>
                  <option value={4}>+4 marks</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="notes-marks-negative"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  Negative Marking (per Wrong)
                </label>
                <select
                  id="notes-marks-negative"
                  value={negativeMarks}
                  onChange={(e) => onNegativeMarksChange(Number(e.target.value))}
                  disabled={isGenerating}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
                >
                  <option value={0}>None (0)</option>
                  <option value={0.25}>-0.25 per wrong answer</option>
                  <option value={0.33}>-0.33 per wrong answer</option>
                  <option value={0.5}>-0.5 per wrong answer</option>
                  <option value={1}>-1 per wrong answer</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="quiz-notes"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Course notes
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    id="notes-file-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf,.pdf"
                    onChange={handleFileInputChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <FileUp className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    Upload photo or PDF
                  </button>

                  <button
                    type="button"
                    onClick={handleLoadSampleNotes}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5 whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    Load sample notes
                  </button>
                </div>
              </div>

              {attachedPhoto && (
                <div
                  aria-live="polite"
                  className="mb-3 p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {attachedPhoto.previewUrl ? (
                      <img
                        src={attachedPhoto.previewUrl}
                        alt="Uploaded course notes preview"
                        className="w-12 h-12 rounded-md object-cover border border-slate-200 shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-md border border-slate-200 bg-white text-blue-600 flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {attachedPhoto.file.name}
                      </p>
                      {attachedPhoto.status === 'extracting' && (
                        <p className="text-xs text-blue-700 inline-flex items-center gap-1.5 mt-0.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          {isPdfFile(attachedPhoto.file)
                            ? 'Reading notes from PDF...'
                            : 'Reading notes from photo...'}
                        </p>
                      )}
                      {attachedPhoto.status === 'done' && (
                        <p className="text-xs text-emerald-700 inline-flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {attachedPhoto.sourceMode === 'mock'
                            ? 'Sample text inserted (Mock mode)'
                            : 'Text extracted into notes below — feel free to edit'}
                        </p>
                      )}
                      {attachedPhoto.status === 'error' && (
                        <p className="text-xs text-red-700 mt-0.5">{attachedPhoto.error}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {attachedPhoto.status === 'error' && (
                      <>
                        {!mockMode &&
                          attachedPhoto.error &&
                          /mock mode|quota|api key/i.test(attachedPhoto.error) && (
                            <button
                              type="button"
                              onClick={onEnableMockMode}
                              className="px-2.5 py-1 text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap"
                            >
                              Switch to Mock mode
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => void processAttachedFile(attachedPhoto.file)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          Retry
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={attachedPhoto.status === 'extracting'}
                      aria-label="Remove uploaded file"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:text-red-700 hover:border-red-200 disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isBusy) setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={handleDrop}
                className={`rounded-lg transition-colors ${
                  isDraggingPhoto ? 'ring-2 ring-blue-500 ring-offset-2' : ''
                }`}
              >
                <textarea
                  id="quiz-notes"
                  rows={9}
                  value={notes}
                  onChange={(e) => {
                    onNotesChange(e.target.value);
                    if (fieldErrors.notes) {
                      setFieldErrors((prev) => ({ ...prev, notes: undefined }));
                    }
                  }}
                  placeholder="Paste 200 to 8,000 characters of lecture notes, or drag & drop / upload a photo or PDF of your notes..."
                  aria-invalid={Boolean(fieldErrors.notes)}
                  aria-describedby={fieldErrors.notes ? 'quiz-notes-error' : 'quiz-notes-hint'}
                  disabled={isBusy}
                  className={`w-full px-4 py-3 text-base text-slate-900 leading-relaxed bg-white border rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors resize-y ${
                    fieldErrors.notes ? 'border-red-500' : 'border-slate-300'
                  }`}
                />
              </div>

              <div className="mt-2 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div aria-live="polite" className="text-sm">
                  {fieldErrors.notes ? (
                    <p id="quiz-notes-error" className="text-red-600 font-medium">
                      {fieldErrors.notes}
                    </p>
                  ) : (
                    <p id="quiz-notes-hint" className="text-xs text-slate-500">
                      Required length: {MIN_NOTES_LENGTH}–{MAX_NOTES_LENGTH.toLocaleString()} characters. Supports pasted text, PNG/JPG/WebP photos, or PDF documents (max 8 MB).
                    </p>
                  )}
                </div>

                <span
                  className={`text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
                    trimmedLength > MAX_NOTES_LENGTH
                      ? 'text-red-600 font-semibold'
                      : isLengthValid
                      ? 'text-emerald-700 font-medium'
                      : 'text-slate-500'
                  }`}
                >
                  {trimmedLength.toLocaleString()} / {MAX_NOTES_LENGTH.toLocaleString()} chars
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
              <p className="text-sm text-slate-600">
                Active generator:{' '}
                <span className="font-semibold text-slate-900">
                  {mockMode ? 'Mock mode (No API key required)' : 'Gemini AI'}
                </span>
              </p>

              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-base font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {isGenerating && (
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                )}
                {isGenerating ? 'Generating quiz...' : 'Generate Quiz'}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
