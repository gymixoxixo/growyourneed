import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface ExamRow {
  id: string;
  title: string;
  course_id: string | null;
  course_name: string | null;
  exam_type: string;
  date: string;
  start_time: string;
  end_time: string;
  max_marks: number | null;
  room: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

interface ExamResultRow {
  id: string;
  exam_id: string;
  exam_title: string | null;
  student_id: string;
  student_name: string | null;
  marks_obtained: number | null;
  grade: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

const EXAM_COLS = `e.id, e.title, e.course_id, c.name AS course_name, e.exam_type,
  e.date, e.start_time, e.end_time, e.max_marks, e.room, e.status, e.school_id, e.created_at`;

const RESULT_COLS = `er.id, er.exam_id, e.title AS exam_title,
  er.student_id, s.name AS student_name, er.marks_obtained,
  er.grade, er.status, er.school_id, er.created_at`;

const router = Router();
router.use(protect);

// GET /api/parent/exams — upcoming exams for children's school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const exams = db
      .prepare(
        `SELECT ${EXAM_COLS} FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.school_id = ?
         ORDER BY e.date ASC`,
      )
      .all(req.user.school_id) as ExamRow[];

    res.json({ status: "success", data: exams });
  }),
);

// GET /api/parent/exams/results — exam results for all children
router.get(
  "/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        "SELECT id FROM students WHERE parent_email = ? AND school_id = ?",
      )
      .all(req.user.email, req.user.school_id) as { id: string }[];

    if (children.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = children.map(() => "?").join(", ");
    const ids = children.map((c) => c.id);

    const results = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results er
         LEFT JOIN exams e ON er.exam_id = e.id
         LEFT JOIN students s ON er.student_id = s.id
         WHERE er.student_id IN (${placeholders}) AND er.school_id = ?
         ORDER BY s.name ASC, er.created_at DESC`,
      )
      .all(...ids, req.user.school_id) as ExamResultRow[];

    res.json({ status: "success", data: results });
  }),
);

export default router;
