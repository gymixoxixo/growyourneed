import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface VirtualSessionRow {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string;
  teacher_name: string | null;
  title: string;
  session_url: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: "upcoming" | "live" | "ended" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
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

// GET /api/student/virtual-sessions — sessions for courses the student is enrolled in
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    // Get enrolled course IDs
    const enrolled = db
      .prepare(
        `SELECT course_id FROM enrollments WHERE student_id = ? AND school_id = ?`,
      )
      .all(student.id, req.user.school_id) as { course_id: string }[];
    const courseIds = enrolled.map((e) => e.course_id);

    if (courseIds.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = courseIds.map(() => "?").join(",");
    const sessions = db
      .prepare(
        `SELECT vs.*, c.name AS course_name, u.name AS teacher_name
         FROM virtual_sessions vs
         LEFT JOIN courses c ON vs.course_id = c.id
         LEFT JOIN users u ON vs.teacher_id = u.id
         WHERE vs.course_id IN (${placeholders}) AND vs.school_id = ?
           AND vs.status IN ('upcoming','live')
         ORDER BY vs.scheduled_at ASC LIMIT 50`,
      )
      .all(...courseIds, req.user.school_id) as VirtualSessionRow[];

    res.json({ status: "success", data: sessions });
  }),
);

// GET /api/student/virtual-sessions/all — all sessions (upcoming, live, ended)
router.get(
  "/all",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const enrolled = db
      .prepare(
        `SELECT course_id FROM enrollments WHERE student_id = ? AND school_id = ?`,
      )
      .all(student.id, req.user.school_id) as { course_id: string }[];
    const courseIds = enrolled.map((e) => e.course_id);

    if (courseIds.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = courseIds.map(() => "?").join(",");
    const sessions = db
      .prepare(
        `SELECT vs.*, c.name AS course_name, u.name AS teacher_name
         FROM virtual_sessions vs
         LEFT JOIN courses c ON vs.course_id = c.id
         LEFT JOIN users u ON vs.teacher_id = u.id
         WHERE vs.course_id IN (${placeholders}) AND vs.school_id = ?
         ORDER BY vs.scheduled_at DESC LIMIT 100`,
      )
      .all(...courseIds, req.user.school_id) as VirtualSessionRow[];

    res.json({ status: "success", data: sessions });
  }),
);

export default router;
