import {
  createQuiz,
  generateQuiz,
  getQuiz,
  startAttempt,
  submitAttempt,
} from '../services/quizService.ts';
import { SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC } from '../services/sampleData.ts';
import { LocalStorageQuizAdapter } from '../services/storage/localStorageAdapter.ts';
import type { TestCaseResult } from '../shared/types.ts';

export async function runSmartQuizTestSuite(): Promise<TestCaseResult[]> {
  const results: TestCaseResult[] = [];
  const testAdapter = new LocalStorageQuizAdapter('smart_quiz_test_runner_v1');
  testAdapter.clearAll();

  const userA = 'test_user_alpha';
  const userB = 'test_user_beta';

  // 1. Empty notes rejected
  {
    const res = await generateQuiz('   \n\t  ', 'Biology', 5, true);
    const passed =
      !res.ok &&
      res.error === 'Please paste your course notes before generating a quiz.';
    results.push({
      id: 'T1',
      name: 'Empty notes rejected',
      passed,
      details: passed
        ? `Rejected with "${res.error}"`
        : `Expected exact empty-notes error, got: ${res.ok ? 'ok' : res.error}`,
    });
  }

  // 2. Notes too short rejected
  {
    const shortNotes = 'Photosynthesis uses sunlight and chlorophyll in plant leaves.';
    const res = await generateQuiz(shortNotes, 'Photosynthesis', 5, true);
    const passed =
      !res.ok && res.error.toLowerCase().includes('notes are too short to build a quiz');
    results.push({
      id: 'T2',
      name: 'Notes too short rejected',
      passed,
      details: passed
        ? `Rejected (${shortNotes.length} chars): "${res.error}"`
        : `Expected short-notes rejection, got: ${res.ok ? 'ok' : res.error}`,
    });
  }

  // 3. Valid notes produce a valid quiz (4 options, valid correct_index)
  let savedQuizId = '';
  let savedQuestionsCount = 0;
  let firstAttemptAnswers: Record<string, number> = {};
  let expectedScore = 0;
  {
    const genRes = await generateQuiz(SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC, 4, true);
    let passed = false;
    let details = '';

    if (genRes.ok) {
      const allValidShape =
        genRes.data.questions.length === 4 &&
        genRes.data.questions.every(
          (q) =>
            q.stem.trim().length > 0 &&
            Array.isArray(q.options) &&
            q.options.length === 4 &&
            q.options.every((opt) => opt.trim().length > 0) &&
            Number.isInteger(q.correct_index) &&
            q.correct_index >= 0 &&
            q.correct_index <= 3 &&
            q.explanation.trim().length > 0
        );

      if (allValidShape) {
        const createRes = await createQuiz(testAdapter, userA, {
          topic: SAMPLE_NOTES_TOPIC,
          source_text: SAMPLE_NOTES_TEXT,
          source_mode: genRes.data.sourceMode,
          questions: genRes.data.questions,
        });
        if (createRes.ok) {
          savedQuizId = createRes.data.quiz.id;
          savedQuestionsCount = createRes.data.questions.length;
          passed = true;
          details = `Generated & saved ${savedQuestionsCount} valid questions (4 non-empty options each, correct_index in 0..3).`;

          // Prepare answers for Test 4: 3 right, 1 wrong
          createRes.data.questions.forEach((q, idx) => {
            if (idx < 3) {
              firstAttemptAnswers[q.id] = q.correct_index;
              expectedScore += 1;
            } else {
              firstAttemptAnswers[q.id] = (q.correct_index + 1) % 4;
            }
          });
        } else {
          details = `Failed saving generated quiz: ${createRes.error}`;
        }
      } else {
        details = 'Generated questions failed 4-option / correct_index structural check.';
      }
    } else {
      details = `Generation failed: ${genRes.error}`;
    }

    results.push({
      id: 'T3',
      name: 'Valid notes produce a valid quiz (4 options, valid correct_index)',
      passed,
      details,
    });
  }

  // 4. Score calculated correctly on submission
  {
    let passed = false;
    let details = '';
    if (!savedQuizId) {
      details = 'Skipped because Test 3 did not create a quiz.';
    } else {
      const startRes = await startAttempt(testAdapter, userA, savedQuizId);
      if (!startRes.ok) {
        details = `Failed starting attempt: ${startRes.error}`;
      } else {
        const submitRes = await submitAttempt(
          testAdapter,
          userA,
          startRes.data.id,
          firstAttemptAnswers
        );
        if (
          submitRes.ok &&
          submitRes.data.attempt.score === expectedScore &&
          submitRes.data.attempt.total === savedQuestionsCount &&
          submitRes.data.attempt.status === 'submitted'
        ) {
          // Verify duplicate submission is also blocked
          const dupRes = await submitAttempt(
            testAdapter,
            userA,
            startRes.data.id,
            firstAttemptAnswers
          );
          if (!dupRes.ok) {
            passed = true;
            details = `Scored ${submitRes.data.attempt.score}/${submitRes.data.attempt.total} accurately and blocked duplicate submission.`;
          } else {
            details = 'Score matched, but duplicate submission was not blocked.';
          }
        } else {
          details = submitRes.ok
            ? `Expected ${expectedScore}/${savedQuestionsCount}, got ${submitRes.data.attempt.score}/${submitRes.data.attempt.total}.`
            : `Submission failed: ${submitRes.error}`;
        }
      }
    }

    results.push({
      id: 'T4',
      name: 'Score calculated correctly on submission',
      passed,
      details,
    });
  }

  // 5. User cannot read another user's quiz
  {
    let passed = false;
    let details = '';
    if (!savedQuizId) {
      details = 'Skipped because Test 3 did not create a quiz.';
    } else {
      const crossRead = await getQuiz(testAdapter, userB, savedQuizId);
      if (!crossRead.ok && crossRead.error.includes('PERMISSION_DENIED')) {
        passed = true;
        details = `Blocked cross-user access for ${userB}: "${crossRead.error}"`;
      } else {
        details = crossRead.ok
          ? 'SECURITY FAILURE: User B was able to read User A\'s quiz!'
          : `Unexpected error: ${crossRead.error}`;
      }
    }

    results.push({
      id: 'T5',
      name: "User cannot read another user's quiz",
      passed,
      details,
    });
  }

  // 6. Unanswered submission blocked
  {
    let passed = false;
    let details = '';
    if (!savedQuizId) {
      details = 'Skipped because Test 3 did not create a quiz.';
    } else {
      const startRes = await startAttempt(testAdapter, userA, savedQuizId);
      if (!startRes.ok) {
        details = `Failed starting attempt: ${startRes.error}`;
      } else {
        // Submit only 1 answer instead of all 4
        const partialKeys = Object.keys(firstAttemptAnswers).slice(0, 1);
        const partialAnswers: Record<string, number> = {};
        for (const k of partialKeys) {
          partialAnswers[k] = firstAttemptAnswers[k];
        }
        const submitRes = await submitAttempt(
          testAdapter,
          userA,
          startRes.data.id,
          partialAnswers
        );
        if (!submitRes.ok && submitRes.error.toLowerCase().includes('answer all questions')) {
          passed = true;
          details = `Blocked partial submission: "${submitRes.error}"`;
        } else {
          details = submitRes.ok
            ? 'Partial submission succeeded unexpectedly!'
            : `Unexpected error: ${submitRes.error}`;
        }
      }
    }

    results.push({
      id: 'T6',
      name: 'Unanswered submission blocked',
      passed,
      details,
    });
  }

  testAdapter.clearAll();
  return results;
}
