import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { VISIBLE_EXAM_RESULT_SQL } from "../../services/exam-access";
import { catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentExamListQuerySchema,
  studentExamResultsQuerySchema,
} from "../../validations";
import type {
  StudentExam,
  StudentExamListResponse,
  StudentExamResult,
  StudentExamResultListResponse,
} from "../../../shared/student-exams";

const EXAM_COLS = `e.id,
  e.course_id,
  c.name AS course_name,
  e.title,
  e.exam_type,
  e.date,
  e.start_time,
  e.end_time,
  e.room,
  CASE
    WHEN e.start_time IS NOT NULL AND e.end_time IS NOT NULL THEN
      CAST(ROUND((julianday('2000-01-01 ' || e.end_time) - julianday('2000-01-01 ' || e.start_time)) * 24 * 60) AS INTEGER)
    ELSE NULL
  END AS duration,
  e.max_marks AS total_marks,
  e.passing_marks,
  e.status,
  e.instructions,
  e.school_id,
  e.created_at,
  e.updated_at`;

const RESULT_COLS = `er.id,
  er.exam_id,
  ex.title AS exam_title,
  ex.course_id,
  c.name AS course_name,
  er.student_id,
  er.marks_obtained,
  er.grade,
  er.remarks,
  er.status,
  COALESCE(er.publish_status, 'published') AS publish_status,
  er.published_at,
  ex.max_marks AS total_marks,
  ex.passing_marks,
  er.school_id,
  er.created_at,
  er.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/exams - exams visible to the signed-in active student
router.get(
  "/",
  validate(studentExamListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentExamListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const exams = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c
           ON c.id = e.course_id
          AND c.school_id = e.school_id
         WHERE e.school_id = ?
           AND (
             EXISTS (
               SELECT 1
               FROM exam_attendees ea
               WHERE ea.exam_id = e.id
                 AND ea.student_id = ?
                 AND ea.school_id = e.school_id
                 AND ea.attendance_status != 'excused'
             )
             OR (
               e.course_id IS NOT NULL
               AND NOT EXISTS (
                 SELECT 1
                 FROM exam_attendees existing
                 WHERE existing.exam_id = e.id
                   AND existing.school_id = e.school_id
               )
               AND EXISTS (
                 SELECT 1
                 FROM enrollments en
                 WHERE en.course_id = e.course_id
                   AND en.school_id = e.school_id
                   AND en.student_id = ?
                   AND en.status = 'active'
               )
             )
           )
         ORDER BY e.date ASC, e.start_time ASC, e.id ASC`,
      )
      .all(schoolId, student.id, student.id) as StudentExam[];

    res.json({ status: "success", data: exams });
  }),
);

// GET /api/student/exams/results - published results for the signed-in active student
router.get(
  "/results",
  validate(studentExamResultsQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentExamResultListResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        res.json({ status: "success", data: [] });
        return;
      }

      const results = db
        .prepare(
          `SELECT ${RESULT_COLS}
         FROM exam_results er
         INNER JOIN exams ex
           ON ex.id = er.exam_id
          AND ex.school_id = er.school_id
         LEFT JOIN courses c
           ON c.id = ex.course_id
          AND c.school_id = ex.school_id
         WHERE er.student_id = ?
           AND er.school_id = ?
           AND ${VISIBLE_EXAM_RESULT_SQL}
         ORDER BY er.created_at DESC, er.id DESC`,
        )
        .all(student.id, schoolId) as StudentExamResult[];

      res.json({ status: "success", data: results });
    },
  ),
);

export default router;
