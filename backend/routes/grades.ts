import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  GRADE_JOIN_COLS,
  GRADE_JOINS,
  VISIBLE_GRADE_SQL,
  assertCanGradeStudentInCourse,
  assertCanManageCourse,
  assertCategoryBelongsToCourse,
  assertGradeNotFinalizedForTeacher,
  assertGradePublishStatus,
  assertGradeWeight,
  buildWeightedGradeSummaries,
  getManageableGrade,
  requireGradeSchoolId,
  type GradeSummaryInputRow,
} from "../services/gradebook";
import { emitToSchool } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { gradeSchema } from "../validations";

interface GradeBody {
  student_id: string;
  course_id: string;
  grade_category_id?: string;
  grade: string;
  score?: number;
  weight?: number;
  publish_status?: "draft" | "published";
  semester?: string;
  comments?: string;
}

const COLS = GRADE_JOIN_COLS;

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const publish_status =
      typeof req.query.publish_status === "string"
        ? req.query.publish_status
        : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    if (publish_status) {
      assertGradePublishStatus(publish_status);
    }

    const params: (string | number)[] = [schoolId];
    let whereClause = "WHERE g.school_id = ?";
    if (req.user.role === "teacher") {
      whereClause += " AND c.teacher_id = ?";
      params.push(req.user.id);
    }
    if (student_id) {
      whereClause += " AND g.student_id = ?";
      params.push(student_id);
    }
    if (course_id) {
      whereClause += " AND g.course_id = ?";
      params.push(course_id);
    }
    if (semester) {
      whereClause += " AND g.semester = ?";
      params.push(semester);
    }
    if (publish_status) {
      whereClause += " AND COALESCE(g.publish_status, 'published') = ?";
      params.push(publish_status);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM grades g ${GRADE_JOINS} ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll(
      `SELECT ${COLS}
         FROM grades g
         ${GRADE_JOINS}
         ${whereClause}
        ORDER BY g.created_at DESC
        LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

router.get(
  "/summary",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;

    let query = `SELECT g.student_id, s.name AS student_name, g.course_id,
                        c.name AS course_name, g.score, g.grade_category_id,
                        gc.name AS category_name, gc.weight AS category_weight,
                        g.weight AS grade_weight
                   FROM grades g
                   ${GRADE_JOINS}
                  WHERE g.school_id = ?
                    AND ${VISIBLE_GRADE_SQL}`;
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
    if (semester) {
      query += " AND g.semester = ?";
      params.push(semester);
    }

    const rows = await qAll<GradeSummaryInputRow>(query, params);
    const data = buildWeightedGradeSummaries(rows);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const where =
      req.user.role === "teacher"
        ? "WHERE g.id = ? AND g.school_id = ? AND c.teacher_id = ?"
        : "WHERE g.id = ? AND g.school_id = ?";
    const params =
      req.user.role === "teacher"
        ? [req.params.id, schoolId, req.user.id]
        : [req.params.id, schoolId];
    const data = await qGet(
      `SELECT ${COLS} FROM grades g ${GRADE_JOINS} ${where}`,
      params,
    );
    if (!data) return next(new AppError("Grade not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(gradeSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const {
      student_id,
      course_id,
      grade_category_id,
      grade,
      score,
      weight,
      publish_status,
      semester,
      comments,
    } = req.body as GradeBody;
    assertCanGradeStudentInCourse(req.user, student_id, course_id);
    assertCategoryBelongsToCourse(req.user, grade_category_id, course_id);
    assertGradeWeight(weight);
    const nextStatus = publish_status ?? "draft";
    assertGradePublishStatus(nextStatus);
    const now = new Date().toISOString();

    const id = uuidv4();
    await qRun(
      `INSERT INTO grades (
         id, student_id, course_id, grade_category_id, grade, score, weight,
         semester, comments, publish_status, published_at, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        student_id,
        course_id,
        grade_category_id ?? null,
        grade,
        score ?? null,
        weight ?? 1,
        semester ?? null,
        comments ?? null,
        nextStatus,
        nextStatus === "published" ? now : null,
        schoolId,
      ],
    );
    const record = await qGet(
      `SELECT ${COLS} FROM grades g ${GRADE_JOINS} WHERE g.id = ? AND g.school_id = ?`,
      [id, schoolId],
    );
    emitToSchool(schoolId, "grade:created", {
      id,
      student_id,
      course_id,
      publish_status: nextStatus,
      action: "created",
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(gradeSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
    assertGradeNotFinalizedForTeacher(req.user, existing);

    const {
      student_id,
      course_id,
      grade_category_id,
      grade,
      score,
      weight,
      semester,
      comments,
    } = req.body as GradeBody;
    const nextStudentId = student_id ?? existing.student_id;
    const nextCourseId = course_id ?? existing.course_id;
    assertCanGradeStudentInCourse(req.user, nextStudentId, nextCourseId);
    assertCategoryBelongsToCourse(req.user, grade_category_id, nextCourseId);
    assertGradeWeight(weight);

    await qRun(
      `UPDATE grades SET
         student_id = ?,
         course_id = ?,
         grade_category_id = COALESCE(?, grade_category_id),
         grade = ?,
         score = ?,
         weight = COALESCE(?, weight),
         semester = ?,
         comments = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextStudentId,
        nextCourseId,
        grade_category_id ?? null,
        grade,
        score ?? null,
        weight ?? null,
        semester ?? null,
        comments ?? null,
        req.params.id,
        schoolId,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM grades g ${GRADE_JOINS} WHERE g.id = ? AND g.school_id = ?`,
      [req.params.id, schoolId],
    );
    emitToSchool(schoolId, "grade:updated", {
      id: req.params.id,
      student_id: nextStudentId,
      course_id: nextCourseId,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/publish",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
    assertGradeNotFinalizedForTeacher(req.user, existing);
    if (existing.publish_status === "finalized") {
      return next(new AppError("Finalized grades must be reopened first", 403));
    }

    const now = new Date().toISOString();
    await qRun(
      `UPDATE grades SET
         publish_status = 'published',
         published_at = COALESCE(published_at, ?),
         finalized_at = NULL,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [now, req.params.id, schoolId],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM grades g ${GRADE_JOINS} WHERE g.id = ? AND g.school_id = ?`,
      [req.params.id, schoolId],
    );
    emitToSchool(schoolId, "grade:published", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      publish_status: "published",
      action: "published",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/finalize",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));

    const now = new Date().toISOString();
    await qRun(
      `UPDATE grades SET
         publish_status = 'finalized',
         published_at = COALESCE(published_at, ?),
         finalized_at = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [now, now, req.params.id, schoolId],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM grades g ${GRADE_JOINS} WHERE g.id = ? AND g.school_id = ?`,
      [req.params.id, schoolId],
    );
    emitToSchool(schoolId, "grade:finalized", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      publish_status: "finalized",
      action: "finalized",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/reopen",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));

    await qRun(
      `UPDATE grades SET
         publish_status = 'draft',
         published_at = NULL,
         finalized_at = NULL,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM grades g ${GRADE_JOINS} WHERE g.id = ? AND g.school_id = ?`,
      [req.params.id, schoolId],
    );
    emitToSchool(schoolId, "grade:reopened", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      publish_status: "draft",
      action: "reopened",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
    assertGradeNotFinalizedForTeacher(req.user, existing);

    await qRun("DELETE FROM grades WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    emitToSchool(schoolId, "grade:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Grade deleted" });
  }),
);

export default router;
