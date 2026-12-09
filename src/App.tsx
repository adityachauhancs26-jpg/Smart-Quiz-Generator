import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { CheckCircle2, LogIn, LogOut, X } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal.tsx';
import { CreateQuizPage } from './components/CreateQuizPage.tsx';
import { DevTestsModal } from './components/DevTestsModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { MyQuizzesPage } from './components/MyQuizzesPage.tsx';
import { QuestionReviewPage, type ReviewQuestionItem } from './components/QuestionReviewPage.tsx';
import { ResultsPage } from './components/ResultsPage.tsx';
import { TakeQuizPage } from './components/TakeQuizPage.tsx';
import { auth, googleProvider, testFirestoreConnection } from './services/firebase.ts';
import {
  createQuiz,
  deleteQuestion,
  deleteQuiz,
  generateQuiz,
  getAttemptResults,
  getQuiz,
  getQuizAttempts,
  getQuizzes,
  loadSampleData,
  startAttempt,
  submitAttempt,
  updateQuestion,
} from './services/quizService.ts';
import { firestoreAdapter } from './services/storage/firestoreAdapter.ts';
import { defaultLocalStorageAdapter } from './services/storage/localStorageAdapter.ts';
import type {
  AppUser,
  Attempt,
  AttemptResults,
  GeneratedQuestionDraft,
  QuizSummary,
  QuizWithQuestions,
  SourceMode,
} from './shared/types.ts';

type AppView = 'create' | 'review' | 'take' | 'results' | 'library';

const LOCAL_GUEST_KEY = 'smart_quiz_local_user_id';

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
  const [view, setView] = useState<AppView>('create');
  const [mockMode, setMockMode] = useState<boolean>(false);
  const [geminiAvailable, setGeminiAvailable] = useState<boolean>(true);
  const [devModalOpen, setDevModalOpen] = useState<boolean>(false);

  // Auth & storage adapter selection (Firestore when signed in with Google; localStorage module otherwise)
  const [authUser, setAuthUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [signUpPromptOpen, setSignUpPromptOpen] = useState<boolean>(false);
  const pendingGenerateAfterAuthRef = useRef<boolean>(false);
  const [localGuestId] = useState<string>(() => getOrCreateLocalGuestId());

  const activeUserId = authUser ? authUser.uid : localGuestId;
  const storageAdapter = useMemo(
    () => (authUser ? firestoreAdapter : defaultLocalStorageAdapter),
    [authUser]
  );

  // Create Quiz form state
  const [draftTopic, setDraftTopic] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftCount, setDraftCount] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  // Question Review state (either unsaved AI draft or saved quiz)
  const [reviewSourceMode, setReviewSourceMode] = useState<SourceMode>('gemini');
  const [reviewDraftQuestions, setReviewDraftQuestions] = useState<ReviewQuestionItem[]>([]);
  const [savedReviewQuiz, setSavedReviewQuiz] = useState<QuizWithQuestions | null>(null);
  const [isSavingAndStarting, setIsSavingAndStarting] = useState(false);

  // Take Quiz state
  const [activeQuizBundle, setActiveQuizBundle] = useState<QuizWithQuestions | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<Attempt | null>(null);
  const [isSubmittingAttempt, setIsSubmittingAttempt] = useState(false);

  // Results state
  const [activeResults, setActiveResults] = useState<AttemptResults | null>(null);
  const [pastAttempts, setPastAttempts] = useState<Attempt[]>([]);

  // My Quizzes state
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [quizzesError, setQuizzesError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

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
          if (!payload.data.geminiAvailable) {
            setMockMode(true);
          }
        }
      })
      .catch((err) => {
        console.error('[App] Health check failed:', err);
      });

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setAuthUser({
          uid: fbUser.uid,
          displayName: fbUser.displayName || fbUser.email || 'Student',
          email: fbUser.email,
          isGuest: false,
        });
      } else {
        setAuthUser(null);
      }
      setAuthReady(true);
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

  useEffect(() => {
    if (authReady && view === 'library') {
      void refreshQuizzes();
    }
  }, [authReady, view, refreshQuizzes]);

  const runGenerate = async () => {
    setIsGenerating(true);
    setGenerateError(null);
    setGlobalError(null);

    const res = await generateQuiz(draftNotes, draftTopic, draftCount, mockMode);
    setIsGenerating(false);

    if (!res.ok) {
      setGenerateError(res.error);
      return;
    }

    setSavedReviewQuiz(null);
    setReviewSourceMode(res.data.sourceMode);
    setReviewDraftQuestions(res.data.questions);
    setView('review');
    showToast(
      res.data.sourceMode === 'mock'
        ? 'Sample quiz generated in Mock mode.'
        : 'Quiz generated by Gemini.'
    );
  };

  const handleSignIn = async (continuePendingGenerate = false) => {
    if (isSigningIn) return;
    setGlobalError(null);
    setIsSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setSignUpPromptOpen(false);
      showToast(`Signed in as ${cred.user.displayName || cred.user.email || 'Student'}`);
      if (continuePendingGenerate || pendingGenerateAfterAuthRef.current) {
        pendingGenerateAfterAuthRef.current = false;
        await runGenerate();
      }
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        pendingGenerateAfterAuthRef.current = false;
        setSignUpPromptOpen(false);
        showToast('Sign-up cancelled. Please sign up with Google to generate a quiz.');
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
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setGlobalError(null);
    try {
      await signOut(auth);
      setSavedReviewQuiz(null);
      setActiveQuizBundle(null);
      setActiveAttempt(null);
      setActiveResults(null);
      setView('create');
      showToast('Signed out.');
    } catch (err) {
      console.error('[App.handleSignOut]', err);
      setGlobalError('Could not sign out right now.');
    }
  };

  const handleGenerate = async () => {
    if (!authUser) {
      pendingGenerateAfterAuthRef.current = true;
      setSignUpPromptOpen(true);
      return;
    }
    await runGenerate();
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

  const handleSaveAndStartQuiz = async () => {
    setIsSavingAndStarting(true);
    setGlobalError(null);

    let bundle = savedReviewQuiz;
    if (!bundle) {
      const createRes = await createQuiz(storageAdapter, activeUserId, {
        topic: draftTopic,
        source_text: draftNotes,
        source_mode: reviewSourceMode,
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
    showToast('Quiz deleted.');
  };

  const handleSubmitAttempt = async (answersByQuestionId: Record<string, number>) => {
    if (!activeAttempt) return;
    setIsSubmittingAttempt(true);
    setGlobalError(null);

    const submitRes = await submitAttempt(
      storageAdapter,
      activeUserId,
      activeAttempt.id,
      answersByQuestionId
    );
    setIsSubmittingAttempt(false);

    if (!submitRes.ok) {
      setGlobalError(submitRes.error);
      return;
    }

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
    showToast('Quiz submitted!');
  };

  const handleViewAttempt = async (attemptId: string) => {
    setGlobalError(null);
    const res = await getAttemptResults(storageAdapter, activeUserId, attemptId);
    if (!res.ok) {
      setGlobalError(res.error);
      return;
    }
    setActiveResults(res.data);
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

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* Top Navigation */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
            {/* Zone 1: Brand wordmark */}
            <button
              type="button"
              onClick={() => setView('create')}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1"
            >
              Smart Quiz Generator
            </button>

            {/* Zone 2: Primary navigation links */}
            <nav aria-label="Primary navigation" className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setView('create')}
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
            </nav>

            {/* Zone 3: Mode switch & Sign in/out */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMockMode((prev) => !prev)}
                aria-pressed={mockMode}
                title="Toggle between real Gemini AI generation and Mock mode"
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  mockMode
                    ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                    : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                }`}
              >
                {mockMode ? 'Mock mode' : 'AI mode'}
              </button>

              {authUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn(false)}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  {isSigningIn ? 'Signing up...' : 'Sign up / Sign in'}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Storage context bar */}
        <div className="bg-slate-100/80 border-b border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              {authUser
                ? `Signed in as ${authUser.displayName} (${authUser.email ?? 'Google'}) · Synced to Firestore`
                : 'Using local browser storage · Sign in with Google to save quizzes across devices'}
            </span>
            <span className="font-mono">
              Storage: {authUser ? 'Firestore (owner-isolated)' : 'localStorage module'}
            </span>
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
          {view === 'create' && (
            <CreateQuizPage
              topic={draftTopic}
              notes={draftNotes}
              count={draftCount}
              mockMode={mockMode}
              geminiAvailable={geminiAvailable}
              isSignedIn={Boolean(authUser)}
              isSigningIn={isSigningIn}
              isGenerating={isGenerating}
              serverError={generateError}
              onTopicChange={setDraftTopic}
              onNotesChange={setDraftNotes}
              onCountChange={setDraftCount}
              onDismissServerError={() => setGenerateError(null)}
              onEnableMockMode={() => {
                setMockMode(true);
                setGenerateError(null);
              }}
              onRequestSignUp={() => void handleSignIn(false)}
              onGenerate={() => void handleGenerate()}
            />
          )}

          {view === 'review' && (
            <QuestionReviewPage
              topic={savedReviewQuiz ? savedReviewQuiz.quiz.topic : draftTopic}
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
              onDeleteQuestion={handleDeleteReviewQuestion}
              onRegenerate={() => void handleGenerate()}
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
              onRetakeQuiz={(quizId) => void handleStartQuizById(quizId)}
              onCreateNewQuiz={() => setView('create')}
              onGoToMyQuizzes={() => setView('library')}
              onViewAttempt={(attemptId) => void handleViewAttempt(attemptId)}
            />
          )}

          {view === 'library' && (
            <MyQuizzesPage
              quizzes={quizzes}
              loading={loadingQuizzes}
              error={quizzesError}
              seeding={seeding}
              onRetry={() => void refreshQuizzes()}
              onTakeQuiz={(quizId) => void handleStartQuizById(quizId)}
              onReviewQuiz={(quizId) => void handleReviewQuizById(quizId)}
              onDeleteQuiz={handleDeleteQuizById}
              onCreateNew={() => setView('create')}
              onLoadSampleData={() => void handleLoadSampleData()}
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

        {/* Quiet Footer with Dev Tests link & Load sample data */}
        <footer className="bg-white border-t border-slate-200 mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-500">
            <span>Smart Quiz Generator · Practice quizzes grounded in your study notes</span>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => void handleLoadSampleData()}
                disabled={seeding}
                className="text-slate-600 hover:text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 whitespace-nowrap"
              >
                {seeding ? 'Loading sample data...' : 'Load sample data'}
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

        <ConfirmModal
          open={signUpPromptOpen}
          title="Sign up before generating a quiz"
          description={
            draftTopic.trim()
              ? `Please sign up or sign in with Google before searching or generating a quiz on "${draftTopic.trim()}". Your quizzes and study history will be saved to your account.`
              : 'Please sign up or sign in with Google before searching or generating a quiz on any topic.'
          }
          confirmLabel={isSigningIn ? 'Signing up...' : 'Sign up with Google'}
          cancelLabel="Cancel"
          busy={isSigningIn}
          onConfirm={() => void handleSignIn(true)}
          onCancel={() => {
            pendingGenerateAfterAuthRef.current = false;
            setSignUpPromptOpen(false);
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
