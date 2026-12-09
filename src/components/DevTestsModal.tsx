import { useEffect, useState } from 'react';
import { CheckCircle2, Database, Loader2, Play, X, XCircle } from 'lucide-react';
import type { TestCaseResult } from '../shared/types.ts';
import { runSmartQuizTestSuite } from '../tests/quizTests.ts';

interface DevTestsModalProps {
  open: boolean;
  seeding: boolean;
  onClose: () => void;
  onLoadSampleData: () => Promise<void>;
}

export function DevTestsModal({
  open,
  seeding,
  onClose,
  onLoadSampleData,
}: DevTestsModalProps) {
  const [results, setResults] = useState<TestCaseResult[]>([]);
  const [running, setRunning] = useState(false);

  const handleRunTests = async () => {
    setRunning(true);
    const out = await runSmartQuizTestSuite();
    setResults(out);
    setRunning(false);
  };

  useEffect(() => {
    if (open && results.length === 0 && !running) {
      void handleRunTests();
    }
  }, [open, results.length, running]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const passedCount = results.filter((r) => r.passed).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-tests-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 mb-6">
          <div>
            <h2 id="dev-tests-title" className="text-xl font-bold text-slate-900">
              Developer Verification &amp; Seed Tools
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Runs the 9 automated service-layer validation, scoring, timer, and ownership tests.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close developer panel"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="text-sm font-medium text-slate-700">
            {results.length > 0 ? (
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {passedCount}/{results.length} tests passed
              </span>
            ) : (
              'Ready to execute suite'
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void onLoadSampleData()}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              {seeding ? 'Seeding...' : 'Load sample data'}
            </button>

            <button
              type="button"
              onClick={() => void handleRunTests()}
              disabled={running}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 whitespace-nowrap"
            >
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4" aria-hidden="true" />
              )}
              {running ? 'Running...' : 'Run All Tests'}
            </button>
          </div>
        </div>

        <div className="space-y-3" aria-live="polite">
          {results.map((tc, index) => (
            <div
              key={tc.id}
              className={`p-4 rounded-xl border ${
                tc.passed
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-red-50/50 border-red-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-semibold text-slate-900">
                  <span className="font-mono text-slate-500 mr-2 tabular-nums">
                    {index + 1}.
                  </span>
                  {tc.name}
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono font-semibold shrink-0 whitespace-nowrap ${
                    tc.passed ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {tc.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600" aria-hidden="true" />
                  )}
                  {tc.passed ? 'PASS' : 'FAIL'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{tc.details}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
