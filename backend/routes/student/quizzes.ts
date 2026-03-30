import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation?: string;
}

interface PracticeQuizRow {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  questions_json: string;
  difficulty: "easy" | "medium" | "hard";
  school_id: string;
  created_at: string;
}

interface QuizAttemptRow {
  id: string;
  quiz_id: string;
  quiz_title: string | null;
  student_id: string;
  answers_json: string;
  score: number;
  total_questions: number;
  completed_at: string;
  school_id: string;
}

interface StudentRow {
  id: string;
}

function getStudent(email: string, schoolId: string): StudentRow | undefined {
  return db
    .prepare(
      "SELECT id FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
    )
    .get(email, schoolId) as StudentRow | undefined;
}

const router = Router();
router.use(protect);

// GET /api/student/quizzes — available quizzes (optionally filtered by course)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const courseId = req.query.course_id as string | undefined;
    const quizzes = courseId
      ? (db
          .prepare(
            `SELECT pq.*, c.name AS course_name
             FROM practice_quizzes pq
             LEFT JOIN courses c ON pq.course_id = c.id
             WHERE pq.course_id = ? AND pq.school_id = ?
             ORDER BY pq.created_at DESC`,
          )
          .all(courseId, req.user.school_id) as PracticeQuizRow[])
      : (db
          .prepare(
            `SELECT pq.*, c.name AS course_name
             FROM practice_quizzes pq
             LEFT JOIN courses c ON pq.course_id = c.id
             WHERE pq.school_id = ?
             ORDER BY pq.created_at DESC LIMIT 50`,
          )
          .all(req.user.school_id) as PracticeQuizRow[]);

    // Strip correct_index from questions before sending
    const safe = quizzes.map((q) => {
      let questions: QuizQuestion[] = [];
      try {
        questions = JSON.parse(q.questions_json) as QuizQuestion[];
      } catch {
        questions = [];
      }
      return {
        ...q,
        questions: questions.map(({ correct_index: _ci, ...rest }) => rest),
        question_count: questions.length,
      };
    });
    res.json({ status: "success", data: safe });
  }),
);

// GET /api/student/quizzes/results — my quiz attempts
router.get(
  "/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }
    const attempts = db
      .prepare(
        `SELECT qa.*, pq.title AS quiz_title
         FROM quiz_attempts qa
         LEFT JOIN practice_quizzes pq ON qa.quiz_id = pq.id
         WHERE qa.student_id = ? AND qa.school_id = ?
         ORDER BY qa.completed_at DESC LIMIT 100`,
      )
      .all(student.id, req.user.school_id) as QuizAttemptRow[];
    res.json({ status: "success", data: attempts });
  }),
);

// POST /api/student/quizzes/:id/attempt — submit quiz answers
router.post(
  "/:id/attempt",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const quiz = db
      .prepare(
        `SELECT id, questions_json FROM practice_quizzes WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | { id: string; questions_json: string }
      | undefined;
    if (!quiz) throw new AppError("Quiz not found", 404);

    const { answers } = req.body as { answers: number[] };
    if (!Array.isArray(answers))
      throw new AppError("Answers array required", 400);

    let questions: QuizQuestion[] = [];
    try {
      questions = JSON.parse(quiz.questions_json) as QuizQuestion[];
    } catch {
      throw new AppError("Quiz data is malformed", 500);
    }

    const score = answers.reduce((acc, ans, idx) => {
      return acc + (questions[idx]?.correct_index === ans ? 1 : 0);
    }, 0);

    const attemptId = uuidv4();
    db.prepare(
      `INSERT INTO quiz_attempts (id, quiz_id, student_id, answers_json, score, total_questions, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      attemptId,
      quiz.id,
      student.id,
      JSON.stringify(answers),
      score,
      questions.length,
      req.user.school_id,
    );

    // Return with explanations and correct answers now
    const feedback = questions.map((q, idx) => ({
      question: q.question,
      your_answer: answers[idx] ?? null,
      correct_index: q.correct_index,
      correct: q.correct_index === answers[idx],
      explanation: q.explanation ?? null,
    }));

    res.status(201).json({
      status: "success",
      data: {
        id: attemptId,
        score,
        total_questions: questions.length,
        percentage: Math.round((score / questions.length) * 100),
        feedback,
      },
    });
  }),
);

export default router;
