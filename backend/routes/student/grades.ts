import { Response, Router } from "express";
import type { ParsedQs } from "qs";
import type {
  StudentGrade,
  StudentGradeListResponse,
  StudentGradePublishStatus,
} from "../../../shared/student-grades";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { VISIBLE_GRADE_SQL } from "../../services/gradebook";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { AppError, catchAsync } from "../../utils/error-handler";
import { studentGradeListQuerySchema } from "../../validations";

interface StudentGradeRow {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  grade_category_id: string | null;
  category_name: string | null;
  category_weight: number | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: StudentGradePublishStatus;
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `g.id, g.student_id, s.name AS student_name, g.course_id,
  c.name AS course_name, g.grade_category_id, gc.name AS category_name,
  gc.weight AS category_weight, g.grade, g.score, g.weight, g.semester,
  g.comments, COALESCE(g.publish_status, 'published') AS publish_status,
  g.published_at, g.finalized_at, g.school_id, g.created_at, g.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

type StudentGradeQueryValue =
  | string
  | string[]
  | ParsedQs
  | ParsedQs[]
  | undefined;

function getOptionalQueryString(
  value: StudentGradeQueryValue,
  label: string,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new AppError(`Invalid grade ${label}`, 400);
  }

  const trimmed = value.trim();
  return trimmed || undefined;
}

function serializeGrade(grade: StudentGradeRow): StudentGrade {
  return {
    id: grade.id,
    student_id: grade.student_id,
    student_name: grade.student_name,
    course_id: grade.course_id,
    course_name: grade.course_name,
    grade_category_id: grade.grade_category_id,
    category_name: grade.category_name,
    category_weight: grade.category_weight,
    grade: grade.grade,
    score: grade.score,
    weight: grade.weight,
    semester: grade.semester,
    comments: grade.comments,
    publish_status: grade.publish_status,
    published_at: grade.published_at,
    finalized_at: grade.finalized_at,
    school_id: grade.school_id,
    created_at: grade.created_at,
    updated_at: grade.updated_at,
  };
}

router.get(
  "/",
  validate(studentGradeListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentGradeListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);

    if (!student) {
      const response: StudentGradeListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const courseId = getOptionalQueryString(req.query.course_id, "course ID");
    const semester = getOptionalQueryString(req.query.semester, "semester");

    const grades = db
      .prepare(
        `SELECT ${COLS}
       FROM grades g
       INNER JOIN students s
         ON s.id = g.student_id
        AND s.school_id = g.school_id
       LEFT JOIN courses c
         ON g.course_id = c.id
        AND g.school_id = c.school_id
       LEFT JOIN grade_categories gc
         ON g.grade_category_id = gc.id
        AND g.school_id = gc.school_id
       WHERE g.student_id = ?
         AND g.school_id = ?
         AND ${VISIBLE_GRADE_SQL}
         AND (? IS NULL OR g.course_id = ?)
         AND (? IS NULL OR g.semester = ?)
       ORDER BY g.created_at DESC, g.id ASC`,
      )
      .all(
        student.id,
        schoolId,
        courseId ?? null,
        courseId ?? null,
        semester ?? null,
        semester ?? null,
      ) as StudentGradeRow[];

    const response: StudentGradeListResponse = {
      status: "success",
      data: grades.map(serializeGrade),
    };

    res.json(response);
  }),
);

export default router;
