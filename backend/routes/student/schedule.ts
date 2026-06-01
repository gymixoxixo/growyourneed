import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { requireTimetableSchoolId } from "../../services/timetable-conflicts";
import { catchAsync } from "../../utils/error-handler";

interface TimetableRow {
  id: string;
  course_id: string | null;
  course_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  day_of_week: string;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
}

const COLS = `tt.id, tt.course_id, c.name AS course_name, tt.teacher_id,
  u.name AS teacher_name, tt.room, tt.day_of_week, tt.period,
  tt.start_time, tt.end_time, tt.school_id, tt.created_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/schedule — timetable for courses student is enrolled in
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, schoolId) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    // Get enrolled course IDs
    const enrolled = db
      .prepare(
        `SELECT course_id
         FROM enrollments
         WHERE student_id = ? AND school_id = ? AND status = 'active'`,
      )
      .all(student.id, schoolId) as { course_id: string }[];

    if (!enrolled.length) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = enrolled.map(() => "?").join(",");
    const courseIds = enrolled.map((e) => e.course_id);

    const schedule = db
      .prepare(
        `SELECT ${COLS}
         FROM timetable_slots tt
         LEFT JOIN courses c ON tt.course_id = c.id AND tt.school_id = c.school_id
         LEFT JOIN users u ON tt.teacher_id = u.id AND tt.school_id = u.school_id
         WHERE tt.school_id = ? AND tt.course_id IN (${placeholders})
         ORDER BY tt.day_of_week ASC, tt.period ASC`,
      )
      .all(schoolId, ...courseIds) as TimetableRow[];

    res.json({ status: "success", data: schedule });
  }),
);

export default router;
