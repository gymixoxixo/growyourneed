import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface ExamRow {
  id: string;
  course_id: string | null;
  course_name: string | null;
  title: string;
  date: string | null;
  duration: number | null;
  total_marks: number;
  passing_marks: number;
  status: string;
  school_id: string;
  created_at: string;
}

interface ExamResultRow {
  id: string;
  exam_id: string;
  exam_title: string | null;
  student_id: string;
  marks_obtained: number;
  grade: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

const EXAM_COLS = `e.id, e.course_id, c.name AS course_name, e.title, e.date,
  e.duration, e.total_marks, e.passing_marks, e.status, e.school_id, e.created_at`;

const RESULT_COLS = `er.id, er.exam_id, ex.title AS exam_title, er.student_id,
  er.marks_obtained, er.grade, er.status, er.school_id, er.created_at`;

const router = Router();
router.use(protect);

// GET /api/student/exams — upcoming exams for enrolled courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, req.user.school_id) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const enrolled = db
      .prepare(
        "SELECT course_id FROM enrollments WHERE student_id = ? AND status = 'active'",
      )
      .all(student.id) as { course_id: string }[];

    if (!enrolled.length) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = enrolled.map(() => "?").join(",");
    const courseIds = enrolled.map((e) => e.course_id);

    const exams = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.school_id = ? AND e.course_id IN (${placeholders})
         ORDER BY e.date ASC`,
      )
      .all(req.user.school_id, ...courseIds) as ExamRow[];

    res.json({ status: "success", data: exams });
  }),
);

// GET /api/student/exams/results — own exam results
router.get(
  "/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, req.user.school_id) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const results = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results er
         LEFT JOIN exams ex ON er.exam_id = ex.id
         WHERE er.student_id = ? AND er.school_id = ?
         ORDER BY er.created_at DESC`,
      )
      .all(student.id, req.user.school_id) as ExamResultRow[];

    res.json({ status: "success", data: results });
  }),
);

export default router;
