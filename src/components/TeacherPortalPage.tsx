import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  Eye,
  Globe,
  Link2,
  Lock,
  Megaphone,
  Play,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ANNOUNCEMENT_CATEGORIES,
  EXAM_CATEGORIES,
  formatMarkingSchemeLabel,
  getQuizMarking,
  roundMarks,
  type AnnouncementCategory,
  type GeneratedQuestionDraft,
  type Quiz,
  type QuizSummary,
  type TeacherAnnouncement,
  type UserRole,
} from '../shared/types.ts';
import {
  MAX_ANNOUNCEMENT_MESSAGE_LENGTH,
  MAX_ANNOUNCEMENT_TITLE_LENGTH,
  MAX_MARKS_VALUE,
  MAX_TOPIC_LENGTH,
} from '../shared/validation.ts';
import { ConfirmModal } from './ConfirmModal.tsx';
import { ManualMockBuilder } from './ManualMockBuilder.tsx';

interface TeacherPortalPageProps {
  quizzes: QuizSummary[];
  announcements: TeacherAnnouncement[];
  loadingAnnouncements: boolean;
  userRole: UserRole;
  isSignedIn: boolean;
  loadingQuizzes: boolean;
  quizzesError: string | null;
  isSavingManual: boolean;
  justSavedQuiz: Quiz | null;
  onDismissJustSaved: () => void;
  onRetryQuizzes: () => void;
  onCreateAnnouncement: (input: {
    title: string;
    message: string;
    category: AnnouncementCategory;
    quizId?: string;
  }) => Promise<boolean>;
  onDeleteAnnouncement: (announcementId: string) => Promise<void>;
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
  onUpdateQuizSettings: (
    quizId: string,
    patch: {
      topic: string;
      exam_category: string;
      time_limit_minutes: number;
      marks_per_question: number;
      negative_marks: number;
      is_published: boolean;
    }
  ) => Promise<boolean>;
  onTogglePublish: (quizId: string, nextPublished: boolean) => Promise<void>;
  onReviewQuiz: (quizId: string) => void;
  onTakeQuiz: (quizId: string) => void;
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onCopyStudentLink: (quizId: string, topic: string) => void;
  onOpenStudentHub: () => void;
  onOpenTeacherSignIn?: () => void;
}

export function TeacherPortalPage({
  quizzes,
  announcements,
  loadingAnnouncements,
  userRole,
  isSignedIn,
  loadingQuizzes,
  quizzesError,
  isSavingManual,
  justSavedQuiz,
  onDismissJustSaved,
  onRetryQuizzes,
  onCreateAnnouncement,
  onDeleteAnnouncement,
  onSaveManualMockTest,
  onUpdateQuizSettings,
  onTogglePublish,
  onReviewQuiz,
  onTakeQuiz,
  onDeleteQuiz,
  onCopyStudentLink,
  onOpenStudentHub,
  onOpenTeacherSignIn,
}: TeacherPortalPageProps) {
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editCategory, setEditCategory] = useState('General');
  const [editTimer, setEditTimer] = useState(15);
  const [editMarksPositive, setEditMarksPositive] = useState(1);
  const [editNegativeMarks, setEditNegativeMarks] = useState(0);
  const [editPublished, setEditPublished] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quizToDelete, setQuizToDelete] = useState<QuizSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<AnnouncementCategory>('Exam Info');
  const [noticeQuizId, setNoticeQuizId] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [postingNotice, setPostingNotice] = useState(false);
  const [deletingNoticeId, setDeletingNoticeId] = useState<string | null>(null);

  const publishedTeacherTests = quizzes.filter((q) => Boolean(q.is_published));

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = noticeTitle.trim();
    const trimmedMessage = noticeMessage.trim();
    if (!trimmedTitle) {
      setNoticeError('Please enter a notification title.');
      return;
    }
    if (!trimmedMessage) {
      setNoticeError('Please enter the message or exam details for students.');
      return;
    }

    setPostingNotice(true);
    setNoticeError(null);
    const ok = await onCreateAnnouncement({
      title: trimmedTitle,
      message: trimmedMessage,
      category: noticeCategory,
      quizId: noticeQuizId || undefined,
    });
    setPostingNotice(false);
    if (ok) {
      setNoticeTitle('');
      setNoticeMessage('');
      setNoticeQuizId('');
    }
  };

  const handleRemoveAnnouncement = async (announcementId: string) => {
    setDeletingNoticeId(announcementId);
    await onDeleteAnnouncement(announcementId);
    setDeletingNoticeId(null);
  };

  const startEditSettings = (quiz: QuizSummary) => {
    const { marksPerQuestion, negativeMarks } = getQuizMarking(quiz);
    setEditingQuizId(quiz.id);
    setEditTopic(quiz.topic);
    setEditCategory(quiz.exam_category || 'General');
    setEditTimer(quiz.time_limit_minutes ?? 0);
    setEditMarksPositive(marksPerQuestion);
    setEditNegativeMarks(negativeMarks);
    setEditPublished(Boolean(quiz.is_published));
    setEditError(null);
  };

  const handleSaveSettings = async (quizId: string) => {
    const trimmed = editTopic.trim();
    if (!trimmed) {
      setEditError('Please enter a test title.');
      return;
    }
    if (!Number.isFinite(editMarksPositive) || editMarksPositive <= 0 || editMarksPositive > MAX_MARKS_VALUE) {
      setEditError(`Marks per right answer must be between 0.25 and ${MAX_MARKS_VALUE}.`);
      return;
    }
    if (!Number.isFinite(editNegativeMarks) || editNegativeMarks < 0 || editNegativeMarks > MAX_MARKS_VALUE) {
      setEditError(`Negative marking must be between 0 and ${MAX_MARKS_VALUE}.`);
      return;
    }
    setSavingSettings(true);
    setEditError(null);
    const ok = await onUpdateQuizSettings(quizId, {
      topic: trimmed,
      exam_category: editCategory,
      time_limit_minutes: Math.max(0, Math.min(180, Math.round(editTimer))),
      marks_per_question: roundMarks(editMarksPositive),
      negative_marks: roundMarks(editNegativeMarks),
      is_published: editPublished,
    });
    setSavingSettings(false);
    if (ok) {
      setEditingQuizId(null);
    }
  };

  const handleToggle = async (quiz: QuizSummary) => {
    setPublishingId(quiz.id);
    await onTogglePublish(quiz.id, !quiz.is_published);
    setPublishingId(null);
  };

  const handleCopy = (quizId: string, topic: string) => {
    onCopyStudentLink(quizId, topic);
    setCopiedId(quizId);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === quizId ? null : curr));
    }, 2000);
  };

  const handleConfirmDelete = async () => {
    if (!quizToDelete) return;
    setDeleting(true);
    await onDeleteQuiz(quizToDelete.id);
    setDeleting(false);
    setQuizToDelete(null);
  };

  if (userRole !== 'teacher') {
    return (
      <section aria-labelledby="teacher-restricted-heading" className="max-w-xl mx-auto py-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 id="teacher-restricted-heading" className="text-2xl font-bold text-slate-900">
            Teacher Portal — Access Restricted
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Students cannot access the Teacher Portal. Only authorized teachers can create,
            configure timers/negative marking, or publish tests for students.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenStudentHub}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
            >
              Back to Mock Tests
            </button>
            {onOpenTeacherSignIn && !isSignedIn && (
              <button
                type="button"
                onClick={onOpenTeacherSignIn}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
              >
                Teacher Sign In
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="teacher-portal-heading" className="max-w-5xl mx-auto space-y-10">
      <div>
        <h1
          id="teacher-portal-heading"
          className="text-3xl font-bold tracking-tight text-slate-900 mb-2 text-balance"
        >
          Teacher Portal — Set Tests for Students
        </h1>
        <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
          Create timed tests with custom questions and options A–D, control single or multiple correct
          answers, and publish directly for competition-prep students with zero API key needed.
        </p>
      </div>

      {justSavedQuiz && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-sm font-bold text-emerald-950">
              {justSavedQuiz.is_published
                ? 'Test published for students!'
                : 'Test saved as a private draft.'}
            </p>
            <p className="text-xs text-emerald-800">
              {justSavedQuiz.topic} · {justSavedQuiz.exam_category || 'General'} ·{' '}
              <span className="font-mono tabular-nums">
                {justSavedQuiz.question_count}{' '}
                {justSavedQuiz.question_count === 1 ? 'question' : 'questions'}
              </span>{' '}
              ·{' '}
              <span className="font-mono tabular-nums">
                {justSavedQuiz.time_limit_minutes && justSavedQuiz.time_limit_minutes > 0
                  ? `${justSavedQuiz.time_limit_minutes} min timed`
                  : 'Untimed'}
              </span>{' '}
              ·{' '}
              <span className="font-mono tabular-nums">
                {formatMarkingSchemeLabel(justSavedQuiz)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {justSavedQuiz.is_published && (
              <button
                type="button"
                onClick={() => handleCopy(justSavedQuiz.id, justSavedQuiz.topic)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-950 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
              >
                {copiedId === justSavedQuiz.id ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {copiedId === justSavedQuiz.id ? 'Link copied' : 'Copy Student Link'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onReviewQuiz(justSavedQuiz.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Review Questions
            </button>
            {justSavedQuiz.is_published && (
              <button
                type="button"
                onClick={onOpenStudentHub}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap"
              >
                Open Mock Tests Hub
              </button>
            )}
            <button
              type="button"
              onClick={onDismissJustSaved}
              aria-label="Dismiss notification"
              className="p-1.5 text-emerald-800 hover:text-emerald-950 rounded"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Builder */}
      <ManualMockBuilder
        userRole={userRole}
        isSignedIn={isSignedIn}
        isSaving={isSavingManual}
        onSaveMockTest={onSaveManualMockTest}
      />

      {/* Managed Tests Section */}
      <div className="pt-8 border-t border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Tests You Set for Students</h2>
            <p className="text-sm text-slate-600 mt-1">
              Update timer durations, edit questions, publish or unpublish, or copy a direct student
              test link.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {quizzes.length} {quizzes.length === 1 ? 'test' : 'tests'} created
          </span>
        </div>

        {quizzesError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-red-800">{quizzesError}</p>
            </div>
            <button
              type="button"
              onClick={onRetryQuizzes}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-100 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {loadingQuizzes ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-label="Loading tests">
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-4"
              >
                <div className="h-5 bg-slate-200 rounded w-2/3" />
                <div className="h-4 bg-slate-100 rounded w-1/2" />
                <div className="h-9 bg-slate-200 rounded w-32" />
              </div>
            ))}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-base font-semibold text-slate-900 mb-1">No tests created yet</p>
            <p className="text-sm text-slate-600">
              Use the builder above (or click &ldquo;Prefill Sample Test&rdquo;) to set your first
              timed test for students.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {quizzes.map((quiz) => {
              const isPublished = Boolean(quiz.is_published);
              const isEditingSettings = editingQuizId === quiz.id;
              const isToggling = publishingId === quiz.id;
              const timerLabel =
                quiz.time_limit_minutes && quiz.time_limit_minutes > 0
                  ? `${quiz.time_limit_minutes} min timed`
                  : 'Untimed';

              return (
                <article
                  key={quiz.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
                >
                  {isEditingSettings ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">Edit Test Settings</h3>
                        <button
                          type="button"
                          onClick={() => setEditingQuizId(null)}
                          className="text-xs text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancel
                        </button>
                      </div>

                      {editError && (
                        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                          {editError}
                        </p>
                      )}

                      <div>
                        <label
                          htmlFor={`edit-topic-${quiz.id}`}
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Test Title
                        </label>
                        <input
                          id={`edit-topic-${quiz.id}`}
                          type="text"
                          maxLength={MAX_TOPIC_LENGTH}
                          value={editTopic}
                          onChange={(e) => setEditTopic(e.target.value)}
                          className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor={`edit-cat-${quiz.id}`}
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Exam / Subject
                          </label>
                          <select
                            id={`edit-cat-${quiz.id}`}
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
                            htmlFor={`edit-timer-${quiz.id}`}
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Timer (minutes, 0 = untimed)
                          </label>
                          <input
                            id={`edit-timer-${quiz.id}`}
                            type="number"
                            min={0}
                            max={180}
                            value={editTimer}
                            onChange={(e) =>
                              setEditTimer(
                                Math.max(0, Math.min(180, Math.round(Number(e.target.value) || 0)))
                              )
                            }
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor={`edit-marks-${quiz.id}`}
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Marks / Right Answer
                          </label>
                          <input
                            id={`edit-marks-${quiz.id}`}
                            type="number"
                            min={0.25}
                            max={MAX_MARKS_VALUE}
                            step={0.5}
                            value={editMarksPositive}
                            onChange={(e) => setEditMarksPositive(Number(e.target.value) || 1)}
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-neg-${quiz.id}`}
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Negative / Wrong (0 = none)
                          </label>
                          <input
                            id={`edit-neg-${quiz.id}`}
                            type="number"
                            min={0}
                            max={MAX_MARKS_VALUE}
                            step={0.05}
                            value={editNegativeMarks}
                            onChange={(e) =>
                              setEditNegativeMarks(
                                Math.max(0, Math.min(MAX_MARKS_VALUE, Number(e.target.value) || 0))
                              )
                            }
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          />
                        </div>
                      </div>

                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPublished}
                          onChange={(e) => setEditPublished(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                        />
                        Published for students in Mock Tests Hub
                      </label>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingQuizId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingSettings}
                          onClick={() => void handleSaveSettings(quiz.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          {savingSettings ? 'Saving...' : 'Save Settings'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">{quiz.topic}</h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="font-semibold text-blue-700">
                            {quiz.exam_category || 'General'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {quiz.question_count}{' '}
                            {quiz.question_count === 1 ? 'question' : 'questions'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{timerLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatMarkingSchemeLabel(quiz)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              isPublished ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                            }
                          >
                            {isPublished ? 'Published to Students' : 'Draft'}
                          </span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditSettings(quiz)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                            Settings &amp; Timer
                          </button>

                          <button
                            type="button"
                            onClick={() => onReviewQuiz(quiz.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Questions
                          </button>

                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => void handleToggle(quiz)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap disabled:opacity-50 ${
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

                          {isPublished && (
                            <button
                              type="button"
                              onClick={() => handleCopy(quiz.id, quiz.topic)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap"
                            >
                              {copiedId === quiz.id ? (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              {copiedId === quiz.id ? 'Copied' : 'Student Link'}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onTakeQuiz(quiz.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuizToDelete(quiz)}
                            aria-label={`Delete test ${quiz.topic}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Student Notifications & Announcements Section */}
      <div className="pt-8 border-t border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Send Student Notifications &amp; Exam Info
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Published mock tests notify students automatically. Use this notice board to post
              exam schedules, syllabus updates, marking rules, or study reminders.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {announcements.length} {announcements.length === 1 ? 'notice' : 'notices'} active
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handlePostAnnouncement(e)}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Megaphone className="w-4 h-4 text-blue-600" aria-hidden="true" />
              New Student Announcement
            </div>

            {noticeError && (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {noticeError}
              </p>
            )}

            <div>
              <label
                htmlFor="teacher-notice-title"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Notification Headline
              </label>
              <input
                id="teacher-notice-title"
                type="text"
                maxLength={MAX_ANNOUNCEMENT_TITLE_LENGTH}
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="e.g., Sunday JEE Full Syllabus Mock at 10 AM"
                className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="teacher-notice-category"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Category
                </label>
                <select
                  id="teacher-notice-category"
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value as AnnouncementCategory)}
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="teacher-notice-quiz"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Link Mock Test (optional)
                </label>
                <select
                  id="teacher-notice-quiz"
                  value={noticeQuizId}
                  onChange={(e) => setNoticeQuizId(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <option value="">None (information only)</option>
                  {publishedTeacherTests.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.topic}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="teacher-notice-message"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Message for Students
              </label>
              <textarea
                id="teacher-notice-message"
                rows={4}
                maxLength={MAX_ANNOUNCEMENT_MESSAGE_LENGTH}
                value={noticeMessage}
                onChange={(e) => setNoticeMessage(e.target.value)}
                placeholder="Share test instructions, negative marking details, syllabus focus, or exam date reminders..."
                className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={postingNotice}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {postingNotice ? 'Sending...' : 'Send Notification to Students'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            <div className="px-5 py-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">Posted Notices</h3>
              <span className="text-xs text-slate-500">Visible in student bell menu</span>
            </div>

            {loadingAnnouncements && announcements.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">Loading posted notices...</div>
            ) : announcements.length === 0 ? (
              <div className="p-6 text-center space-y-1">
                <p className="text-sm font-semibold text-slate-800">No custom notices posted</p>
                <p className="text-xs text-slate-500">
                  Post an exam schedule or announcement on the left to alert students.
                </p>
              </div>
            ) : (
              announcements.map((ann) => (
                <div key={ann.id} className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{ann.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{ann.author_name}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {new Date(ann.created_at).toLocaleDateString()}
                        </span>
                      </p>
                      <h4 className="text-sm font-semibold text-slate-900">{ann.title}</h4>
                    </div>

                    <button
                      type="button"
                      disabled={deletingNoticeId === ann.id}
                      onClick={() => void handleRemoveAnnouncement(ann.id)}
                      aria-label={`Delete notification ${ann.title}`}
                      className="p-1.5 text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {ann.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(quizToDelete)}
        title="Delete this test?"
        description={`Are you sure you want to delete "${quizToDelete?.topic ?? ''}"? All questions and your own attempts on it will be removed.`}
        confirmLabel="Delete test"
        variant="danger"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setQuizToDelete(null)}
      />
    </section>
  );
}
