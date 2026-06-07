import { Response, Router } from "express";
import type {
  StudentStandardMastery,
  StudentStandardMasteryLevel,
  StudentStandardsListResponse,
} from "../../../shared/student-standards";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { VISIBLE_GRADE_SQL } from "../../services/gradebook";
import { catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { studentStandardsListQuerySchema } from "../../validations";

interface StudentStandardRow {
  course_id: string;
  course_name: string | null;
  avg_score: number | null;
  grade_count: number;
}

function computeMasteryLevel(
  avgScore: number | null,
): StudentStandardMasteryLevel {
  if (avgScore === null) return "not-started";
  if (avgScore >= 90) return "mastered";
  if (avgScore >= 75) return "proficient";
  if (avgScore >= 60) return "developing";
  return "needs-improvement";
}

function serializeStandard(row: StudentStandardRow): StudentStandardMastery {
  const avgScore = row.avg_score === null ? null : Number(row.avg_score);
  return {
    course_id: row.course_id,
    course_name: row.course_name,
    avg_score: avgScore,
    mastery_level: computeMasteryLevel(avgScore),
    grade_count: row.grade_count,
  };
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

router.get(
  "/",
  validate(studentStandardsListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentStandardsListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);

    if (!student) {
      const response: StudentStandardsListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const rows = db
      .prepare(
        `SELECT
           g.course_id,
           c.name AS course_name,
           ROUND(AVG(g.score), 1) AS avg_score,
           COUNT(g.id) AS grade_count
         FROM grades g
         LEFT JOIN courses c
           ON c.id = g.course_id
          AND c.school_id = g.school_id
         WHERE g.student_id = ?
           AND g.school_id = ?
           AND ${VISIBLE_GRADE_SQL}
         GROUP BY g.course_id, c.name
         ORDER BY c.name ASC, g.course_id ASC`,
      )
      .all(student.id, schoolId) as StudentStandardRow[];

    const response: StudentStandardsListResponse = {
      status: "success",
      data: rows.map(serializeStandard),
    };

    res.json(response);
  }),
);

export default router;
