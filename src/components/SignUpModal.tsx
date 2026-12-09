import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Loader2,
  Presentation,
  X,
} from 'lucide-react';
import type { UserRole } from '../shared/types.ts';

interface SignUpModalProps {
  open: boolean;
  topicHint?: string;
  pendingGenerate?: boolean;
  initialFocus?: 'student' | 'teacher';
  busy: boolean;
  signingInRole: UserRole | null;
  errorMessage?: string | null;
  onSelectSignUp: (role: UserRole) => void;
  onUnlockTeacherOffline: (token: string) => void;
  onCancel: () => void;
}

interface TeacherGateStatus {
  configured: boolean;
  envManaged: boolean;
}

export function SignUpModal({
  open,
  topicHint,
  pendingGenerate = false,
  initialFocus = 'student',
  busy,
  signingInRole,
  errorMessage = null,
  onSelectSignUp,
  onUnlockTeacherOffline,
  onCancel,
}: SignUpModalProps) {
  const studentBtnRef = useRef<HTMLButtonElement | null>(null);
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);

  const [gateStatus, setGateStatus] = useState<TeacherGateStatus | null>(null);
  const [passcodeOpen, setPasscodeOpen] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>('');
  const [confirmPasscode, setConfirmPasscode] = useState<string>('');
  const [passcodeBusy, setPasscodeBusy] = useState<boolean>(false);
  const [passcodeError, setPasscodeError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setPasscodeOpen(initialFocus === 'teacher');
    setPasscode('');
    setConfirmPasscode('');
    setPasscodeError(null);

    let cancelled = false;
    fetch('/api/teacher/status')
      .then((res) => res.json())
      .then((payload: { ok?: boolean; data?: TeacherGateStatus }) => {
        if (!cancelled && payload?.ok && payload.data) {
          setGateStatus(payload.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGateStatus({ configured: false, envManaged: false });
        }
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && !passcodeBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    if (initialFocus === 'teacher') {
      window.setTimeout(() => passcodeInputRef.current?.focus(), 20);
    } else {
      studentBtnRef.current?.focus();
    }
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, initialFocus, busy, passcodeBusy, onCancel]);

  if (!open) return null;

  const trimmedTopic = topicHint?.trim();
  const isSettingUpPasscode = gateStatus ? !gateStatus.configured : false;

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    const trimmed = passcode.trim();
    if (trimmed.length < 4) {
      setPasscodeError('Teacher passcode must be at least 4 characters.');
      return;
    }
    if (isSettingUpPasscode && trimmed !== confirmPasscode.trim()) {
      setPasscodeError('Passcodes do not match. Please re-enter.');
      return;
    }

    setPasscodeBusy(true);
    try {
      const endpoint = isSettingUpPasscode ? '/api/teacher/setup' : '/api/teacher/unlock';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        data?: { token?: string };
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.data?.token) {
        setPasscodeError(payload.error || 'Could not verify teacher passcode.');
        setPasscodeBusy(false);
        return;
      }
      setPasscodeBusy(false);
      onUnlockTeacherOffline(payload.data.token);
    } catch {
      setPasscodeError('Could not reach the server to verify the teacher passcode.');
      setPasscodeBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signup-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-4 mb-2">
          <div>
            <h2 id="signup-modal-title" className="text-xl font-bold text-slate-900">
              {initialFocus === 'teacher'
                ? 'Teacher Portal Sign In'
                : pendingGenerate
                ? 'Choose Student or Teacher to continue'
                : 'Sign in as Student or Teacher'}
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              {pendingGenerate && trimmedTopic
                ? `Sign in before generating your quiz on "${trimmedTopic}".`
                : 'Students prepare with mock tests and personal practice sets. Authorized teachers unlock the Teacher Portal via Google or Teacher Passcode.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy || passcodeBusy}
            aria-label="Close sign-in dialog"
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-800"
          >
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          {/* Student Option */}
          <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center mb-3">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">Student</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-3">
                Attempt timed competitive mock tests and build personal practice sets from notes.
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Take timed mock tests with negative marking</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>See right answers after submitting &amp; export PDFs</span>
                </li>
              </ul>
            </div>

            <button
              ref={studentBtnRef}
              type="button"
              disabled={busy || passcodeBusy}
              onClick={() => onSelectSignUp('student')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors"
            >
              {busy && signingInRole === 'student' && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              {busy && signingInRole === 'student'
                ? 'Signing in as Student...'
                : 'Sign in as Student (Google)'}
            </button>
          </div>

          {/* Teacher Option */}
          <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center mb-3">
                <Presentation className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">Teacher Portal</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-3">
                Authorized teachers only. Set question counts, timers, negative marking, and publish tests.
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Restricted to verified teacher accounts</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Works offline with a Teacher Passcode (no API key)</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy || passcodeBusy}
                onClick={() => onSelectSignUp('teacher')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors"
              >
                {busy && signingInRole === 'teacher' && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                {busy && signingInRole === 'teacher'
                  ? 'Verifying Teacher...'
                  : 'Teacher Google Sign In'}
              </button>

              {!passcodeOpen ? (
                <button
                  type="button"
                  disabled={busy || passcodeBusy}
                  onClick={() => {
                    setPasscodeOpen(true);
                    window.setTimeout(() => passcodeInputRef.current?.focus(), 20);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-50 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  Use Teacher Passcode (Offline)
                </button>
              ) : (
                <form
                  onSubmit={(e) => void handlePasscodeSubmit(e)}
                  className="bg-white border border-emerald-200 rounded-lg p-3 space-y-2.5"
                >
                  <p className="text-xs font-semibold text-slate-900">
                    {isSettingUpPasscode
                      ? 'Set a Teacher Passcode (first-time local setup)'
                      : 'Enter Teacher Passcode'}
                  </p>
                  {passcodeError && (
                    <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                      {passcodeError}
                    </p>
                  )}
                  <input
                    ref={passcodeInputRef}
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={isSettingUpPasscode ? 'Create passcode (4+ chars)' : 'Enter passcode'}
                    aria-label="Teacher passcode"
                    disabled={passcodeBusy}
                    className="w-full px-3 py-1.5 text-xs text-slate-900 border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  />
                  {isSettingUpPasscode && (
                    <input
                      type="password"
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Confirm passcode"
                      aria-label="Confirm teacher passcode"
                      disabled={passcodeBusy}
                      className="w-full px-3 py-1.5 text-xs text-slate-900 border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setPasscodeOpen(false)}
                      disabled={passcodeBusy}
                      className="text-xs text-slate-500 hover:text-slate-700 px-1.5 py-1"
                    >
                      Hide
                    </button>
                    <button
                      type="submit"
                      disabled={passcodeBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-60"
                    >
                      {passcodeBusy && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
                      {isSettingUpPasscode ? 'Set & Unlock' : 'Unlock Portal'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Student accounts cannot open Teacher Portal or publish mock tests.
          </p>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy || passcodeBusy}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors self-end sm:self-auto"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

