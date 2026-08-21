import { type Response, Router } from "express";
import type { StudentCourse, StudentCourseListResponse } from "../../../shared/student-courses";
import db from "../../db";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { catchAsync } from "../../utils/error-handler";
import { getActiveStudentIdentity, requireStudentSchoolId } from "../../utils/student-identity";
import { studentCourseListQuerySchema } from "../../validations";

const COURSE_COLS = `c.id,
  c.name,
  c.code,
  c.teacher_id,
  u.name AS teacher_name,
  c.description,
  c.credits,
  c.status,
  c.school_id,
  e.status AS enrollment_status,
  c.created_at,
  c.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/courses - courses the signed-in student is enrolled in
router.get(
  "/",
  validate(studentCourseListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCourseListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const courses = db
      .prepare(
        `SELECT ${COURSE_COLS}
         FROM enrollments e
         INNER JOIN courses c
           ON c.id = e.course_id
          AND c.school_id = e.school_id
         LEFT JOIN users u
           ON u.id = c.teacher_id
          AND u.school_id = c.school_id
         WHERE e.student_id = ?
           AND e.school_id = ?
         ORDER BY CASE e.status
                    WHEN 'active' THEN 0
                    WHEN 'completed' THEN 1
                    WHEN 'suspended' THEN 2
                    WHEN 'dropped' THEN 3
                    ELSE 4
                  END,
                  c.name ASC`,
      )
      .all(student.id, schoolId) as StudentCourse[];

    res.json({ status: "success", data: courses });
  }),
);

export default router;
