import { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatMarkingSchemeLabel,
  getCorrectIndices,
  type GeneratedQuestionDraft,
  type SourceMode,
} from '../shared/types.ts';
import { MAX_MANUAL_MOCK_QUESTIONS, validateQuestionDraft } from '../shared/validation.ts';

export interface ReviewQuestionItem extends GeneratedQuestionDraft {
  id?: string;
}

interface QuestionReviewPageProps {
  topic: string;
  examCategory?: string;
  timeLimitMinutes?: number;
  marksPerQuestion?: number;
  negativeMarks?: number;
  isPublished?: boolean;
  canManageQuiz?: boolean;
  canPublish?: boolean;
  sourceMode: SourceMode;
  questions: ReviewQuestionItem[];
  isSavedQuiz: boolean;
  isRegenerating: boolean;
  isSavingAndStarting: boolean;
  onUpdateQuestion: (index: number, updated: GeneratedQuestionDraft) => Promise<boolean>;
  onAddQuestion?: (draft: GeneratedQuestionDraft) => Promise<boolean>;
  onDeleteQuestion: (index: number) => Promise<void>;
  onTogglePublish?: () => Promise<void>;
  onRegenerate: () => void;
  onSaveAndStart: () => void;
  onBackToCreate: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function QuestionReviewPage({
  topic,
  examCategory,
  timeLimitMinutes = 0,
  marksPerQuestion = 1,
  negativeMarks = 0,
  isPublished = false,
  canManageQuiz = true,
  canPublish = false,
  sourceMode,
  questions,
  isSavedQuiz,
  isRegenerating,
  isSavingAndStarting,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onTogglePublish,
  onRegenerate,
  onSaveAndStart,
  onBackToCreate,
}: QuestionReviewPageProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editStem, setEditStem] = useState('');
  const [editOptions, setEditOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [editCorrectIndices, setEditCorrectIndices] = useState<number[]>([0]);
  const [editExplanation, setEditExplanation] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [addingOpen, setAddingOpen] = useState(false);
  const [newStem, setNewStem] = useState('');
  const [newOptions, setNewOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [newCorrectIndices, setNewCorrectIndices] = useState<number[]>([0]);
  const [newExplanation, setNewExplanation] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);

  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);

  const startEditing = (idx: number) => {
    const q = questions[idx];
    setAddingOpen(false);
    setEditingIndex(idx);
    setEditStem(q.stem);
    setEditOptions([...q.options] as [string, string, string, string]);
    setEditCorrectIndices(getCorrectIndices(q));
    setEditExplanation(q.explanation);
    setEditError(null);
  };

  const toggleEditCorrect = (optIdx: number) => {
    setEditCorrectIndices((prev) => {
      if (prev.includes(optIdx)) {
        if (prev.length === 1) return prev;
        return prev.filter((i) => i !== optIdx);
      }
      return [...prev, optIdx].sort((a, b) => a - b);
    });
  };

  const toggleNewCorrect = (optIdx: number) => {
    setNewCorrectIndices((prev) => {
      if (prev.includes(optIdx)) {
        if (prev.length === 1) return prev;
        return prev.filter((i) => i !== optIdx);
      }
      return [...prev, optIdx].sort((a, b) => a - b);
    });
  };

  const cancelEditing = () => {
    setEditingIndex(null);
    setEditError(null);
  };

  const saveEdit = async (idx: number) => {
    const sortedIndices = [...editCorrectIndices].sort((a, b) => a - b);
    const draft: GeneratedQuestionDraft = {
      stem: editStem,
      options: editOptions,
      correct_index: sortedIndices[0] ?? 0,
      correct_indices: sortedIndices,
      explanation: editExplanation,
    };

    const validation = validateQuestionDraft(draft, idx);
    if (!validation.valid) {
      setEditError(validation.error);
      return;
    }

    setSavingEdit(true);
    const ok = await onUpdateQuestion(idx, validation.question);
    setSavingEdit(false);
    if (ok) {
      setEditingIndex(null);
      setEditError(null);
    }
  };

  const saveNewQuestion = async () => {
    if (!onAddQuestion) return;
    const sortedIndices = [...newCorrectIndices].sort((a, b) => a - b);
    const draft: GeneratedQuestionDraft = {
      stem: newStem,
      options: newOptions,
      correct_index: sortedIndices[0] ?? 0,
      correct_indices: sortedIndices,
      explanation: newExplanation.trim() || 'Answer key verified by the test creator.',
    };

    const validation = validateQuestionDraft(draft, questions.length);
    if (!validation.valid) {
      setAddError(validation.error);
      return;
    }

    setSavingAdd(true);
    const ok = await onAddQuestion(validation.question);
    setSavingAdd(false);
    if (ok) {
      setAddingOpen(false);
      setNewStem('');
      setNewOptions(['', '', '', '']);
      setNewCorrectIndices([0]);
      setNewExplanation('');
      setAddError(null);
    }
  };

  const handlePublishClick = async () => {
    if (!onTogglePublish) return;
    setTogglingPublish(true);
    await onTogglePublish();
    setTogglingPublish(false);
  };

  const timerLabel =
    timeLimitMinutes > 0 ? `${timeLimitMinutes} min timed` : 'Untimed';

  return (
    <section aria-labelledby="review-heading" className="max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-6 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 mb-2">
            {examCategory && (
              <>
                <span className="font-semibold text-blue-700">{examCategory}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span
              className={`font-semibold ${
                sourceMode === 'mock' ? 'text-amber-700' : 'text-blue-700'
              }`}
            >
              {sourceMode === 'mock' ? 'Mock Test (No AI required)' : 'Generated by Gemini'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {questions.length} {questions.length === 1 ? 'question' : 'questions'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{timerLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatMarkingSchemeLabel({
                marks_per_question: marksPerQuestion,
                negative_marks: negativeMarks,
              })}
            </span>
            {isSavedQuiz && canPublish && (
              <>
                <span aria-hidden="true">·</span>
                <span className={isPublished ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                  {isPublished ? 'Published to Mock Tests' : 'Private draft'}
                </span>
              </>
            )}
          </div>
          <h1 id="review-heading" className="text-2xl sm:text-3xl font-bold text-slate-900">
            Review: {topic}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Preview or edit questions and options. Answer keys stay hidden by default until you toggle them or submit a test.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canManageQuiz && (
            <button
              type="button"
              onClick={() => setShowAnswerKey((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
            >
              {showAnswerKey ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {showAnswerKey ? 'Hide Answer Key' : 'Show Answer Key'}
            </button>
          )}

          {isSavedQuiz && canManageQuiz && canPublish && onTogglePublish && (
            <button
              type="button"
              onClick={() => void handlePublishClick()}
              disabled={togglingPublish}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                isPublished
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {isPublished ? (
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {togglingPublish ? 'Updating...' : isPublished ? 'Published' : 'Publish'}
            </button>
          )}

          {!isSavedQuiz && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isRegenerating || isSavingAndStarting}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isRegenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              {isRegenerating ? 'Regenerating...' : 'Regenerate'}
            </button>
          )}

          {isSavedQuiz && (
            <button
              type="button"
              onClick={onBackToCreate}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
            >
              New Quiz
            </button>
          )}

          <button
            type="button"
            onClick={onSaveAndStart}
            disabled={isRegenerating || isSavingAndStarting || editingIndex !== null || addingOpen}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isSavingAndStarting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4" aria-hidden="true" />
            )}
            {isSavingAndStarting
              ? 'Starting...'
              : isSavedQuiz
              ? 'Start Quiz'
              : 'Save & Start Quiz'}
          </button>
        </div>
      </div>

      {(editingIndex !== null || addingOpen) && (
        <p className="mb-4 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
          Finish saving or canceling your question edit before starting the quiz.
        </p>
      )}

      <div className="space-y-5">
        {questions.map((q, idx) => {
          const isEditing = editingIndex === idx;
          const correctSet = getCorrectIndices(q);

          return (
            <article
              key={q.id ?? `draft-${idx}`}
              className="bg-white border border-slate-200 rounded-xl p-6"
            >
              {isEditing ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      Editing Question {idx + 1}
                    </h2>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 px-2 py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>

                  {editError && (
                    <div
                      role="alert"
                      aria-live="polite"
                      className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                    >
                      {editError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor={`edit-stem-${idx}`}
                      className="block text-sm font-medium text-slate-800 mb-1"
                    >
                      Question prompt
                    </label>
                    <textarea
                      id={`edit-stem-${idx}`}
                      rows={2}
                      value={editStem}
                      onChange={(e) => setEditStem(e.target.value)}
                      className="w-full px-3.5 py-2 text-base text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                  </div>

                  <fieldset className="space-y-2.5">
                    <legend className="text-sm font-medium text-slate-800 mb-1">
                      Options (check one or more correct answers)
                    </legend>
                    {OPTION_LETTERS.map((letter, optIdx) => (
                      <div key={letter} className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id={`edit-correct-${idx}-${optIdx}`}
                          checked={editCorrectIndices.includes(optIdx)}
                          onChange={() => toggleEditCorrect(optIdx)}
                          aria-label={`Mark option ${letter} as correct`}
                          className="w-4 h-4 text-blue-600 rounded focus:ring-blue-600 shrink-0"
                        />
                        <span className="text-sm font-mono font-semibold text-slate-500 w-5 shrink-0">
                          {letter}
                        </span>
                        <input
                          type="text"
                          value={editOptions[optIdx]}
                          onChange={(e) => {
                            const next = [...editOptions] as [string, string, string, string];
                            next[optIdx] = e.target.value;
                            setEditOptions(next);
                          }}
                          aria-label={`Option ${letter} text`}
                          className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        />
                      </div>
                    ))}
                  </fieldset>

                  <div>
                    <label
                      htmlFor={`edit-explanation-${idx}`}
                      className="block text-sm font-medium text-slate-800 mb-1"
                    >
                      Explanation
                    </label>
                    <textarea
                      id={`edit-explanation-${idx}`}
                      rows={2}
                      value={editExplanation}
                      onChange={(e) => setEditExplanation(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveEdit(idx)}
                      disabled={savingEdit}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      {savingEdit ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                        <span className="font-mono text-slate-500 mr-2 tabular-nums">
                          {idx + 1}.
                        </span>
                        {q.stem}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        {correctSet.length > 1
                          ? 'Multiple correct answers (select all that apply)'
                          : 'Single correct answer'}
                      </p>
                    </div>

                    {canManageQuiz && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditing(idx)}
                          aria-label={`Edit question ${idx + 1}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteQuestion(idx)}
                          disabled={questions.length <= 1}
                          aria-label={`Delete question ${idx + 1}`}
                          title={
                            questions.length <= 1
                              ? 'A quiz must have at least 1 question'
                              : 'Delete question'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>

                  <ul className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isRight = showAnswerKey && correctSet.includes(optIdx);
                      return (
                        <li
                          key={optIdx}
                          className={`flex items-start justify-between gap-2.5 px-4 py-2.5 rounded-lg border text-sm ${
                            isRight
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="font-mono font-semibold text-xs mt-0.5 shrink-0">
                              {OPTION_LETTERS[optIdx]}.
                            </span>
                            <span>{opt}</span>
                          </div>
                          {isRight && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Correct
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {showAnswerKey && (
                    <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                      <span className="font-semibold text-slate-900">Explanation: </span>
                      {q.explanation}
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}

        {canManageQuiz && onAddQuestion && questions.length < MAX_MANUAL_MOCK_QUESTIONS && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            {addingOpen ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Add Question {questions.length + 1}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingOpen(false);
                      setAddError(null);
                    }}
                    className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 px-2 py-1 rounded"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    Cancel
                  </button>
                </div>

                {addError && (
                  <div
                    role="alert"
                    className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                  >
                    {addError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="add-q-stem"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Question prompt
                  </label>
                  <textarea
                    id="add-q-stem"
                    rows={2}
                    value={newStem}
                    onChange={(e) => setNewStem(e.target.value)}
                    placeholder="Write the new question..."
                    className="w-full px-3.5 py-2 text-base text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>

                <fieldset className="space-y-2.5">
                  <legend className="text-sm font-medium text-slate-800 mb-1">
                    Options (check one or more correct answers)
                  </legend>
                  {OPTION_LETTERS.map((letter, optIdx) => (
                    <div key={letter} className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        id={`add-correct-${optIdx}`}
                        checked={newCorrectIndices.includes(optIdx)}
                        onChange={() => toggleNewCorrect(optIdx)}
                        aria-label={`Mark option ${letter} as correct`}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-600 shrink-0"
                      />
                      <span className="text-sm font-mono font-semibold text-slate-500 w-5 shrink-0">
                        {letter}
                      </span>
                      <input
                        type="text"
                        value={newOptions[optIdx]}
                        onChange={(e) => {
                          const next = [...newOptions] as [string, string, string, string];
                          next[optIdx] = e.target.value;
                          setNewOptions(next);
                        }}
                        placeholder={`Option ${letter}`}
                        aria-label={`New option ${letter} text`}
                        className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      />
                    </div>
                  ))}
                </fieldset>

                <div>
                  <label
                    htmlFor="add-q-exp"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Explanation (optional)
                  </label>
                  <textarea
                    id="add-q-exp"
                    rows={2}
                    value={newExplanation}
                    onChange={(e) => setNewExplanation(e.target.value)}
                    placeholder="Explain the right answer..."
                    className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingOpen(false);
                      setAddError(null);
                    }}
                    className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveNewQuestion()}
                    disabled={savingAdd}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    {savingAdd ? 'Adding...' : 'Save Question'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingIndex(null);
                  setAddingOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Question to This Quiz
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
