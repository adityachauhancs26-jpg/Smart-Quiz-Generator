import {
  createAnnouncement,
  createCustomMockQuiz,
  createQuiz,
  deleteAnnouncement,
  generateQuiz,
  generateStudentExamMock,
  getAnnouncements,
  getPublishedQuizzes,
  getQuiz,
  getQuizzes,
  getStudentProgress,
  setQuizPublished,
  startAttempt,
  submitAttempt,
  updateQuizSettings,
} from '../services/quizService.ts';
import { SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC } from '../services/sampleData.ts';
import { LocalStorageQuizAdapter } from '../services/storage/localStorageAdapter.ts';
import { getCorrectIndices, type TestCaseResult } from '../shared/types.ts';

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
  let firstAttemptAnswers: Record<string, number | number[]> = {};
  let expectedScore = 0;
  {
    const genRes = await generateQuiz(SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC, 4, true, 'mixed');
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
            getCorrectIndices(q).length >= 1 &&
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
          details = `Generated & saved ${savedQuestionsCount} valid questions (4 non-empty options each, valid correct indices).`;

          // Prepare answers for Test 4: 3 right, 1 wrong
          createRes.data.questions.forEach((q, idx) => {
            const correct = getCorrectIndices(q);
            if (idx < 3) {
              firstAttemptAnswers[q.id] = correct;
              expectedScore += 1;
            } else {
              const wrongIdx = [0, 1, 2, 3].find((i) => !correct.includes(i)) ?? (q.correct_index + 1) % 4;
              firstAttemptAnswers[q.id] = [wrongIdx];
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
        const partialAnswers: Record<string, number | number[]> = {};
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

  // 7. Multiple-correct-answer quiz supports exact-set scoring
  {
    let passed = false;
    let details = '';
    const genRes = await generateQuiz(SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TOPIC, 3, true, 'multiple');
    if (!genRes.ok) {
      details = `Multi-correct generation failed: ${genRes.error}`;
    } else {
      const allMulti = genRes.data.questions.every((q) => getCorrectIndices(q).length >= 2);
      if (!allMulti) {
        details = 'Expected all generated questions in "multiple" mode to have >= 2 correct indices.';
      } else {
        const createRes = await createQuiz(testAdapter, userA, {
          topic: `${SAMPLE_NOTES_TOPIC} (Multi)`,
          source_text: SAMPLE_NOTES_TEXT,
          source_mode: genRes.data.sourceMode,
          questions: genRes.data.questions,
        });
        if (!createRes.ok) {
          details = `Failed saving multi-correct quiz: ${createRes.error}`;
        } else {
          const startRes = await startAttempt(testAdapter, userA, createRes.data.quiz.id);
          if (!startRes.ok) {
            details = `Failed starting multi-correct attempt: ${startRes.error}`;
          } else {
            const qs = createRes.data.questions;
            const multiAnswers: Record<string, number[]> = {
              // Q0: exact match -> 1 pt
              [qs[0].id]: getCorrectIndices(qs[0]),
              // Q1: partial subset (only 1 of >=2) -> 0 pts
              [qs[1].id]: [getCorrectIndices(qs[1])[0]],
              // Q2: superset (extra wrong option) -> 0 pts
              [qs[2].id]: [
                ...getCorrectIndices(qs[2]),
                [0, 1, 2, 3].find((i) => !getCorrectIndices(qs[2]).includes(i)) ?? 0,
              ],
            };
            const submitRes = await submitAttempt(
              testAdapter,
              userA,
              startRes.data.id,
              multiAnswers
            );
            if (submitRes.ok && submitRes.data.attempt.score === 1 && submitRes.data.attempt.total === 3) {
              passed = true;
              details = 'Exact-set match scored 1/3; partial subset and superset both scored 0.';
            } else {
              details = submitRes.ok
                ? `Expected exact-set score 1/3, got ${submitRes.data.attempt.score}/${submitRes.data.attempt.total}.`
                : `Submission failed: ${submitRes.error}`;
            }
          }
        }
      }
    }

    results.push({
      id: 'T7',
      name: 'Multiple-correct-answer exact-set scoring',
      passed,
      details,
    });
  }

  // 8. Teacher creates timed published mock test without API key; student can browse and start it
  let teacherMockId = '';
  {
    let passed = false;
    let details = '';
    const teacherId = 'test_teacher_1';
    const studentId = 'test_student_1';
    const createMockRes = await createCustomMockQuiz(testAdapter, teacherId, {
      topic: 'JEE Electrostatics Timed Mock',
      exam_category: 'JEE',
      time_limit_minutes: 25,
      instructions: 'Answer both questions within 25 minutes.',
      is_published: true,
      author_name: 'Prof. Sharma',
      author_role: 'teacher',
      questions: [
        {
          stem: 'SI unit of electric flux is:',
          options: ['N*m^2/C', 'N/C', 'J/C', 'C/m^2'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'Flux = E * A = (N/C) * m^2.',
        },
        {
          stem: 'Which statements hold for electrostatic equilibrium in a conductor? (Select all that apply)',
          options: [
            'Electric field inside the bulk is zero.',
            'Excess charge resides on the outer surface.',
            'Potential varies steeply inside the bulk.',
            'Magnetic monopoles accumulate at corners.',
          ],
          correct_index: 0,
          correct_indices: [0, 1],
          explanation: 'In electrostatic equilibrium, E = 0 inside and net charge stays on the surface.',
        },
      ],
    });

    if (!createMockRes.ok) {
      details = `Teacher mock creation failed: ${createMockRes.error}`;
    } else {
      teacherMockId = createMockRes.data.quiz.id;
      const pubRes = await getPublishedQuizzes(testAdapter, studentId);
      const found = pubRes.ok && pubRes.data.some((q) => q.id === teacherMockId && q.time_limit_minutes === 25);
      const studentRead = await getQuiz(testAdapter, studentId, teacherMockId);
      if (found && studentRead.ok && studentRead.data.questions.length === 2) {
        passed = true;
        details = 'Published 25-min JEE mock test visible to student and readable with 2 questions.';
      } else {
        details = 'Published mock test was not discoverable or readable by student.';
      }
    }

    results.push({
      id: 'T8',
      name: 'Teacher creates timed published mock test for students',
      passed,
      details,
    });
  }

  // 9. Timed quiz auto-submit grades answered questions and marks unanswered as incorrect
  {
    let passed = false;
    let details = '';
    if (!teacherMockId) {
      details = 'Skipped because Test 8 did not create a mock test.';
    } else {
      const studentId = 'test_student_1';
      const startRes = await startAttempt(testAdapter, studentId, teacherMockId);
      const quizRes = await getQuiz(testAdapter, studentId, teacherMockId);
      if (!startRes.ok || !quizRes.ok) {
        details = 'Could not start timed mock attempt.';
      } else {
        const firstQ = quizRes.data.questions[0];
        const partialAnswers = {
          [firstQ.id]: getCorrectIndices(firstQ),
        };
        const submitRes = await submitAttempt(
          testAdapter,
          studentId,
          startRes.data.id,
          partialAnswers,
          { allowPartialOnTimeout: true }
        );
        if (
          submitRes.ok &&
          submitRes.data.attempt.score === 1 &&
          submitRes.data.attempt.total === 2 &&
          submitRes.data.items[0].is_correct === true &&
          submitRes.data.items[1].is_correct === false
        ) {
          passed = true;
          details = 'Timed auto-submit scored 1/2 (1 answered right, 1 unanswered marked wrong).';
        } else {
          details = submitRes.ok
            ? `Unexpected timeout score: ${submitRes.data.attempt.score}/${submitRes.data.attempt.total}`
            : `Timeout submission failed: ${submitRes.error}`;
        }
      }
    }

    results.push({
      id: 'T9',
      name: 'Timed quiz partial auto-submit on timeout',
      passed,
      details,
    });
  }

  // 10. Teacher can update test title, category, timer duration, and publish status for students
  {
    let passed = false;
    let details = '';
    if (!teacherMockId) {
      details = 'Skipped because Test 8 did not create a mock test.';
    } else {
      const teacherId = 'test_teacher_1';
      const studentId = 'test_student_1';
      const updateRes = await updateQuizSettings(testAdapter, teacherId, teacherMockId, {
        topic: 'JEE Electrostatics Full Timed Paper',
        exam_category: 'Board Exams',
        time_limit_minutes: 45,
        is_published: true,
      });
      const pubRes = await getPublishedQuizzes(testAdapter, studentId);
      const updatedSummary = pubRes.ok ? pubRes.data.find((q) => q.id === teacherMockId) : undefined;
      if (
        updateRes.ok &&
        updatedSummary &&
        updatedSummary.topic === 'JEE Electrostatics Full Timed Paper' &&
        updatedSummary.exam_category === 'Board Exams' &&
        updatedSummary.time_limit_minutes === 45
      ) {
        passed = true;
        details = 'Teacher updated title, exam category, and timer to 45 min; students see updated test.';
      } else {
        details = updateRes.ok
          ? 'Updated test settings were not reflected in student Mock Tests.'
          : `Failed updating test settings: ${updateRes.error}`;
      }
    }

    results.push({
      id: 'T10',
      name: 'Teacher updates test title, category, and timer for students',
      passed,
      details,
    });
  }

  // 11. Teacher sets custom question count (3) and negative marking (+4 / -1); skipped earns 0
  {
    let passed = false;
    let details = '';
    const teacherId = 'test_teacher_neg';
    const studentId = 'test_student_neg';
    const createNegRes = await createCustomMockQuiz(testAdapter, teacherId, {
      topic: 'JEE Negative Marking Mock',
      exam_category: 'JEE',
      time_limit_minutes: 0,
      marks_per_question: 4,
      negative_marks: 1,
      instructions: '+4 right, -1 wrong, 0 skipped',
      is_published: true,
      author_name: 'Prof. Rao',
      author_role: 'teacher',
      questions: [
        {
          stem: 'Derivative of sin(x) is:',
          options: ['cos(x)', '-cos(x)', 'sin(x)', 'sec^2(x)'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'd/dx[sin(x)] = cos(x).',
        },
        {
          stem: 'Unit of electric charge is:',
          options: ['Coulomb', 'Volt', 'Ohm', 'Watt'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'Charge is measured in Coulombs.',
        },
        {
          stem: 'Speed of light in vacuum is approximately:',
          options: ['3 x 10^8 m/s', '3 x 10^6 m/s', '3 x 10^5 m/s', '3 x 10^10 m/s'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'c ≈ 3 x 10^8 m/s.',
        },
      ],
    });

    if (!createNegRes.ok) {
      details = `Failed creating negative-marking mock: ${createNegRes.error}`;
    } else {
      const qs = createNegRes.data.questions;
      const startRes = await startAttempt(testAdapter, studentId, createNegRes.data.quiz.id);
      if (!startRes.ok) {
        details = `Failed starting attempt: ${startRes.error}`;
      } else {
        // Q0 right (+4), Q1 wrong (-1), Q2 skipped (0) => net 3 / 12 marks
        const answers: Record<string, number[]> = {
          [qs[0].id]: [0],
          [qs[1].id]: [1],
        };
        const submitRes = await submitAttempt(testAdapter, studentId, startRes.data.id, answers);
        if (
          submitRes.ok &&
          submitRes.data.attempt.score === 1 &&
          submitRes.data.attempt.total === 3 &&
          submitRes.data.attempt.marks_scored === 3 &&
          submitRes.data.attempt.max_marks === 12
        ) {
          passed = true;
          details =
            'Scored 3/12 marks accurately (1 right +4, 1 wrong -1, 1 skipped 0 with partial submit allowed).';
        } else {
          details = submitRes.ok
            ? `Expected 3/12 marks (1/3 right), got ${submitRes.data.attempt.marks_scored}/${submitRes.data.attempt.max_marks} (${submitRes.data.attempt.score}/${submitRes.data.attempt.total}).`
            : `Submission failed: ${submitRes.error}`;
        }
      }
    }

    results.push({
      id: 'T11',
      name: 'Negative marking (+4 / -1 / 0 skipped) calculates net marks accurately',
      passed,
      details,
    });
  }

  // 12. Students can create private personal mock tests, but cannot publish or access Teacher Portal controls
  {
    let passed = false;
    let details = '';
    const studentId = 'test_student_self_mock';

    // Allowed: private student personal mock test (is_published: false)
    const privateMock = await createCustomMockQuiz(testAdapter, studentId, {
      topic: 'Student Self-Practice Physics Mock',
      exam_category: 'JEE',
      time_limit_minutes: 20,
      marks_per_question: 2,
      negative_marks: 0.5,
      is_published: false,
      author_name: 'Student',
      author_role: 'student',
      questions: [
        {
          stem: 'SI unit of force is:',
          options: ['Newton', 'Joule', 'Watt', 'Pascal'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'Force is measured in Newtons.',
        },
      ],
    });

    // Blocked: student trying to publish to Mock Tests Hub
    const publishCreateAttempt = await createCustomMockQuiz(testAdapter, studentId, {
      topic: 'Unauthorized Published Student Mock',
      exam_category: 'JEE',
      time_limit_minutes: 15,
      is_published: true,
      author_name: 'Student',
      author_role: 'student',
      questions: [
        {
          stem: '1 + 1 = ?',
          options: ['1', '2', '3', '4'],
          correct_index: 1,
          correct_indices: [1],
          explanation: '2',
        },
      ],
    });

    const publishAttempt = teacherMockId
      ? await setQuizPublished(testAdapter, 'test_teacher_1', teacherMockId, false, 'student')
      : { ok: false as const, data: null, error: 'PERMISSION_DENIED' };

    const settingsAttempt = teacherMockId
      ? await updateQuizSettings(
          testAdapter,
          'test_teacher_1',
          teacherMockId,
          { topic: 'Hacked Title', exam_category: 'JEE', time_limit_minutes: 5, is_published: false },
          'student'
        )
      : { ok: false as const, data: null, error: 'PERMISSION_DENIED' };

    const studentLibrary = await getQuizzes(testAdapter, studentId);
    const pubList = await getPublishedQuizzes(testAdapter, studentId);
    const inOwnLibrary =
      privateMock.ok &&
      studentLibrary.ok &&
      studentLibrary.data.some((q) => q.id === privateMock.data.quiz.id && !q.is_published);
    const leakedToPublic =
      privateMock.ok &&
      pubList.ok &&
      pubList.data.some((q) => q.id === privateMock.data.quiz.id);

    if (
      inOwnLibrary &&
      !leakedToPublic &&
      !publishCreateAttempt.ok &&
      publishCreateAttempt.error.includes('PERMISSION_DENIED') &&
      !publishAttempt.ok &&
      publishAttempt.error.includes('PERMISSION_DENIED') &&
      !settingsAttempt.ok &&
      settingsAttempt.error.includes('PERMISSION_DENIED')
    ) {
      passed = true;
      details =
        'Student created private timed mock test in My Quizzes without publishing; Teacher Portal publish & settings blocked.';
    } else {
      details = `inOwnLibrary=${inOwnLibrary}, leaked=${leakedToPublic}, publishCreateOk=${publishCreateAttempt.ok}, publishOk=${publishAttempt.ok}, settingsOk=${settingsAttempt.ok}`;
    }

    results.push({
      id: 'T12',
      name: 'Student personal mock tests work privately; Teacher Portal publishing remains blocked',
      passed,
      details,
    });
  }

  // 13. Teacher posts student notifications; students read notifications but cannot create or delete them
  {
    let passed = false;
    let details = '';
    const teacherId = 'test_teacher_1';
    const studentId = 'test_student_1';

    const postRes = await createAnnouncement(
      testAdapter,
      teacherId,
      {
        title: 'Sunday JEE Mock Test Schedule',
        message: 'Attempt the Electrostatics mock test before 6 PM. Marking: +4 / -1.',
        category: 'Schedule',
        authorName: 'Prof. Sharma',
        quizId: teacherMockId || undefined,
      },
      'teacher'
    );

    const studentReadRes = await getAnnouncements(testAdapter, studentId);
    const studentCreateAttempt = await createAnnouncement(
      testAdapter,
      studentId,
      {
        title: 'Fake Student Notice',
        message: 'Students should not be allowed to post notices.',
        category: 'General',
        authorName: 'Student',
      },
      'student'
    );
    const studentDeleteAttempt = postRes.ok
      ? await deleteAnnouncement(testAdapter, studentId, postRes.data.id, 'student')
      : { ok: false as const, data: null, error: 'PERMISSION_DENIED' };

    const teacherDeleteRes = postRes.ok
      ? await deleteAnnouncement(testAdapter, teacherId, postRes.data.id, 'teacher')
      : { ok: false as const, data: null, error: 'Missing announcement' };

    const afterDeleteRead = await getAnnouncements(testAdapter, studentId);

    const visibleToStudent =
      postRes.ok &&
      studentReadRes.ok &&
      studentReadRes.data.some(
        (a) =>
          a.id === postRes.data.id &&
          a.title === 'Sunday JEE Mock Test Schedule' &&
          a.category === 'Schedule'
      );
    const removedAfterDelete =
      postRes.ok &&
      afterDeleteRead.ok &&
      !afterDeleteRead.data.some((a) => a.id === postRes.data.id);

    if (
      visibleToStudent &&
      !studentCreateAttempt.ok &&
      studentCreateAttempt.error.includes('PERMISSION_DENIED') &&
      !studentDeleteAttempt.ok &&
      studentDeleteAttempt.error.includes('PERMISSION_DENIED') &&
      teacherDeleteRes.ok &&
      removedAfterDelete
    ) {
      passed = true;
      details =
        'Teacher posted and deleted exam notification; student read it cleanly while student create/delete actions were blocked.';
    } else {
      details = `visible=${visibleToStudent}, studentCreateOk=${studentCreateAttempt.ok}, studentDeleteOk=${studentDeleteAttempt.ok}, teacherDeleteOk=${teacherDeleteRes.ok}, removed=${removedAfterDelete}`;
    }

    results.push({
      id: 'T13',
      name: 'Teacher notifications readable by students; student create/delete blocked',
      passed,
      details,
    });
  }

  // 14. Student Progress aggregates completed attempts, accuracy, subject breakdown, and isolates users
  {
    let passed = false;
    let details = '';
    const progressStudent = 'test_student_progress_1';
    const otherStudent = 'test_student_progress_other';

    const emptyRes = await getStudentProgress(testAdapter, progressStudent);
    const personalRes = await createCustomMockQuiz(testAdapter, progressStudent, {
      topic: 'NEET Organic Chemistry Drill',
      exam_category: 'NEET',
      time_limit_minutes: 10,
      marks_per_question: 4,
      negative_marks: 1,
      is_published: false,
      author_name: 'Student',
      author_role: 'student',
      questions: [
        {
          stem: 'Hybridization of carbon in methane is:',
          options: ['sp3', 'sp2', 'sp', 'sp3d'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'Methane has 4 sigma bonds -> sp3.',
        },
        {
          stem: 'Functional group of ethanol is:',
          options: ['-OH', '-COOH', '-CHO', '-NH2'],
          correct_index: 0,
          correct_indices: [0],
          explanation: 'Alcohols contain the hydroxyl (-OH) group.',
        },
      ],
    });

    if (!emptyRes.ok || emptyRes.data.totalAttempts !== 0 || !personalRes.ok) {
      details = 'Failed initial progress baseline or personal quiz setup.';
    } else {
      const qs = personalRes.data.questions;
      const att1 = await startAttempt(testAdapter, progressStudent, personalRes.data.quiz.id);
      const att2 = await startAttempt(testAdapter, progressStudent, personalRes.data.quiz.id);
      const attTeacher = teacherMockId
        ? await startAttempt(testAdapter, progressStudent, teacherMockId)
        : null;

      if (att1.ok && att2.ok && (!attTeacher || attTeacher.ok)) {
        // Attempt 1: 1/2 right, 1/2 wrong (+4 - 1 = 3 / 8 marks = 38%)
        await submitAttempt(testAdapter, progressStudent, att1.data.id, {
          [qs[0].id]: [0],
          [qs[1].id]: [1],
        });
        // Attempt 2: 2/2 right (8 / 8 marks = 100%)
        await submitAttempt(testAdapter, progressStudent, att2.data.id, {
          [qs[0].id]: [0],
          [qs[1].id]: [0],
        });
        // Attempt 3: teacher mock (Board Exams from T10)
        if (attTeacher && attTeacher.ok) {
          const teacherQuiz = await getQuiz(testAdapter, progressStudent, teacherMockId);
          if (teacherQuiz.ok) {
            const tQs = teacherQuiz.data.questions;
            await submitAttempt(testAdapter, progressStudent, attTeacher.data.id, {
              [tQs[0].id]: getCorrectIndices(tQs[0]),
              [tQs[1].id]: getCorrectIndices(tQs[1]),
            });
          }
        }

        const fullProg = await getStudentProgress(testAdapter, progressStudent);
        const isolatedProg = await getStudentProgress(testAdapter, otherStudent);

        if (
          fullProg.ok &&
          isolatedProg.ok &&
          isolatedProg.data.totalAttempts === 0 &&
          fullProg.data.totalAttempts === (teacherMockId ? 3 : 2) &&
          fullProg.data.bestScorePct === 100 &&
          fullProg.data.categoryStats.some((c) => c.category === 'NEET' && c.attemptsCount === 2)
        ) {
          passed = true;
          details = `Aggregated ${fullProg.data.totalAttempts} attempts (${fullProg.data.uniqueTestsCount} papers), ${fullProg.data.overallAccuracyPct}% accuracy, ${fullProg.data.bestScorePct}% personal best, isolated per user.`;
        } else {
          details = fullProg.ok
            ? `Unexpected progress stats: attempts=${fullProg.data.totalAttempts}, best=${fullProg.data.bestScorePct}`
            : `Progress fetch failed: ${fullProg.error}`;
        }
      } else {
        details = 'Failed starting student attempts for progress verification.';
      }
    }

    results.push({
      id: 'T14',
      name: 'Student progress aggregates attempts, accuracy, subject stats, and isolates users',
      passed,
      details,
    });
  }

  // 15. Student automated exam mock generator (exam, subject, count, difficulty, timer — no manual question writing)
  {
    const mockGenStudent = 'test_exam_mock_student';
    const invalidRes = await generateStudentExamMock({
      exam: 'JEE',
      subject: '',
      count: 5,
      difficulty: 'Medium',
      mockMode: true,
    });

    const genRes = await generateStudentExamMock({
      exam: 'JEE',
      subject: 'Physics',
      topicFocus: 'Electrostatics',
      count: 6,
      difficulty: 'Hard',
      questionStyle: 'mixed',
      mockMode: true,
    });

    const multiOnlyRes = await generateStudentExamMock({
      exam: 'JEE',
      subject: 'Physics',
      count: 4,
      difficulty: 'Mixed',
      questionStyle: 'multiple',
      mockMode: true,
    });

    let passed = false;
    let details = '';

    if (invalidRes.ok) {
      details = 'Expected empty subject to be rejected by exam mock generator.';
    } else if (!genRes.ok) {
      details = `Exam mock generation failed: ${genRes.error}`;
    } else if (!multiOnlyRes.ok) {
      details = `Multi-select exam mock generation failed: ${multiOnlyRes.error}`;
    } else if (
      genRes.data.questions.length !== 6 ||
      genRes.data.pyqCount < 1 ||
      !genRes.data.questions.some((q) => getCorrectIndices(q).length >= 2) ||
      multiOnlyRes.data.questions.length !== 4 ||
      !multiOnlyRes.data.questions.every((q) => getCorrectIndices(q).length >= 2) ||
      !genRes.data.questions.every(
        (q) => q.stem.trim().length > 0 && q.options.length === 4 && q.explanation.trim().length > 0
      )
    ) {
      details = `Unexpected generated mock payload: mixedCount=${genRes.data.questions.length}, multiOnlyValid=${multiOnlyRes.data.questions.every((q) => getCorrectIndices(q).length >= 2)}`;
    } else {
      const saveRes = await createCustomMockQuiz(testAdapter, mockGenStudent, {
        topic: 'JEE Physics: Electrostatics (Hard)',
        exam_category: 'JEE',
        time_limit_minutes: 15,
        marks_per_question: 4,
        negative_marks: 1,
        instructions: genRes.data.blueprintSummary,
        source_mode: genRes.data.sourceMode,
        is_published: false,
        author_name: 'Student',
        author_role: 'student',
        questions: genRes.data.questions,
      });

      const saveMultiRes = await createCustomMockQuiz(testAdapter, mockGenStudent, {
        topic: 'JEE Physics Multi-Select Mock',
        exam_category: 'JEE',
        time_limit_minutes: 10,
        marks_per_question: 4,
        negative_marks: 1,
        instructions: multiOnlyRes.data.blueprintSummary,
        source_mode: multiOnlyRes.data.sourceMode,
        is_published: false,
        author_name: 'Student',
        author_role: 'student',
        questions: multiOnlyRes.data.questions,
      });

      const forbiddenPub = await createCustomMockQuiz(testAdapter, mockGenStudent, {
        topic: 'Student Attempt Publish Exam Mock',
        exam_category: 'JEE',
        is_published: true,
        author_role: 'student',
        questions: genRes.data.questions,
      });

      if (
        saveRes.ok &&
        saveMultiRes.ok &&
        saveRes.data.quiz.is_published === false &&
        saveRes.data.quiz.time_limit_minutes === 15 &&
        saveRes.data.questions.length === 6 &&
        !forbiddenPub.ok &&
        forbiddenPub.error.includes('PERMISSION_DENIED')
      ) {
        // Verify student can answer and score multi-correct mock questions cleanly
        const attRes = await startAttempt(testAdapter, mockGenStudent, saveMultiRes.data.quiz.id);
        if (attRes.ok) {
          const mQs = saveMultiRes.data.questions;
          const mAnswers: Record<string, number[]> = {};
          mQs.forEach((q, idx) => {
            const right = getCorrectIndices(q);
            // Answer first 3 with exact multi-set, last 1 with partial subset (marked wrong)
            mAnswers[q.id] = idx < 3 ? right : [right[0]];
          });
          const subRes = await submitAttempt(testAdapter, mockGenStudent, attRes.data.id, mAnswers);
          if (subRes.ok && subRes.data.attempt.score === 3 && subRes.data.attempt.marks_scored === 11) {
            passed = true;
            details = `Generated mixed (${genRes.data.questions.filter((q) => getCorrectIndices(q).length >= 2).length} MSQ) & multi-only (4 MSQ) JEE Physics mocks, scored multi-select attempt (3/4, 11/16 marks), and blocked student publish.`;
          } else {
            details = subRes.ok
              ? `Unexpected multi-select mock score: ${subRes.data.attempt.score}/4, marks=${subRes.data.attempt.marks_scored}`
              : `Multi-select attempt submission failed: ${subRes.error}`;
          }
        } else {
          details = `Failed starting multi-select student mock attempt: ${attRes.error}`;
        }
      } else {
        details = saveRes.ok
          ? 'Student publish restriction or multi-select save failed.'
          : `Failed saving generated exam mock: ${saveRes.error}`;
      }
    }

    results.push({
      id: 'T15',
      name: 'Student exam mock generator supports single & multiple-correct PYQ/AI mocks without manual question writing',
      passed,
      details,
    });
  }

  testAdapter.clearAll();
  return results;
}
