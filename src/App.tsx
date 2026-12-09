import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { CheckCircle2, LogIn, LogOut, X } from 'lucide-react';
import { type CreateBuilderTab, CreateQuizPage } from './components/CreateQuizPage.tsx';
import { DevTestsModal } from './components/DevTestsModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { MockTestsHubPage } from './components/MockTestsHubPage.tsx';
import { MyQuizzesPage } from './components/MyQuizzesPage.tsx';
import { NotificationsMenu } from './components/NotificationsMenu.tsx';
import { ProgressPage } from './components/ProgressPage.tsx';
import { QuestionReviewPage, type ReviewQuestionItem } from './components/QuestionReviewPage.tsx';
import { ResultsPage } from './components/ResultsPage.tsx';
import { SignUpModal } from './components/SignUpModal.tsx';
import { type StudentExamMockConfig } from './components/StudentExamMockGenerator.tsx';
import { TakeQuizPage } from './components/TakeQuizPage.tsx';
import { TeacherPortalPage } from './components/TeacherPortalPage.tsx';
import { auth, googleProvider, testFirestoreConnection } from './services/firebase.ts';
import {
  addQuestion,
  createAnnouncement,
  createCustomMockQuiz,
  createQuiz,
  deleteAnnouncement,
  deleteQuestion,
  deleteQuiz,
  generateQuiz,
  generateStudentExamMock,
  getAnnouncements,
  getAttemptResults,
  getPublishedQuizzes,
  getQuiz,
  getQuizAttempts,
  getQuizzes,
  getStudentProgress,
  loadSampleCompetitionMocks,
  loadSampleData,
  setQuizPublished,
  startAttempt,
  submitAttempt,
  updateQuestion,
  updateQuizSettings,
} from './services/quizService.ts';
import { firestoreAdapter } from './services/storage/firestoreAdapter.ts';
import { defaultLocalStorageAdapter } from './services/storage/localStorageAdapter.ts';
import {
  fetchUserRole,
  getCachedUserRole,
  isBootstrappedTeacherEmail,
  registerOrFetchUserRole,
} from './services/userProfileService.ts';
import {
  formatMarkingSchemeLabel,
  type AnnouncementCategory,
  type AppUser,
  type Attempt,
  type AttemptResults,
  type GeneratedQuestionDraft,
  type QuestionStyle,
  type Quiz,
  type QuizSummary,
  type QuizWithQuestions,
  type SourceMode,
  type StudentNotificationItem,
  type StudentProgressSummary,
  type TeacherAnnouncement,
  type UserRole,
} from './shared/types.ts';

type AppView =
  | 'mocks'
  | 'teacher'
  | 'create'
  | 'review'
  | 'take'
  | 'results'
  | 'library'
  | 'progress';

const LOCAL_GUEST_KEY = 'smart_quiz_local_user_id';
const LOCAL_MOCKS_SEEDED_KEY = 'smart_quiz_local_mocks_seeded_v1';

function getOrCreateLocalGuestId(): string {
  if (typeof window !== 'undefined' && window.localStorage) {
    const existing = window.localStorage.getItem(LOCAL_GUEST_KEY);
    if (existing) return existing;
    const created = `local_student_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(LOCAL_GUEST_KEY, created);
    return created;
  }
  return 'local_student_default';
}

export default function App() {
  // Navigation & mode state
  const [view, setView] = useState<AppView>('mocks');
  const [createTab, setCreateTab] = useState<CreateBuilderTab>('notes');
  const [mockMode, setMockMode] = useState<boolean>(true);
  const [geminiAvailable, setGeminiAvailable] = useState<boolean>(false);
  const [devModalOpen, setDevModalOpen] = useState<boolean>(false);

  // Auth & workspace role state (teacherSessionToken is held strictly in React state memory)
  const [authUser, setAuthUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [teacherSessionToken, setTeacherSessionToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [signingInRole, setSigningInRole] = useState<UserRole | null>(null);
  const [signUpPromptOpen, setSignUpPromptOpen] = useState<boolean>(false);
  const [signUpFocus, setSignUpFocus] = useState<'student' | 'teacher'>('student');
  const [authModalError, setAuthModalError] = useState<string | null>(null);
  const [isSwitchingRole, setIsSwitchingRole] = useState<boolean>(false);
  const selectedRoleForSignInRef = useRef<UserRole | null>(null);
  const [localGuestId] = useState<string>(() => getOrCreateLocalGuestId());

  const activeUserId = authUser ? authUser.uid : localGuestId;
  const activeRole: UserRole = authUser
    ? authUser.role
    : teacherSessionToken
    ? 'teacher'
    : 'student';
  const canSwitchAuthRole = Boolean(authUser && isBootstrappedTeacherEmail(authUser.email));
  const storageAdapter = useMemo(
    () => (authUser ? firestoreAdapter : defaultLocalStorageAdapter),
    [authUser]
  );

  // Create Quiz form state (Notes-to-Quiz + shared settings)
  const [draftTopic, setDraftTopic] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftCount, setDraftCount] = useState(5);
  const [draftQuestionStyle, setDraftQuestionStyle] = useState<QuestionStyle>('mixed');
  const [draftExamCategory, setDraftExamCategory] = useState<string>('General');
  const [draftTimeLimit, setDraftTimeLimit] = useState<number>(15);
  const [draftMarksPerQuestion, setDraftMarksPerQuestion] = useState<number>(1);
  const [draftNegativeMarks, setDraftNegativeMarks] = useState<number>(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingManualMock, setIsSavingManualMock] = useState(false);
  const [justSavedTeacherQuiz, setJustSavedTeacherQuiz] = useState<Quiz | null>(null);
  const [pendingSharedTestId, setPendingSharedTestId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('test');
  });
  const handledDeepLinkKeyRef = useRef<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);

  // Question Review state (either unsaved draft or saved quiz)
  const [reviewSourceMode, setReviewSourceMode] = useState<SourceMode>('mock');
  const [reviewDraftQuestions, setReviewDraftQuestions] = useState<ReviewQuestionItem[]>([]);
  const [savedReviewQuiz, setSavedReviewQuiz] = useState<QuizWithQuestions | null>(null);
  const [draftOrigin, setDraftOrigin] = useState<'notes' | 'exam_mock'>('notes');
  const [lastExamMockConfig, setLastExamMockConfig] = useState<StudentExamMockConfig | null>(null);
  const [isSavingAndStarting, setIsSavingAndStarting] = useState(false);

  // Take Quiz state
  const [activeQuizBundle, setActiveQuizBundle] = useState<QuizWithQuestions | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<Attempt | null>(null);
  const [isSubmittingAttempt, setIsSubmittingAttempt] = useState(false);

  // Results state
  const [activeResults, setActiveResults] = useState<AttemptResults | null>(null);
  const [pastAttempts, setPastAttempts] = useState<Attempt[]>([]);
  const [lastCompletionSeconds, setLastCompletionSeconds] = useState<number | null>(null);
  const [lastTimedOut, setLastTimedOut] = useState<boolean>(false);

  // My Quizzes & Published Mock Tests state
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [quizzesError, setQuizzesError] = useState<string | null>(null);

  const [publishedMocks, setPublishedMocks] = useState<QuizSummary[]>([]);
  const [loadingMocks, setLoadingMocks] = useState(false);
  const [mocksError, setMocksError] = useState<string | null>(null);

  // Student notifications & teacher announcements state
  const [announcements, setAnnouncements] = useState<TeacherAnnouncement[]>([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>([]);

  // Student progress analytics state
  const [progressSummary, setProgressSummary] = useState<StudentProgressSummary | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [progressError, setProgressError] = useState<string | null>(null);

  const [seeding, setSeeding] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(`smart_quiz_seen_notifications_${activeUserId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSeenNotificationIds(parsed.filter((x): x is string => typeof x === 'string'));
          return;
        }
      }
    } catch {
      // ignore malformed seen cache
    }
    setSeenNotificationIds([]);
  }, [activeUserId]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    void testFirestoreConnection();

    fetch('/api/health')
      .then((res) => res.json())
      .then((payload: { ok?: boolean; data?: { geminiAvailable?: boolean } }) => {
        if (payload?.data && typeof payload.data.geminiAvailable === 'boolean') {
          setGeminiAvailable(payload.data.geminiAvailable);
          setMockMode(!payload.data.geminiAvailable);
        }
      })
      .catch((err) => {
        console.error('[App] Health check failed:', err);
      });

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const chosenRole = selectedRoleForSignInRef.current;
        const canHoldTeacher = isBootstrappedTeacherEmail(fbUser.email);
        const immediateRole: UserRole =
          chosenRole === 'teacher' && !canHoldTeacher
            ? 'student'
            : chosenRole ??
              (canHoldTeacher ? getCachedUserRole(fbUser.uid) ?? 'teacher' : 'student');

        setAuthUser({
          uid: fbUser.uid,
          displayName:
            fbUser.displayName || fbUser.email || (immediateRole === 'teacher' ? 'Teacher' : 'Student'),
          email: fbUser.email,
          role: immediateRole,
          isGuest: false,
        });
        setAuthReady(true);

        if (!chosenRole) {
          void fetchUserRole(fbUser.uid, fbUser.email)
            .then((resolvedRole) => {
              setAuthUser((prev) =>
                prev && prev.uid === fbUser.uid ? { ...prev, role: resolvedRole } : prev
              );
              if (resolvedRole !== 'teacher') {
                setCreateTab('notes');
                setView((curr) => (curr === 'teacher' ? 'mocks' : curr));
              }
            })
            .catch((err) => {
              console.warn('[App] Could not fetch user profile role:', err);
            });
        }
      } else {
        setAuthUser(null);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const refreshQuizzes = useCallback(async () => {
    setLoadingQuizzes(true);
    setQuizzesError(null);
    const res = await getQuizzes(storageAdapter, activeUserId);
    setLoadingQuizzes(false);
    if (res.ok) {
      setQuizzes(res.data);
    } else {
      setQuizzesError(res.error);
    }
  }, [storageAdapter, activeUserId]);

  const refreshAnnouncements = useCallback(async () => {
    setLoadingAnnouncements(true);
    setNotificationsError(null);
    const res = await getAnnouncements(storageAdapter, activeUserId);
    setLoadingAnnouncements(false);
    if (res.ok) {
      setAnnouncements(res.data);
    } else {
      setNotificationsError(res.error);
    }
  }, [storageAdapter, activeUserId]);

  const refreshPublishedMocks = useCallback(async () => {
    setLoadingMocks(true);
    setMocksError(null);

    if (storageAdapter.kind === 'local' && typeof window !== 'undefined' && window.localStorage) {
      const alreadySeeded = window.localStorage.getItem(LOCAL_MOCKS_SEEDED_KEY);
      if (!alreadySeeded) {
        const existing = await getPublishedQuizzes(storageAdapter, activeUserId);
        if (existing.ok && existing.data.length === 0) {
          await loadSampleCompetitionMocks(storageAdapter, activeUserId, 'Faculty Mock Bank', 'teacher');
        }
        window.localStorage.setItem(LOCAL_MOCKS_SEEDED_KEY, '1');
      }
    }

    const res = await getPublishedQuizzes(storageAdapter, activeUserId);
    setLoadingMocks(false);
    if (res.ok) {
      setPublishedMocks(res.data);
    } else {
      setMocksError(res.error);
    }
  }, [storageAdapter, activeUserId]);

  const refreshProgress = useCallback(async () => {
    setLoadingProgress(true);
    setProgressError(null);
    const res = await getStudentProgress(storageAdapter, activeUserId);
    setLoadingProgress(false);
    if (res.ok) {
      setProgressSummary(res.data);
    } else {
      setProgressError(res.error);
    }
  }, [storageAdapter, activeUserId]);

  const refreshAllNotifications = useCallback(async () => {
    await Promise.all([refreshPublishedMocks(), refreshAnnouncements()]);
  }, [refreshPublishedMocks, refreshAnnouncements]);

  useEffect(() => {
    if (!authReady) return;
    void refreshAllNotifications();
  }, [authReady, refreshAllNotifications]);

  useEffect(() => {
    if (!authReady) return;
    if (view === 'library' || (view === 'teacher' && activeRole === 'teacher')) {
      void refreshQuizzes();
    } else if (view === 'mocks') {
      void refreshPublishedMocks();
    } else if (view === 'progress') {
      void refreshProgress();
    }
  }, [authReady, view, activeRole, refreshQuizzes, refreshPublishedMocks, refreshProgress]);

  const seenIdSet = useMemo(() => new Set(seenNotificationIds), [seenNotificationIds]);

  const studentNotifications = useMemo<StudentNotificationItem[]>(() => {
    const mocksById = new Map(publishedMocks.map((q) => [q.id, q]));

    const noticeItems: StudentNotificationItem[] = announcements.map((ann) => {
      const linkedQuiz = ann.quiz_id ? mocksById.get(ann.quiz_id) : undefined;
      return {
        id: `ann_${ann.id}`,
        kind: 'announcement',
        title: ann.title,
        message: ann.message,
        category: ann.category,
        authorName: ann.author_name,
        createdAt: ann.created_at,
        ...(linkedQuiz ? { quizId: linkedQuiz.id } : ann.quiz_id ? { quizId: ann.quiz_id } : {}),
        ...(linkedQuiz
          ? {
              quizMeta: {
                questionCount: linkedQuiz.question_count,
                timeLimitMinutes: linkedQuiz.time_limit_minutes ?? 0,
                markingLabel: formatMarkingSchemeLabel(linkedQuiz),
                examCategory: linkedQuiz.exam_category || 'General',
              },
            }
          : {}),
      };
    });

    const mockItems: StudentNotificationItem[] = publishedMocks.map((quiz) => ({
      id: `mock_${quiz.id}`,
      kind: 'mock',
      title: `Mock Test Published: ${quiz.topic}`,
      message: quiz.source_text,
      category: quiz.exam_category || 'Mock Test',
      authorName: quiz.author_name || 'Teacher',
      createdAt: quiz.created_at,
      quizId: quiz.id,
      quizMeta: {
        questionCount: quiz.question_count,
        timeLimitMinutes: quiz.time_limit_minutes ?? 0,
        markingLabel: formatMarkingSchemeLabel(quiz),
        examCategory: quiz.exam_category || 'General',
      },
    }));

    return [...noticeItems, ...mockItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [announcements, publishedMocks]);

  const persistSeenIds = useCallback(
    (nextIds: string[]) => {
      setSeenNotificationIds(nextIds);
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          `smart_quiz_seen_notifications_${activeUserId}`,
          JSON.stringify(nextIds.slice(-200))
        );
      }
    },
    [activeUserId]
  );

  const handleMarkNotificationRead = useCallback(
    (notificationId: string) => {
      if (seenIdSet.has(notificationId)) return;
      persistSeenIds([...seenNotificationIds, notificationId]);
    },
    [seenIdSet, seenNotificationIds, persistSeenIds]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    const merged = Array.from(
      new Set([...seenNotificationIds, ...studentNotifications.map((item) => item.id)])
    );
    persistSeenIds(merged);
  }, [seenNotificationIds, studentNotifications, persistSeenIds]);

  useEffect(() => {
    if (!authReady || !pendingSharedTestId) return;
    const key = `${storageAdapter.kind}:${activeUserId}:${pendingSharedTestId}`;
    if (handledDeepLinkKeyRef.current === key) return;
    handledDeepLinkKeyRef.current = key;

    void (async () => {
      const quizRes = await getQuiz(storageAdapter, activeUserId, pendingSharedTestId);
      if (!quizRes.ok) {
        if (authUser) {
          setGlobalError('Could not open that shared test link. Make sure the teacher published it.');
          setPendingSharedTestId(null);
        }
        return;
      }
      const attRes = await startAttempt(storageAdapter, activeUserId, pendingSharedTestId);
      if (!attRes.ok) {
        setGlobalError(attRes.error);
        return;
      }
      setPendingSharedTestId(null);
      setActiveQuizBundle(quizRes.data);
      setActiveAttempt(attRes.data);
      setView('take');
      showToast(`Started test: ${quizRes.data.quiz.topic}`);
    })();
  }, [authReady, pendingSharedTestId, storageAdapter, activeUserId, authUser, showToast]);

  const runGenerate = async () => {
    setIsGenerating(true);
    setGenerateError(null);
    setGlobalError(null);

    const res = await generateQuiz(
      draftNotes,
      draftTopic,
      draftCount,
      mockMode,
      draftQuestionStyle
    );
    setIsGenerating(false);

    if (!res.ok) {
      setGenerateError(res.error);
      return;
    }

    setSavedReviewQuiz(null);
    setDraftOrigin('notes');
    setReviewSourceMode(res.data.sourceMode);
    setReviewDraftQuestions(res.data.questions);
    setView('review');
    showToast(
      res.data.sourceMode === 'mock'
        ? 'Practice quiz built in Mock mode (no API key needed).'
        : 'Quiz generated by Gemini.'
    );
  };

  const handleGenerateStudentExamMock = async (
    config: StudentExamMockConfig,
    action: 'start' | 'preview'
  ) => {
    setIsGenerating(true);
    setGenerateError(null);
    setGlobalError(null);
    setLastExamMockConfig(config);

    const res = await generateStudentExamMock({
      exam: config.exam,
      subject: config.subject,
      topicFocus: config.topicFocus,
      count: config.count,
      difficulty: config.difficulty,
      questionStyle: config.questionStyle,
      mockMode,
    });

    if (!res.ok) {
      setIsGenerating(false);
      setGenerateError(res.error);
      return;
    }

    const baseTitle = config.topicFocus
      ? `${config.exam} ${config.subject}: ${config.topicFocus}`
      : `${config.exam} ${config.subject} (${config.difficulty})`;
    const title = baseTitle.slice(0, 80);

    if (action === 'preview') {
      setIsGenerating(false);
      setDraftOrigin('exam_mock');
      setDraftTopic(title);
      setDraftNotes(res.data.blueprintSummary);
      setDraftExamCategory(config.exam);
      setDraftTimeLimit(config.timeLimitMinutes);
      setDraftMarksPerQuestion(config.marksPerQuestion);
      setDraftNegativeMarks(config.negativeMarks);
      setSavedReviewQuiz(null);
      setReviewSourceMode(res.data.sourceMode);
      setReviewDraftQuestions(res.data.questions);
      setView('review');
      showToast(
        res.data.sourceMode === 'mock'
          ? `Prepared ${res.data.questions.length} PYQ-based mock questions (${res.data.pyqCount} PYQ).`
          : `Generated ${res.data.questions.length} mock questions (${res.data.pyqCount} PYQ + ${res.data.aiCount} AI).`
      );
      return;
    }

    const createRes = await createCustomMockQuiz(storageAdapter, activeUserId, {
      topic: title,
      exam_category: config.exam,
      time_limit_minutes: config.timeLimitMinutes,
      marks_per_question: config.marksPerQuestion,
      negative_marks: config.negativeMarks,
      instructions: res.data.blueprintSummary,
      source_mode: res.data.sourceMode,
      is_published: false,
      author_name: authUser?.displayName || 'Student',
      author_role: 'student',
      questions: res.data.questions,
    });

    if (!createRes.ok) {
      setIsGenerating(false);
      setGenerateError(createRes.error);
      return;
    }

    const bundle = createRes.data;
    const attRes = await startAttempt(storageAdapter, activeUserId, bundle.quiz.id);
    setIsGenerating(false);

    if (!attRes.ok) {
      setGlobalError(attRes.error);
      return;
    }

    setActiveQuizBundle(bundle);
    setActiveAttempt(attRes.data);
    setView('take');
    void refreshQuizzes();
    showToast(
      res.data.sourceMode === 'mock'
        ? `Mock test ready (${res.data.pyqCount} PYQ + ${res.data.aiCount} practice)!`
        : `Mock test generated (${res.data.pyqCount} PYQ + ${res.data.aiCount} AI)!`
    );
  };

  const handleSignIn = async (role: UserRole) => {
    if (isSigningIn) return;
    setGlobalError(null);
    setAuthModalError(null);
    setIsSigningIn(true);
    setSigningInRole(role);
    selectedRoleForSignInRef.current = role;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await cred.user.getIdToken();
      const roleResult = await registerOrFetchUserRole(
        cred.user.uid,
        cred.user.email,
        role
      );
      const effectiveRole = roleResult.role;
      setTeacherSessionToken(null);
      setAuthUser({
        uid: cred.user.uid,
        displayName:
          cred.user.displayName || cred.user.email || (effectiveRole === 'teacher' ? 'Teacher' : 'Student'),
        email: cred.user.email,
        role: effectiveRole,
        isGuest: false,
      });
      setSignUpPromptOpen(false);
      if (effectiveRole === 'teacher') {
        setCreateTab('manual');
      } else {
        setCreateTab('notes');
        if (view === 'teacher') {
          setView('mocks');
        }
      }
      if (roleResult.deniedTeacherUpgrade) {
        setGlobalError(
          'Students cannot access the Teacher Portal. Signed in with your Student account.'
        );
      } else {
        const roleLabel = effectiveRole === 'teacher' ? 'Teacher' : 'Student';
        showToast(
          `Signed in as ${cred.user.displayName || cred.user.email || roleLabel} (${roleLabel})`
        );
      }
    } catch (err) {
      selectedRoleForSignInRef.current = null;
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setSignUpPromptOpen(false);
        showToast('Sign-in cancelled.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        setGlobalError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.'
        );
        return;
      }
      console.warn('[App.handleSignIn] Auth issue:', code || err);
      setGlobalError('Could not complete Google sign-in right now. Please try again.');
    } finally {
      selectedRoleForSignInRef.current = null;
      setIsSigningIn(false);
      setSigningInRole(null);
    }
  };

  const handleUnlockTeacherOffline = (token: string) => {
    setTeacherSessionToken(token);
    setSignUpPromptOpen(false);
    setAuthModalError(null);
    setCreateTab('manual');
    setView('teacher');
    showToast('Teacher Portal unlocked for this session.');
  };

  const handleExitOfflineTeacher = () => {
    setTeacherSessionToken(null);
    setCreateTab('notes');
    if (view === 'teacher') {
      setView('mocks');
    }
    showToast('Exited Teacher Portal. Returned to Student Prep.');
  };

  const handleSwitchRole = async (nextRole: UserRole) => {
    if (!authUser || !isBootstrappedTeacherEmail(authUser.email)) return;
    if (activeRole === nextRole || isSwitchingRole) return;
    setGlobalError(null);

    setIsSwitchingRole(true);
    try {
      const roleResult = await registerOrFetchUserRole(authUser.uid, authUser.email, nextRole);
      setAuthUser((prev) => (prev ? { ...prev, role: roleResult.role } : prev));
      if (roleResult.role === 'teacher') {
        setCreateTab('manual');
      } else {
        setCreateTab('notes');
        if (view === 'teacher') {
          setView('mocks');
        }
      }
      showToast(`Switched to ${roleResult.role === 'teacher' ? 'Teacher Portal' : 'Student Prep'}.`);
    } catch (err) {
      console.warn('[App.handleSwitchRole]', err);
      setGlobalError('Could not update account type right now. Please try again.');
    } finally {
      setIsSwitchingRole(false);
    }
  };

  const handleSignOut = async () => {
    setGlobalError(null);
    try {
      await signOut(auth);
      setTeacherSessionToken(null);
      setCreateTab('notes');
      setSavedReviewQuiz(null);
      setActiveQuizBundle(null);
      setActiveAttempt(null);
      setActiveResults(null);
      setView('mocks');
      showToast('Signed out.');
    } catch (err) {
      console.error('[App.handleSignOut]', err);
      setGlobalError('Could not sign out right now.');
    }
  };

  const handleGenerate = async () => {
    await runGenerate();
  };

  const handleSaveManualMockTest = async (payload: {
    topic: string;
    exam_category: string;
    time_limit_minutes: number;
    marks_per_question: number;
    negative_marks: number;
    instructions: string;
    is_published: boolean;
    questions: GeneratedQuestionDraft[];
    startImmediately: boolean;
  }): Promise<boolean> => {
    setIsSavingManualMock(true);
    setGlobalError(null);

    const effectivePublished = activeRole === 'teacher' ? payload.is_published : false;

    const createRes = await createCustomMockQuiz(storageAdapter, activeUserId, {
      topic: payload.topic,
      exam_category: payload.exam_category,
      time_limit_minutes: payload.time_limit_minutes,
      marks_per_question: payload.marks_per_question,
      negative_marks: payload.negative_marks,
      instructions: payload.instructions,
      is_published: effectivePublished,
      author_name: authUser?.displayName || (activeRole === 'teacher' ? 'Teacher' : 'Student'),
      author_role: activeRole,
      questions: payload.questions,
    });

    if (!createRes.ok) {
      setIsSavingManualMock(false);
      setGlobalError(createRes.error);
      return false;
    }

    const bundle = createRes.data;

    if (payload.startImmediately) {
      const attRes = await startAttempt(storageAdapter, activeUserId, bundle.quiz.id);
      setIsSavingManualMock(false);
      if (!attRes.ok) {
        setGlobalError(attRes.error);
        return false;
      }
      setActiveQuizBundle(bundle);
      setActiveAttempt(attRes.data);
      setView('take');
      showToast('Test saved and started!');
      return true;
    }

    setIsSavingManualMock(false);
    if (activeRole === 'teacher') {
      setJustSavedTeacherQuiz(bundle.quiz);
    }
    await Promise.all([refreshQuizzes(), refreshPublishedMocks()]);

    if (view !== 'teacher') {
      if (effectivePublished) {
        setView('mocks');
      } else {
        setView('library');
      }
    }

    showToast(
      effectivePublished
        ? `Published "${bundle.quiz.topic}" for students!`
        : activeRole === 'teacher'
        ? `Saved "${bundle.quiz.topic}" as a draft.`
        : `Saved "${bundle.quiz.topic}" to your My Quizzes library!`
    );
    return true;
  };

  const handleUpdateQuizSettings = async (
    quizId: string,
    patch: {
      topic: string;
      exam_category: string;
      time_limit_minutes: number;
      marks_per_question: number;
      negative_marks: number;
      is_published: boolean;
    }
  ): Promise<boolean> => {
    setGlobalError(null);
    const res = await updateQuizSettings(storageAdapter, activeUserId, quizId, patch, activeRole);
    if (!res.ok) {
      setGlobalError(res.error);
      return false;
    }
    const updated = res.data;
    setQuizzes((prev) =>
      prev.map((q) =>
        q.id === quizId
          ? {
              ...q,
              topic: updated.topic,
              exam_category: updated.exam_category,
              time_limit_minutes: updated.time_limit_minutes,
              marks_per_question: updated.marks_per_question,
              negative_marks: updated.negative_marks,
              is_published: updated.is_published,
            }
          : q
      )
    );
    if (savedReviewQuiz && savedReviewQuiz.quiz.id === quizId) {
      setSavedReviewQuiz({ ...savedReviewQuiz, quiz: updated });
    }
    if (justSavedTeacherQuiz && justSavedTeacherQuiz.id === quizId) {
      setJustSavedTeacherQuiz(updated);
    }
    await refreshPublishedMocks();
    showToast('Updated test settings, marking scheme, and timer.');
    return true;
  };

  const handleCopyStudentLink = (quizId: string, topic: string) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/?test=${encodeURIComponent(quizId)}`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(url).then(
        () => showToast(`Copied student test link for "${topic}"!`),
        () => showToast(`Share link: ${url}`)
      );
    } else {
      showToast(`Share link: ${url}`);
    }
  };

  const handleUpdateReviewQuestion = async (
    index: number,
    updated: GeneratedQuestionDraft
  ): Promise<boolean> => {
    if (savedReviewQuiz) {
      const target = savedReviewQuiz.questions[index];
      if (!target) return false;
      const res = await updateQuestion(
        storageAdapter,
        activeUserId,
        savedReviewQuiz.quiz.id,
        target.id,
        updated
      );
      if (!res.ok) {
        setGlobalError(res.error);
        return false;
      }
      const nextQuestions = [...savedReviewQuiz.questions];
      nextQuestions[index] = res.data;
      setSavedReviewQuiz({ ...savedReviewQuiz, questions: nextQuestions });
      showToast('Question updated.');
      return true;
    }

    const nextDrafts = [...reviewDraftQuestions];
    nextDrafts[index] = updated;
    setReviewDraftQuestions(nextDrafts);
    showToast('Question updated.');
    return true;
  };

  const handleAddReviewQuestion = async (draft: GeneratedQuestionDraft): Promise<boolean> => {
    if (savedReviewQuiz) {
      const res = await addQuestion(
        storageAdapter,
        activeUserId,
        savedReviewQuiz.quiz.id,
        draft
      );
      if (!res.ok) {
        setGlobalError(res.error);
        return false;
      }
      const nextQuestions = [...savedReviewQuiz.questions, res.data];
      setSavedReviewQuiz({
        quiz: { ...savedReviewQuiz.quiz, question_count: nextQuestions.length },
        questions: nextQuestions,
      });
      showToast('Question added.');
      return true;
    }

    setReviewDraftQuestions((prev) => [...prev, draft]);
    showToast('Question added to draft.');
    return true;
  };

  const handleDeleteReviewQuestion = async (index: number): Promise<void> => {
    if (savedReviewQuiz) {
      const target = savedReviewQuiz.questions[index];
      if (!target) return;
      const res = await deleteQuestion(
        storageAdapter,
        activeUserId,
        savedReviewQuiz.quiz.id,
        target.id
      );
      if (!res.ok) {
        setGlobalError(res.error);
        return;
      }
      const remaining = savedReviewQuiz.questions.filter((_, i) => i !== index);
      setSavedReviewQuiz({
        quiz: { ...savedReviewQuiz.quiz, question_count: remaining.length },
        questions: remaining,
      });
      showToast('Question deleted.');
      return;
    }

    if (reviewDraftQuestions.length <= 1) {
      setGlobalError('A quiz must keep at least 1 question.');
      return;
    }
    setReviewDraftQuestions((prev) => prev.filter((_, i) => i !== index));
    showToast('Question removed from draft.');
  };

  const handleToggleQuizPublish = async (quizId: string, nextPublished: boolean) => {
    setGlobalError(null);
    const res = await setQuizPublished(
      storageAdapter,
      activeUserId,
      quizId,
      nextPublished,
      activeRole
    );
    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }
    setQuizzes((prev) =>
      prev.map((q) => (q.id === quizId ? { ...q, is_published: nextPublished } : q))
    );
    if (savedReviewQuiz && savedReviewQuiz.quiz.id === quizId) {
      setSavedReviewQuiz({
        ...savedReviewQuiz,
        quiz: { ...savedReviewQuiz.quiz, is_published: nextPublished },
      });
    }
    await refreshPublishedMocks();
    showToast(
      nextPublished
        ? 'Published to Competitive Exam Mock Tests — students are notified.'
        : 'Moved back to private drafts.'
    );
  };

  const handleCreateAnnouncement = async (input: {
    title: string;
    message: string;
    category: AnnouncementCategory;
    quizId?: string;
  }): Promise<boolean> => {
    setGlobalError(null);
    const res = await createAnnouncement(
      storageAdapter,
      activeUserId,
      {
        title: input.title,
        message: input.message,
        category: input.category,
        authorName: authUser?.displayName || 'Teacher',
        quizId: input.quizId,
      },
      activeRole
    );
    if (!res.ok) {
      setGlobalError(res.error);
      return false;
    }
    setAnnouncements((prev) => [res.data, ...prev]);
    showToast('Notification sent to students!');
    return true;
  };

  const handleDeleteAnnouncement = async (announcementId: string): Promise<void> => {
    setGlobalError(null);
    const res = await deleteAnnouncement(storageAdapter, activeUserId, announcementId, activeRole);
    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }
    setAnnouncements((prev) => prev.filter((a) => a.id !== announcementId));
    showToast('Announcement deleted.');
  };

  const handleSaveAndStartQuiz = async () => {
    setIsSavingAndStarting(true);
    setGlobalError(null);

    let bundle = savedReviewQuiz;
    if (!bundle) {
      const createRes =
        draftOrigin === 'exam_mock'
          ? await createCustomMockQuiz(storageAdapter, activeUserId, {
              topic: draftTopic,
              exam_category: draftExamCategory,
              time_limit_minutes: draftTimeLimit,
              marks_per_question: draftMarksPerQuestion,
              negative_marks: draftNegativeMarks,
              instructions: draftNotes,
              source_mode: reviewSourceMode,
              is_published: false,
              author_name: authUser?.displayName || (activeRole === 'teacher' ? 'Teacher' : 'Student'),
              author_role: activeRole,
              questions: reviewDraftQuestions,
            })
          : await createQuiz(storageAdapter, activeUserId, {
              topic: draftTopic,
              source_text: draftNotes,
              source_mode: reviewSourceMode,
              exam_category: draftExamCategory,
              time_limit_minutes: draftTimeLimit,
              marks_per_question: draftMarksPerQuestion,
              negative_marks: draftNegativeMarks,
              is_published: activeRole === 'teacher',
              author_name: authUser?.displayName || (activeRole === 'teacher' ? 'Teacher' : 'Student'),
              author_role: activeRole,
              questions: reviewDraftQuestions,
            });
      if (!createRes.ok) {
        setIsSavingAndStarting(false);
        setGlobalError(createRes.error);
        return;
      }
      bundle = createRes.data;
      setSavedReviewQuiz(bundle);
    }

    const attRes = await startAttempt(storageAdapter, activeUserId, bundle.quiz.id);
    setIsSavingAndStarting(false);

    if (!attRes.ok) {
      setGlobalError(attRes.error);
      return;
    }

    setActiveQuizBundle(bundle);
    setActiveAttempt(attRes.data);
    setView('take');
  };

  const handleStartQuizById = async (quizId: string) => {
    setGlobalError(null);
    const quizRes = await getQuiz(storageAdapter, activeUserId, quizId);
    if (!quizRes.ok) {
      setGlobalError(quizRes.error);
      return;
    }
    const attRes = await startAttempt(storageAdapter, activeUserId, quizId);
    if (!attRes.ok) {
      setGlobalError(attRes.error);
      return;
    }
    setActiveQuizBundle(quizRes.data);
    setActiveAttempt(attRes.data);
    setView('take');
  };

  const handleReviewQuizById = async (quizId: string) => {
    setGlobalError(null);
    const quizRes = await getQuiz(storageAdapter, activeUserId, quizId);
    if (!quizRes.ok) {
      setGlobalError(quizRes.error);
      return;
    }
    setSavedReviewQuiz(quizRes.data);
    setReviewSourceMode(quizRes.data.quiz.source_mode);
    setView('review');
  };

  const handleDeleteQuizById = async (quizId: string) => {
    setGlobalError(null);
    const res = await deleteQuiz(storageAdapter, activeUserId, quizId);
    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }
    setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
    setPublishedMocks((prev) => prev.filter((q) => q.id !== quizId));
    showToast('Quiz deleted.');
  };

  const handleSubmitAttempt = async (
    answersByQuestionId: Record<string, number | number[]>,
    meta?: { timedOut?: boolean; allowPartial?: boolean; elapsedSeconds?: number }
  ) => {
    if (!activeAttempt) return;
    setIsSubmittingAttempt(true);
    setGlobalError(null);

    const submitRes = await submitAttempt(
      storageAdapter,
      activeUserId,
      activeAttempt.id,
      answersByQuestionId,
      { allowPartialOnTimeout: Boolean(meta?.allowPartial || meta?.timedOut) }
    );
    setIsSubmittingAttempt(false);

    if (!submitRes.ok) {
      setGlobalError(submitRes.error);
      return;
    }

    setLastCompletionSeconds(
      typeof meta?.elapsedSeconds === 'number' ? meta.elapsedSeconds : null
    );
    setLastTimedOut(Boolean(meta?.timedOut));
    setActiveResults(submitRes.data);

    const historyRes = await getQuizAttempts(
      storageAdapter,
      activeUserId,
      submitRes.data.quiz.id
    );
    if (historyRes.ok) {
      setPastAttempts(historyRes.data);
    } else {
      setPastAttempts([submitRes.data.attempt]);
    }
    setView('results');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showToast(
      meta?.timedOut
        ? 'Time expired — your quiz was automatically submitted!'
        : 'Quiz submitted!'
    );
  };

  const handleViewAttempt = async (attemptId: string) => {
    setGlobalError(null);
    const res = await getAttemptResults(storageAdapter, activeUserId, attemptId);
    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }
    setLastCompletionSeconds(null);
    setLastTimedOut(false);
    setActiveResults(res.data);
  };

  const handleOpenAttemptFromProgress = async (attemptId: string, quizId: string) => {
    setGlobalError(null);
    const [res, historyRes] = await Promise.all([
      getAttemptResults(storageAdapter, activeUserId, attemptId),
      getQuizAttempts(storageAdapter, activeUserId, quizId),
    ]);
    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }
    setLastCompletionSeconds(null);
    setLastTimedOut(false);
    setActiveResults(res.data);
    setPastAttempts(historyRes.ok ? historyRes.data : [res.data.attempt]);
    setView('results');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLoadSampleData = async () => {
    setSeeding(true);
    setGlobalError(null);
    const res = await loadSampleData(storageAdapter, activeUserId);
    setSeeding(false);

    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }

    showToast('Loaded Photosynthesis and TCP/IP Basics sample quizzes.');
    setView('library');
    await refreshQuizzes();
  };

  const handleLoadSampleMocks = async () => {
    setSeeding(true);
    setGlobalError(null);
    const res = await loadSampleCompetitionMocks(
      storageAdapter,
      activeUserId,
      authUser?.displayName || 'Faculty Mock Bank',
      'teacher'
    );
    setSeeding(false);

    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }

    showToast(`Loaded ${res.data.createdCount} competitive exam mock tests and notices.`);
    setView('mocks');
    await refreshAllNotifications();
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* Top Navigation: 3-Zone Top Bar Contract */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => setView('mocks')}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1"
            >
              Smart Quiz Generator
            </button>

            {/* Zone 2: Concise single-line navigation links */}
            <nav aria-label="Primary navigation" className="flex items-center gap-6 overflow-x-auto">
              <button
                type="button"
                onClick={() => setView('mocks')}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                  view === 'mocks'
                    ? 'border-blue-600 text-blue-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Mock Tests
              </button>
              {activeRole === 'teacher' && (
                <button
                  type="button"
                  onClick={() => setView('teacher')}
                  className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                    view === 'teacher'
                      ? 'border-blue-600 text-blue-700 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Teacher Portal
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCreateTab('manual');
                  setView('create');
                }}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                  view === 'create' || view === 'review'
                    ? 'border-blue-600 text-blue-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Quiz
              </button>
              <button
                type="button"
                onClick={() => setView('library')}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                  view === 'library'
                    ? 'border-blue-600 text-blue-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                My Quizzes
              </button>
              <button
                type="button"
                onClick={() => setView('progress')}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                  view === 'progress'
                    ? 'border-blue-600 text-blue-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Progress
              </button>
            </nav>

            {/* Zone 3: Notifications + Primary Auth Action */}
            <div className="flex items-center gap-2.5 shrink-0">
              <NotificationsMenu
                items={studentNotifications}
                seenIds={seenIdSet}
                loading={loadingMocks || loadingAnnouncements}
                error={notificationsError || mocksError}
                onRefresh={() => void refreshAllNotifications()}
                onMarkRead={handleMarkNotificationRead}
                onMarkAllRead={handleMarkAllNotificationsRead}
                onStartQuiz={(quizId) => void handleStartQuizById(quizId)}
              />
              {authUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSignUpFocus('student');
                    setAuthModalError(null);
                    setSignUpPromptOpen(true);
                  }}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign in
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Workspace Context & Mode Bar */}
        <div className="bg-slate-100/80 border-b border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                {authUser
                  ? `${authUser.displayName} · ${
                      activeRole === 'teacher' ? 'Teacher Portal' : 'Student Prep'
                    } · Synced to Firestore`
                  : `Local browser mode · ${
                      activeRole === 'teacher' ? 'Teacher Portal' : 'Student Prep'
                    }`}
              </span>
              {canSwitchAuthRole && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    disabled={isSwitchingRole}
                    onClick={() =>
                      void handleSwitchRole(activeRole === 'teacher' ? 'student' : 'teacher')
                    }
                    className="font-semibold text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 disabled:opacity-50 whitespace-nowrap"
                  >
                    {isSwitchingRole
                      ? 'Switching...'
                      : activeRole === 'teacher'
                      ? 'Switch to Student'
                      : 'Switch to Teacher Portal'}
                  </button>
                </>
              )}
              {!authUser && activeRole === 'teacher' && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleExitOfflineTeacher}
                    className="font-semibold text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 whitespace-nowrap"
                  >
                    Exit Teacher Portal
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMockMode((prev) => !prev)}
                aria-pressed={mockMode}
                title="Toggle between offline Mock mode (no API key) and Gemini AI mode"
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  mockMode
                    ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                    : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                }`}
              >
                {mockMode ? 'Mock mode (No API key)' : 'AI mode'}
              </button>
            </div>
          </div>
        </div>

        {/* Global Error Banner */}
        {globalError && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5">
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4 text-sm text-red-800"
            >
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                aria-label="Dismiss error"
                className="p-1 text-red-600 hover:text-red-800 rounded"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
          {view === 'mocks' && (
            <MockTestsHubPage
              quizzes={publishedMocks}
              userRole={activeRole}
              currentUserId={activeUserId}
              loading={loadingMocks}
              error={mocksError}
              seeding={seeding}
              pendingSharedTestPrompt={Boolean(pendingSharedTestId && !authUser)}
              onSignInForSharedTest={() => {
                setSignUpFocus('student');
                setAuthModalError(null);
                setSignUpPromptOpen(true);
              }}
              onRetry={() => void refreshPublishedMocks()}
              onStartMockTest={(quizId) => void handleStartQuizById(quizId)}
              onCreateMockTest={() => {
                if (activeRole === 'teacher') {
                  setView('teacher');
                } else {
                  setCreateTab('manual');
                  setView('create');
                }
              }}
              onCopyStudentLink={handleCopyStudentLink}
              onLoadSampleMocks={() => void handleLoadSampleMocks()}
            />
          )}

          {view === 'teacher' && (
            <TeacherPortalPage
              quizzes={quizzes}
              announcements={announcements}
              loadingAnnouncements={loadingAnnouncements}
              userRole={activeRole}
              isSignedIn={Boolean(authUser)}
              loadingQuizzes={loadingQuizzes}
              quizzesError={quizzesError}
              isSavingManual={isSavingManualMock}
              justSavedQuiz={justSavedTeacherQuiz}
              onDismissJustSaved={() => setJustSavedTeacherQuiz(null)}
              onRetryQuizzes={() => void refreshQuizzes()}
              onCreateAnnouncement={handleCreateAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
              onSaveManualMockTest={handleSaveManualMockTest}
              onUpdateQuizSettings={handleUpdateQuizSettings}
              onTogglePublish={handleToggleQuizPublish}
              onReviewQuiz={(quizId) => void handleReviewQuizById(quizId)}
              onTakeQuiz={(quizId) => void handleStartQuizById(quizId)}
              onDeleteQuiz={handleDeleteQuizById}
              onCopyStudentLink={handleCopyStudentLink}
              onOpenStudentHub={() => setView('mocks')}
              onOpenTeacherSignIn={() => {
                setSignUpFocus('teacher');
                setAuthModalError(null);
                setSignUpPromptOpen(true);
              }}
            />
          )}

          {view === 'create' && (
            <CreateQuizPage
              activeTab={createTab}
              onTabChange={setCreateTab}
              topic={draftTopic}
              notes={draftNotes}
              count={draftCount}
              questionStyle={draftQuestionStyle}
              examCategory={draftExamCategory}
              timeLimitMinutes={draftTimeLimit}
              marksPerQuestion={draftMarksPerQuestion}
              negativeMarks={draftNegativeMarks}
              mockMode={mockMode}
              geminiAvailable={geminiAvailable}
              isSignedIn={Boolean(authUser)}
              userRole={activeRole}
              isGenerating={isGenerating}
              isSavingManual={isSavingManualMock}
              serverError={generateError}
              onTopicChange={setDraftTopic}
              onNotesChange={setDraftNotes}
              onCountChange={setDraftCount}
              onQuestionStyleChange={setDraftQuestionStyle}
              onExamCategoryChange={setDraftExamCategory}
              onTimeLimitMinutesChange={setDraftTimeLimit}
              onMarksPerQuestionChange={setDraftMarksPerQuestion}
              onNegativeMarksChange={setDraftNegativeMarks}
              onDismissServerError={() => setGenerateError(null)}
              onEnableMockMode={() => {
                setMockMode(true);
                setGenerateError(null);
              }}
              onGenerate={() => void handleGenerate()}
              onGenerateExamMock={handleGenerateStudentExamMock}
              onSaveManualMockTest={handleSaveManualMockTest}
            />
          )}

          {view === 'review' && (
            <QuestionReviewPage
              topic={savedReviewQuiz ? savedReviewQuiz.quiz.topic : draftTopic}
              examCategory={
                savedReviewQuiz ? savedReviewQuiz.quiz.exam_category : draftExamCategory
              }
              timeLimitMinutes={
                savedReviewQuiz ? savedReviewQuiz.quiz.time_limit_minutes ?? 0 : draftTimeLimit
              }
              marksPerQuestion={
                savedReviewQuiz
                  ? savedReviewQuiz.quiz.marks_per_question ?? 1
                  : draftMarksPerQuestion
              }
              negativeMarks={
                savedReviewQuiz ? savedReviewQuiz.quiz.negative_marks ?? 0 : draftNegativeMarks
              }
              isPublished={Boolean(savedReviewQuiz?.quiz.is_published)}
              canManageQuiz={!savedReviewQuiz || savedReviewQuiz.quiz.owner_id === activeUserId}
              canPublish={activeRole === 'teacher'}
              sourceMode={
                savedReviewQuiz ? savedReviewQuiz.quiz.source_mode : reviewSourceMode
              }
              questions={
                savedReviewQuiz ? savedReviewQuiz.questions : reviewDraftQuestions
              }
              isSavedQuiz={Boolean(savedReviewQuiz)}
              isRegenerating={isGenerating}
              isSavingAndStarting={isSavingAndStarting}
              onUpdateQuestion={handleUpdateReviewQuestion}
              onAddQuestion={handleAddReviewQuestion}
              onDeleteQuestion={handleDeleteReviewQuestion}
              onTogglePublish={
                savedReviewQuiz && activeRole === 'teacher'
                  ? () =>
                      handleToggleQuizPublish(
                        savedReviewQuiz.quiz.id,
                        !savedReviewQuiz.quiz.is_published
                      )
                  : undefined
              }
              onRegenerate={() => {
                if (draftOrigin === 'exam_mock' && lastExamMockConfig) {
                  void handleGenerateStudentExamMock(lastExamMockConfig, 'preview');
                } else {
                  void handleGenerate();
                }
              }}
              onSaveAndStart={() => void handleSaveAndStartQuiz()}
              onBackToCreate={() => {
                setSavedReviewQuiz(null);
                setView('create');
              }}
            />
          )}

          {view === 'take' && activeQuizBundle && (
            <TakeQuizPage
              quiz={activeQuizBundle.quiz}
              questions={activeQuizBundle.questions}
              isSubmitting={isSubmittingAttempt}
              onSubmit={handleSubmitAttempt}
              onCancelToReview={() => {
                setSavedReviewQuiz(activeQuizBundle);
                setView('review');
              }}
            />
          )}

          {view === 'results' && activeResults && (
            <ResultsPage
              results={activeResults}
              pastAttempts={pastAttempts}
              mockMode={mockMode}
              completionSeconds={lastCompletionSeconds}
              timedOut={lastTimedOut}
              onRetakeQuiz={(quizId) => void handleStartQuizById(quizId)}
              onCreateNewQuiz={() => setView('create')}
              onGoToMyQuizzes={() => setView('library')}
              onViewAttempt={(attemptId) => void handleViewAttempt(attemptId)}
              onNotify={showToast}
            />
          )}

          {view === 'library' && (
            <MyQuizzesPage
              quizzes={quizzes}
              userRole={activeRole}
              loading={loadingQuizzes}
              error={quizzesError}
              seeding={seeding}
              onRetry={() => void refreshQuizzes()}
              onTakeQuiz={(quizId) => void handleStartQuizById(quizId)}
              onReviewQuiz={(quizId) => void handleReviewQuizById(quizId)}
              onTogglePublish={handleToggleQuizPublish}
              onDeleteQuiz={handleDeleteQuizById}
              onCreateNew={() => {
                setCreateTab('manual');
                setView('create');
              }}
              onLoadSampleData={() => void handleLoadSampleData()}
            />
          )}

          {view === 'progress' && (
            <ProgressPage
              progress={progressSummary}
              loading={loadingProgress}
              error={progressError}
              onRetry={() => void refreshProgress()}
              onReviewAttempt={(attemptId, quizId) =>
                void handleOpenAttemptFromProgress(attemptId, quizId)
              }
              onRetakeQuiz={(quizId) => void handleStartQuizById(quizId)}
              onBrowseMocks={() => setView('mocks')}
              onCreateQuiz={() => {
                setCreateTab('manual');
                setView('create');
              }}
            />
          )}
        </main>

        {/* Toast notification */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-40 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Quiet Footer */}
        <footer className="bg-white border-t border-slate-200 mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-500">
            <span>Smart Quiz Generator · Timed competition prep &amp; teacher quiz portal</span>
            <div className="flex items-center gap-5">
              {activeRole === 'student' && !authUser && (
                <button
                  type="button"
                  onClick={() => {
                    setSignUpFocus('teacher');
                    setAuthModalError(null);
                    setSignUpPromptOpen(true);
                  }}
                  className="text-slate-600 hover:text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 whitespace-nowrap"
                >
                  Teacher Sign In
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleLoadSampleMocks()}
                disabled={seeding}
                className="text-slate-600 hover:text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 whitespace-nowrap"
              >
                {seeding ? 'Loading sample mocks...' : 'Load sample mocks'}
              </button>
              <button
                type="button"
                onClick={() => setDevModalOpen(true)}
                className="text-slate-600 hover:text-slate-900 font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 whitespace-nowrap"
              >
                Dev
              </button>
            </div>
          </div>
        </footer>

        <DevTestsModal
          open={devModalOpen}
          seeding={seeding}
          onClose={() => setDevModalOpen(false)}
          onLoadSampleData={handleLoadSampleData}
        />

        <SignUpModal
          open={signUpPromptOpen}
          topicHint={draftTopic}
          pendingGenerate={false}
          initialFocus={signUpFocus}
          busy={isSigningIn}
          signingInRole={signingInRole}
          errorMessage={authModalError}
          onSelectSignUp={(role) => void handleSignIn(role)}
          onUnlockTeacherOffline={handleUnlockTeacherOffline}
          onCancel={() => setSignUpPromptOpen(false)}
        />
      </div>
    </ErrorBoundary>
  );
}
