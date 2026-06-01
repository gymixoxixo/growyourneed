import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  GRADE_JOIN_COLS,
  GRADE_JOINS,
  assertCanGradeStudentInCourse,
  assertCanManageCourse,
  assertCategoryBelongsToCourse,
  assertGradePublishStatus,
  assertGradeWeight,
  requireGradeSchoolId,
} from "../services/gradebook";
import { catchAsync } from "../utils/error-handler";
import { gradingBulkSchema } from "../validations";

interface BulkGradeEntry {
  student_id: string;
  grade: string;
  score?: number;
  grade_category_id?: string;
  weight?: number;
  comments?: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

// Get grades with student and course details
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;
    const publish_status =
      typeof req.query.publish_status === "string"
        ? req.query.publish_status
        : undefined;
    if (publish_status) {
      assertGradePublishStatus(publish_status);
    }

    let query = `SELECT ${GRADE_JOIN_COLS}
      FROM grades g
      ${GRADE_JOINS}
      WHERE g.school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (req.user.role === "teacher") {
      query += " AND c.teacher_id = ?";
      params.push(req.user.id);
    }
    if (course_id) {
      assertCanManageCourse(req.user, course_id);
      query += " AND g.course_id = ?";
      params.push(course_id);
    }
    if (student_id) {
      query += " AND g.student_id = ?";
      params.push(student_id);
    }
    if (semester) {
      query += " AND g.semester = ?";
      params.push(semester);
    }
    if (publish_status) {
      query += " AND COALESCE(g.publish_status, 'published') = ?";
      params.push(publish_status);
    }
    query += " ORDER BY s.name, c.name";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// Bulk grade entry for a course
router.post(
  "/bulk",
  restrictTo("admin", "teacher"),
  validate(gradingBulkSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const {
      course_id,
      semester,
      grades: gradeEntries,
      grade_category_id,
      weight,
      publish_status,
    } = req.body as {
      course_id: string;
      semester?: string;
      grades: BulkGradeEntry[];
      grade_category_id?: string;
      weight?: number;
      publish_status?: "draft" | "published";
    };
    assertCanManageCourse(req.user, course_id);
    assertCategoryBelongsToCourse(req.user, grade_category_id, course_id);
    assertGradeWeight(weight);
    const nextStatus = publish_status ?? "draft";
    assertGradePublishStatus(nextStatus);

    for (const entry of gradeEntries) {
      assertCanGradeStudentInCourse(req.user, entry.student_id, course_id);
      assertCategoryBelongsToCourse(
        req.user,
        entry.grade_category_id ?? grade_category_id,
        course_id,
      );
      assertGradeWeight(entry.weight ?? weight);
    }

    const insert = db.prepare(
      `INSERT INTO grades (
        id, student_id, course_id, grade_category_id, grade, score, weight,
        semester, comments, publish_status, published_at, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const results: Record<string, string | number | null>[] = [];
    const now = new Date().toISOString();
    const runBulk = db.transaction(() => {
      for (const entry of gradeEntries) {
        const id = uuidv4();
        insert.run(
          id,
          entry.student_id,
          course_id,
          entry.grade_category_id ?? grade_category_id ?? null,
          entry.grade,
          entry.score ?? null,
          entry.weight ?? weight ?? 1,
          semester ?? null,
          entry.comments ?? null,
          nextStatus,
          nextStatus === "published" ? now : null,
          schoolId,
        );
        results.push({
          id,
          student_id: entry.student_id,
          grade: entry.grade,
          publish_status: nextStatus,
        });
      }
    });
    runBulk();
    res
      .status(201)
      .json({ status: "success", results: results.length, data: results });
  }),
);

// Grade statistics for a course
router.get(
  "/stats/:course_id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    assertCanManageCourse(req.user, req.params.course_id);
    const stats = db
      .prepare(
        `
    SELECT 
      COUNT(*) as total_grades,
      AVG(COALESCE(score, CAST(grade AS REAL))) as average,
      MIN(COALESCE(score, CAST(grade AS REAL))) as min_grade,
      MAX(COALESCE(score, CAST(grade AS REAL))) as max_grade
    FROM grades WHERE course_id = ? AND school_id = ?
  `,
      )
      .get(req.params.course_id, schoolId);
    res.json({ status: "success", data: stats });
  }),
);

export default router;
