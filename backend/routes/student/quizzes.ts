import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import type { ActiveStudentIdentity } from "../../utils/student-identity";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentQuizAttemptCreateSchema,
  studentQuizAttemptParamsSchema,
  studentQuizListQuerySchema,
  studentQuizResultsQuerySchema,
} from "../../validations";
import type {
  StudentPracticeQuiz,
  StudentQuizAttempt,
  StudentQuizAttemptCreatePayload,
  StudentQuizAttemptListResponse,
  StudentQuizAttemptResponse,
  StudentQuizAttemptResult,
  StudentQuizDifficulty,
  StudentQuizListResponse,
  StudentQuizStoredQuestion,
} from "../../../shared/student-quizzes";

interface PracticeQuizRow {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  questions_json: string;
  difficulty: StudentQuizDifficulty;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentQuizListFilters {
  courseId?: string;
}

const QUIZ_COLS = `pq.id,
  pq.course_id,
  c.name AS course_name,
  pq.title,
  pq.questions_json,
  pq.difficulty,
  pq.school_id,
  pq.created_at,
  pq.updated_at`;

const ATTEMPT_COLS = `qa.id,
  qa.quiz_id,
  pq.title AS quiz_title,
  qa.student_id,
  qa.answers_json,
  qa.score,
  qa.total_questions,
  qa.completed_at,
  qa.school_id`;

const storedQuizQuestionSchema = z
  .object({
    question: z.string().trim().min(1),
    options: z.array(z.string().trim().min(1)).min(1),
    correct_index: z.number().int().nonnegative(),
    explanation: z.string().trim().nullable().optional(),
  })
  .passthrough();

const storedQuizQuestionsSchema = z.array(storedQuizQuestionSchema).min(1);
type StoredQuizQuestionInput = z.infer<typeof storedQuizQuestionSchema>;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function requireActiveStudent(req: AuthRequest): ActiveStudentIdentity {
  const student = getActiveStudentIdentity(req);
  if (!student) {
    throw new AppError("Student profile not found", 404);
  }
  return student;
}

function readStoredQuestion(
  value: StoredQuizQuestionInput,
  index: number,
): StudentQuizStoredQuestion {
  if (value.correct_index >= value.options.length) {
    throw new AppError(`Quiz question ${index + 1} answer key is malformed`, 500);
  }

  const explanation =
    typeof value.explanation === "string" && value.explanation.trim()
      ? value.explanation.trim()
      : null;

  return {
    question: value.question,
    options: value.options,
    correct_index: value.correct_index,
    explanation,
  };
}

function parseStoredQuestions(raw: string): StudentQuizStoredQuestion[] {
  const parsedJson = (() => {
    try {
      return JSON.parse(raw);
    } catch {
      throw new AppError("Quiz data is malformed", 500);
    }
  })();

  const parsed = storedQuizQuestionsSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new AppError("Quiz data is malformed", 500);
  }

  return parsed.data.map((item, index) => readStoredQuestion(item, index));
}

function toStudentPracticeQuiz(row: PracticeQuizRow): StudentPracticeQuiz {
  const questions = parseStoredQuestions(row.questions_json);
  return {
    id: row.id,
    course_id: row.course_id,
    course_name: row.course_name,
    title: row.title,
    questions: questions.map((question) => ({
      question: question.question,
      options: question.options,
      explanation: question.explanation,
    })),
    question_count: questions.length,
    difficulty: row.difficulty,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function listAccessibleQuizzes(
  studentId: string,
  schoolId: string,
  filters: StudentQuizListFilters,
): StudentPracticeQuiz[] {
  const whereParts = ["pq.school_id = ?"];
  const params: string[] = [schoolId];

  if (filters.courseId) {
    whereParts.push("pq.course_id = ?");
    params.push(filters.courseId);
  }

  const rows = db
    .prepare(
      `SELECT ${QUIZ_COLS}
       FROM practice_quizzes pq
       INNER JOIN courses c
         ON c.id = pq.course_id
        AND c.school_id = pq.school_id
       WHERE ${whereParts.join(" AND ")}
         AND EXISTS (
           SELECT 1
           FROM enrollments e
           WHERE e.course_id = pq.course_id
             AND e.school_id = pq.school_id
             AND e.student_id = ?
             AND e.status = 'active'
         )
       ORDER BY pq.created_at DESC, pq.id DESC
       LIMIT 50`,
    )
    .all(...params, studentId) as PracticeQuizRow[];

  return rows.map(toStudentPracticeQuiz);
}

function getAccessibleQuiz(
  quizId: string,
  studentId: string,
  schoolId: string,
): PracticeQuizRow | undefined {
  return db
    .prepare(
      `SELECT ${QUIZ_COLS}
       FROM practice_quizzes pq
       INNER JOIN courses c
         ON c.id = pq.course_id
        AND c.school_id = pq.school_id
       WHERE pq.id = ?
         AND pq.school_id = ?
         AND EXISTS (
           SELECT 1
           FROM enrollments e
           WHERE e.course_id = pq.course_id
             AND e.school_id = pq.school_id
             AND e.student_id = ?
             AND e.status = 'active'
         )
       LIMIT 1`,
    )
    .get(quizId, schoolId, studentId) as PracticeQuizRow | undefined;
}

function validateAnswersAgainstQuiz(
  questions: StudentQuizStoredQuestion[],
  answers: number[],
): void {
  if (answers.length !== questions.length) {
    throw new AppError("Answers must match the quiz question count", 400);
  }

  answers.forEach((answer, index) => {
    if (answer >= questions[index].options.length) {
      throw new AppError(`Answer ${index + 1} is outside the option range`, 400);
    }
  });
}

function scoreAttempt(
  questions: StudentQuizStoredQuestion[],
  answers: number[],
): StudentQuizAttemptResult["feedback"] {
  return questions.map((question, index) => ({
    question: question.question,
    your_answer: answers[index] ?? null,
    correct_index: question.correct_index,
    correct: question.correct_index === answers[index],
    explanation: question.explanation,
  }));
}

function getStoredQuizAttempt(
  attemptId: string,
  schoolId: string,
): StudentQuizAttempt {
  const attempt = db
    .prepare(
      `SELECT ${ATTEMPT_COLS}
       FROM quiz_attempts qa
       INNER JOIN practice_quizzes pq
         ON pq.id = qa.quiz_id
        AND pq.school_id = qa.school_id
       WHERE qa.id = ?
         AND qa.school_id = ?
       LIMIT 1`,
    )
    .get(attemptId, schoolId) as StudentQuizAttempt | undefined;

  if (!attempt) {
    throw new AppError("Quiz attempt could not be loaded", 500);
  }

  return attempt;
}

// GET /api/student/quizzes - available quizzes from active enrolled courses
router.get(
  "/",
  validate(studentQuizListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentQuizListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const courseId =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;

    res.json({
      status: "success",
      data: listAccessibleQuizzes(student.id, schoolId, { courseId }),
    });
  }),
);

// GET /api/student/quizzes/results - attempts for the signed-in active student
router.get(
  "/results",
  validate(studentQuizResultsQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentQuizAttemptListResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        res.json({ status: "success", data: [] });
        return;
      }

      const attempts = db
        .prepare(
          `SELECT ${ATTEMPT_COLS}
         FROM quiz_attempts qa
         INNER JOIN practice_quizzes pq
           ON pq.id = qa.quiz_id
          AND pq.school_id = qa.school_id
         WHERE qa.student_id = ?
           AND qa.school_id = ?
         ORDER BY qa.completed_at DESC, qa.id DESC
         LIMIT 100`,
        )
        .all(student.id, schoolId) as StudentQuizAttempt[];

      res.json({ status: "success", data: attempts });
    },
  ),
);

// POST /api/student/quizzes/:id/attempt - submit answers for an accessible quiz
router.post(
  "/:id/attempt",
  validate(studentQuizAttemptParamsSchema),
  validate(studentQuizAttemptCreateSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentQuizAttemptResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = requireActiveStudent(req);
      const quiz = getAccessibleQuiz(req.params.id, student.id, schoolId);

      if (!quiz) {
        throw new AppError("Quiz not found", 404);
      }

      const body = req.body as StudentQuizAttemptCreatePayload;
      const questions = parseStoredQuestions(quiz.questions_json);
      validateAnswersAgainstQuiz(questions, body.answers);

      const feedback = scoreAttempt(questions, body.answers);
      const score = feedback.filter((item) => item.correct).length;
      const attemptId = uuidv4();

      db.prepare(
        `INSERT INTO quiz_attempts (
         id,
         quiz_id,
         student_id,
         answers_json,
         score,
         total_questions,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        attemptId,
        quiz.id,
        student.id,
        JSON.stringify(body.answers),
        score,
        questions.length,
        schoolId,
      );

      const attempt = getStoredQuizAttempt(attemptId, schoolId);
      const data: StudentQuizAttemptResult = {
        ...attempt,
        percentage: Math.round((attempt.score / attempt.total_questions) * 100),
        feedback,
      };

      res.status(201).json({ status: "success", data });
    },
  ),
);

export default router;
