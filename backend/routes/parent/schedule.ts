import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { listGuardianChildIds } from "../../services/guardian-access";
import { requireTimetableSchoolId } from "../../services/timetable-conflicts";
import { catchAsync } from "../../utils/error-handler";

export interface ParentScheduleRow {
  id: string;
  student_id: string;
  student_name: string | null;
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

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/schedule - timetable slots for linked children by enrollment.
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const ids = listGuardianChildIds(req.user, "schedule");

    if (ids.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = ids.map(() => "?").join(", ");
    const rows = db
      .prepare(
        `SELECT tt.id, e.student_id, s.name AS student_name,
                tt.course_id, c.name AS course_name, tt.teacher_id,
                u.name AS teacher_name, tt.room, tt.day_of_week, tt.period,
                tt.start_time, tt.end_time, tt.school_id, tt.created_at
         FROM timetable_slots tt
         INNER JOIN enrollments e
           ON e.course_id = tt.course_id
          AND e.school_id = tt.school_id
          AND e.status = 'active'
         INNER JOIN students s
           ON s.id = e.student_id
          AND s.school_id = tt.school_id
         LEFT JOIN courses c
           ON c.id = tt.course_id
          AND c.school_id = tt.school_id
         LEFT JOIN users u
           ON u.id = tt.teacher_id
          AND u.school_id = tt.school_id
         WHERE e.student_id IN (${placeholders})
           AND tt.school_id = ?
         ORDER BY s.name ASC, tt.day_of_week ASC, tt.period ASC`,
      )
      .all(...ids, schoolId) as ParentScheduleRow[];

    res.json({ status: "success", data: rows });
  }),
);

export default router;
