import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { studentScheduleListQuerySchema } from "../../validations";
import type {
  StudentScheduleListResponse,
  StudentTimetableSlot,
} from "../../../shared/student-schedule";

const TIMETABLE_COLS = `tt.id,
  tt.course_id,
  c.name AS course_name,
  tt.teacher_id,
  u.name AS teacher_name,
  tt.room,
  tt.day_of_week,
  tt.period,
  tt.start_time,
  tt.end_time,
  tt.school_id,
  tt.created_at,
  tt.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/schedule - timetable for active enrolled courses
router.get(
  "/",
  validate(studentScheduleListQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentScheduleListResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        res.json({ status: "success", data: [] });
        return;
      }

      const schedule = db
        .prepare(
          `SELECT ${TIMETABLE_COLS}
         FROM timetable_slots tt
         INNER JOIN courses c
           ON c.id = tt.course_id
          AND c.school_id = tt.school_id
         LEFT JOIN users u
           ON u.id = tt.teacher_id
          AND u.school_id = tt.school_id
         WHERE tt.school_id = ?
           AND EXISTS (
             SELECT 1
             FROM enrollments e
             WHERE e.course_id = tt.course_id
               AND e.school_id = tt.school_id
               AND e.student_id = ?
               AND e.status = 'active'
           )
         ORDER BY CASE tt.day_of_week
                    WHEN 'monday' THEN 1
                    WHEN 'tuesday' THEN 2
                    WHEN 'wednesday' THEN 3
                    WHEN 'thursday' THEN 4
                    WHEN 'friday' THEN 5
                    WHEN 'saturday' THEN 6
                    WHEN 'sunday' THEN 7
                    ELSE 8
                  END,
                  tt.period ASC,
                  tt.start_time ASC`,
        )
        .all(schoolId, student.id) as StudentTimetableSlot[];

      res.json({ status: "success", data: schedule });
    },
  ),
);

export default router;
