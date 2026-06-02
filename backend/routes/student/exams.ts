import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import {
  VISIBLE_EXAM_RESULT_SQL,
  requireExamSchoolId,
} from "../../services/exam-access";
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
  marks_obtained: number | null;
  grade: string | null;
  status: string;
  publish_status: "published";
  published_at: string | null;
  school_id: string;
  created_at: string;
}

const EXAM_COLS = `e.id, e.course_id, c.name AS course_name, e.title, e.date,
  CAST((julianday('2000-01-01 ' || e.end_time) - julianday('2000-01-01 ' || e.start_time)) * 24 * 60 AS INTEGER) AS duration,
  e.max_marks AS total_marks, e.passing_marks, e.status, e.school_id, e.created_at`;

const RESULT_COLS = `er.id, er.exam_id, ex.title AS exam_title, er.student_id,
  er.marks_obtained, er.grade, er.status,
  COALESCE(er.publish_status, 'published') AS publish_status,
  er.published_at, er.school_id, er.created_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/exams — upcoming exams for enrolled courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, schoolId) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const enrolled = db
      .prepare(
        `SELECT course_id
         FROM enrollments
         WHERE student_id = ? AND school_id = ? AND status = 'active'`,
      )
      .all(student.id, schoolId) as { course_id: string }[];
    const courseIds = enrolled.map((e) => e.course_id);
    const placeholders = courseIds.map(() => "?").join(",");
    const legacyEnrollmentClause = courseIds.length
      ? ` OR (
           e.course_id IN (${placeholders})
           AND NOT EXISTS (
             SELECT 1
             FROM exam_attendees existing
             WHERE existing.exam_id = e.id
               AND existing.school_id = e.school_id
           )
         )`
      : "";

    const exams = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN exam_attendees ea
           ON ea.exam_id = e.id
          AND ea.student_id = ?
          AND ea.school_id = e.school_id
          AND ea.attendance_status != 'excused'
         WHERE e.school_id = ?
           AND (ea.id IS NOT NULL${legacyEnrollmentClause})
         ORDER BY e.date ASC`,
      )
      .all(student.id, schoolId, ...courseIds) as ExamRow[];

    res.json({ status: "success", data: exams });
  }),
);

// GET /api/student/exams/results — own exam results
router.get(
  "/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, schoolId) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const results = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results er
         LEFT JOIN exams ex ON er.exam_id = ex.id AND er.school_id = ex.school_id
         WHERE er.student_id = ? AND er.school_id = ?
           AND ${VISIBLE_EXAM_RESULT_SQL}
         ORDER BY er.created_at DESC`,
      )
      .all(student.id, schoolId) as ExamResultRow[];

    res.json({ status: "success", data: results });
  }),
);

export default router;
