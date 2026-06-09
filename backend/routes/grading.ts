import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { AdminGradeRecord } from "../../shared/admin-grades";
import { knex, qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  assertCanGradeStudentInCourse,
  assertCanManageCourse,
  assertCategoryBelongsToCourse,
  assertGradePublishStatus,
  assertGradeWeight,
  GRADE_JOIN_COLS,
  GRADE_JOINS,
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

interface BulkGradeResult {
  id: string;
  student_id: string;
  grade: string;
  publish_status: "draft" | "published";
}

interface GradeStatsRow {
  total_grades: number | string;
  average: number | string | null;
  min_grade: number | string | null;
  max_grade: number | string | null;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

// Get grades with student and course details
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const course_id = typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const student_id = typeof req.query.student_id === "string" ? req.query.student_id : undefined;
    const semester = typeof req.query.semester === "string" ? req.query.semester : undefined;
    const publish_status =
      typeof req.query.publish_status === "string" ? req.query.publish_status : undefined;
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
      await assertCanManageCourse(req.user, course_id);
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
    const data = await qAll<AdminGradeRecord>(query, params);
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
    await assertCanManageCourse(req.user, course_id);
    await assertCategoryBelongsToCourse(req.user, grade_category_id, course_id);
    assertGradeWeight(weight);
    const nextStatus = publish_status ?? "draft";
    assertGradePublishStatus(nextStatus);

    for (const entry of gradeEntries) {
      await assertCanGradeStudentInCourse(req.user, entry.student_id, course_id);
      await assertCategoryBelongsToCourse(
        req.user,
        entry.grade_category_id ?? grade_category_id,
        course_id,
      );
      assertGradeWeight(entry.weight ?? weight);
    }

    const now = new Date().toISOString();
    const results = await knex.transaction(async (trx) => {
      const rows: BulkGradeResult[] = [];
      for (const entry of gradeEntries) {
        const id = uuidv4();
        await trx.raw(
          `INSERT INTO grades (
             id, student_id, course_id, grade_category_id, grade, score, weight,
             semester, comments, publish_status, published_at, school_id
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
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
          ],
        );
        rows.push({
          id,
          student_id: entry.student_id,
          grade: entry.grade,
          publish_status: nextStatus,
        });
      }
      return rows;
    });
    res.status(201).json({ status: "success", results: results.length, data: results });
  }),
);

// Grade statistics for a course
router.get(
  "/stats/:course_id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    await assertCanManageCourse(req.user, req.params.course_id);
    const stats = await qGet<GradeStatsRow>(
      `
    SELECT 
      COUNT(*) as total_grades,
      AVG(COALESCE(score, CAST(grade AS REAL))) as average,
      MIN(COALESCE(score, CAST(grade AS REAL))) as min_grade,
      MAX(COALESCE(score, CAST(grade AS REAL))) as max_grade
    FROM grades WHERE course_id = ? AND school_id = ?
  `,
      [req.params.course_id, schoolId],
    );
    res.json({ status: "success", data: stats });
  }),
);

export default router;
