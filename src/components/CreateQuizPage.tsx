import { type ChangeEvent, type DragEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Camera,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { extractNotesFromPhoto } from '../services/quizService.ts';
import { SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC } from '../services/sampleData.ts';
import type { SourceMode } from '../shared/types.ts';
import {
  MAX_NOTES_LENGTH,
  MAX_QUESTIONS_COUNT,
  MAX_TOPIC_LENGTH,
  MIN_NOTES_LENGTH,
  MIN_QUESTIONS_COUNT,
  type QuizInputErrors,
  validateGenerateInput,
} from '../shared/validation.ts';

interface CreateQuizPageProps {
  topic: string;
  notes: string;
  count: number;
  mockMode: boolean;
  geminiAvailable: boolean;
  isSignedIn: boolean;
  isSigningIn: boolean;
  isGenerating: boolean;
  serverError: string | null;
  onTopicChange: (val: string) => void;
  onNotesChange: (val: string) => void;
  onCountChange: (val: number) => void;
  onDismissServerError: () => void;
  onEnableMockMode: () => void;
  onRequestSignUp: () => void;
  onGenerate: () => void;
}

interface AttachedPhotoState {
  file: File;
  previewUrl: string;
  status: 'extracting' | 'done' | 'error';
  sourceMode?: SourceMode;
  error?: string;
}

export function CreateQuizPage({
  topic,
  notes,
  count,
  mockMode,
  geminiAvailable,
  isSignedIn,
  isSigningIn,
  isGenerating,
  serverError,
  onTopicChange,
  onNotesChange,
  onCountChange,
  onDismissServerError,
  onEnableMockMode,
  onRequestSignUp,
  onGenerate,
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

  const processPhotoFile = async (file: File) => {
    onDismissServerError();
    if (attachedPhoto?.previewUrl) {
      URL.revokeObjectURL(attachedPhoto.previewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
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
      void processPhotoFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPhoto(false);
    if (isBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void processPhotoFile(file);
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

  const countOptions = Array.from(
    { length: MAX_QUESTIONS_COUNT - MIN_QUESTIONS_COUNT + 1 },
    (_, i) => MIN_QUESTIONS_COUNT + i
  );

  return (
    <section aria-labelledby="create-quiz-heading" className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1
          id="create-quiz-heading"
          className="text-3xl font-bold tracking-tight text-slate-900 mb-2 text-balance"
        >
          Turn your course notes into a practice quiz
        </h1>
        <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
          Paste notes from a lecture or textbook, or upload a photo of handwritten or printed pages.
          Questions are grounded strictly in your material so you can review and explain any mistakes.
        </p>
      </div>

      {!isSignedIn && (
        <div
          role="region"
          aria-label="Account sign up required"
          className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-sm text-blue-950">
            <span className="font-semibold">Sign up required before searching or generating any topic.</span>{' '}
            Sign up with Google to generate quizzes and save your study progress.
          </div>
          <button
            type="button"
            onClick={onRequestSignUp}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {isSigningIn ? 'Signing up...' : 'Sign up with Google'}
          </button>
        </div>
      )}

      {!mockMode && !geminiAvailable && (
        <div
          role="status"
          className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-sm text-amber-900">
            <span className="font-semibold">Gemini API key not detected on server.</span>{' '}
            Switch to Mock mode to test quiz generation and photo notes with sample output.
          </div>
          <button
            type="button"
            onClick={onEnableMockMode}
            className="px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0"
          >
            Switch to Mock mode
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
              Number of questions
            </label>
            <select
              id="quiz-count"
              value={count}
              onChange={(e) => {
                onCountChange(Number(e.target.value));
                if (fieldErrors.count) {
                  setFieldErrors((prev) => ({ ...prev, count: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.count)}
              aria-describedby={fieldErrors.count ? 'quiz-count-error' : undefined}
              disabled={isGenerating}
              className="w-full px-3.5 py-2.5 text-base text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 transition-colors"
            >
              {countOptions.map((n) => (
                <option key={n} value={n}>
                  {n} questions
                </option>
              ))}
            </select>
            <div aria-live="polite">
              {fieldErrors.count && (
                <p id="quiz-count-error" className="mt-1.5 text-sm text-red-600 font-medium">
                  {fieldErrors.count}
                </p>
              )}
            </div>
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
                id="notes-photo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileInputChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Upload photo of notes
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
                <img
                  src={attachedPhoto.previewUrl}
                  alt="Uploaded course notes preview"
                  className="w-12 h-12 rounded-md object-cover border border-slate-200 shrink-0 bg-white"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {attachedPhoto.file.name}
                  </p>
                  {attachedPhoto.status === 'extracting' && (
                    <p className="text-xs text-blue-700 inline-flex items-center gap-1.5 mt-0.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      Reading notes from photo...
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
                  <button
                    type="button"
                    onClick={() => void processPhotoFile(attachedPhoto.file)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  disabled={attachedPhoto.status === 'extracting'}
                  aria-label="Remove uploaded photo"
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
              rows={10}
              value={notes}
              onChange={(e) => {
                onNotesChange(e.target.value);
                if (fieldErrors.notes) {
                  setFieldErrors((prev) => ({ ...prev, notes: undefined }));
                }
              }}
              placeholder="Paste 200 to 8,000 characters of lecture notes, or drag & drop / upload a photo of your notes..."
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
                  Required length: {MIN_NOTES_LENGTH}–{MAX_NOTES_LENGTH.toLocaleString()} characters. Supports pasted text or PNG/JPG/WebP photos of notes.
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
              {mockMode ? 'Mock mode (sample output)' : 'Gemini AI'}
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
    </section>
  );
}
