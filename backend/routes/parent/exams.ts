import { Response, Router } from "express";
import type {
  ParentExamResult,
  ParentExamResultsListResponse,
  ParentExamScheduleRow,
  ParentExamsListResponse,
} from "../../../shared/parent-exams";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  VISIBLE_EXAM_RESULT_SQL,
  requireExamSchoolId,
} from "../../services/exam-access";
import { listGuardianChildIds } from "../../services/guardian-access";
import { catchAsync } from "../../utils/error-handler";
import {
  parentExamResultsListSchema,
  parentExamsListSchema,
} from "../../validations";

const EXAM_COLS = `e.id, e.title, e.course_id, c.name AS course_name, e.exam_type,
  e.date, e.start_time, e.end_time, e.max_marks, e.room, e.status, e.school_id, e.created_at`;

const RESULT_COLS = `er.id, er.exam_id, e.title AS exam_title,
  er.student_id, s.name AS student_name, er.marks_obtained,
  er.grade, er.status, COALESCE(er.publish_status, 'published') AS publish_status,
  er.published_at, er.school_id, er.created_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/exams — upcoming exams for children's school
router.get(
  "/",
  validate(parentExamsListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentExamsListResponse>) => {
      const schoolId = requireExamSchoolId(req.user);
      const ids = listGuardianChildIds(req.user, "exams");

      if (ids.length === 0) {
        res.json({ status: "success", data: [] });
        return;
      }

      const childIdMarkers = ids.map(() => "?").join(", ");

      const courseExams = db
        .prepare(
          `SELECT ${EXAM_COLS}, en.student_id, s.name AS student_name
         FROM exams e
         INNER JOIN enrollments en
           ON en.course_id = e.course_id
          AND en.school_id = e.school_id
          AND en.status IN ('active', 'completed')
         INNER JOIN students s
           ON s.id = en.student_id
          AND s.school_id = en.school_id
         LEFT JOIN courses c
           ON e.course_id = c.id
          AND e.school_id = c.school_id
         LEFT JOIN exam_attendees ea
           ON ea.exam_id = e.id
          AND ea.student_id = en.student_id
          AND ea.school_id = e.school_id
          AND ea.attendance_status != 'excused'
         WHERE en.student_id IN (${childIdMarkers})
           AND e.school_id = ?
           AND e.course_id IS NOT NULL
           AND (
             ea.id IS NOT NULL
             OR NOT EXISTS (
               SELECT 1
               FROM exam_attendees existing
               WHERE existing.exam_id = e.id
                 AND existing.school_id = e.school_id
             )
           )`,
        )
        .all(...ids, schoolId) as ParentExamScheduleRow[];

      const explicitSchoolwideExams = db
        .prepare(
          `SELECT ${EXAM_COLS}, ea.student_id, s.name AS student_name
         FROM exams e
         INNER JOIN exam_attendees ea
           ON ea.exam_id = e.id
          AND ea.school_id = e.school_id
          AND ea.attendance_status != 'excused'
         INNER JOIN students s
           ON s.id = ea.student_id
          AND s.school_id = ea.school_id
         LEFT JOIN courses c
           ON e.course_id = c.id
          AND e.school_id = c.school_id
         WHERE ea.student_id IN (${childIdMarkers})
           AND e.school_id = ?
           AND e.course_id IS NULL`,
        )
        .all(...ids, schoolId) as ParentExamScheduleRow[];

      const legacySchoolwideExams = db
        .prepare(
          `SELECT ${EXAM_COLS}, NULL AS student_id, NULL AS student_name
         FROM exams e
         LEFT JOIN courses c
           ON e.course_id = c.id
          AND e.school_id = c.school_id
         WHERE e.school_id = ?
           AND e.course_id IS NULL
           AND NOT EXISTS (
             SELECT 1
             FROM exam_attendees existing
             WHERE existing.exam_id = e.id
               AND existing.school_id = e.school_id
           )`,
        )
        .all(schoolId) as ParentExamScheduleRow[];

      const exams = [
        ...courseExams,
        ...explicitSchoolwideExams,
        ...legacySchoolwideExams,
      ].sort((a, b) => {
        const dateCompare = (a.date ?? "").localeCompare(b.date ?? "");
        if (dateCompare !== 0) return dateCompare;
        return (a.start_time ?? "").localeCompare(b.start_time ?? "");
      });

      res.json({ status: "success", data: exams });
    },
  ),
);

// GET /api/parent/exams/results — exam results for all children
router.get(
  "/results",
  validate(parentExamResultsListSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentExamResultsListResponse>,
    ) => {
      const schoolId = requireExamSchoolId(req.user);
      const ids = listGuardianChildIds(req.user, "exams");

      if (ids.length === 0) {
        res.json({ status: "success", data: [] });
        return;
      }

      const childIdMarkers = ids.map(() => "?").join(", ");

      const results = db
        .prepare(
          `SELECT ${RESULT_COLS}
         FROM exam_results er
         LEFT JOIN exams e
           ON er.exam_id = e.id
          AND er.school_id = e.school_id
         LEFT JOIN students s
           ON er.student_id = s.id
          AND er.school_id = s.school_id
         WHERE er.student_id IN (${childIdMarkers}) AND er.school_id = ?
           AND ${VISIBLE_EXAM_RESULT_SQL}
         ORDER BY s.name ASC, er.created_at DESC`,
        )
        .all(...ids, schoolId) as ParentExamResult[];

      res.json({ status: "success", data: results });
    },
  ),
);

export default router;
