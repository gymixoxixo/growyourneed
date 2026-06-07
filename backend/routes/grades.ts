import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminGradeCreatePayload,
  AdminGradeFilters,
  AdminGradePublishStatus,
  AdminGradeRecord,
  AdminGradeUpdatePayload,
  AdminGradeWritablePublishStatus,
} from "../../shared/admin-grades";
import {
  adminGradesDefaultLimit,
  adminGradesDefaultPage,
} from "../../shared/admin-grades";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  GRADE_JOIN_COLS,
  GRADE_JOINS,
  VISIBLE_GRADE_SQL,
  assertCanGradeStudentInCourse,
  assertCategoryBelongsToCourse,
  assertGradeWeight,
  buildWeightedGradeSummaries,
  getManageableGrade,
  type GradeSummaryInputRow,
} from "../services/gradebook";
import { emitToSchool } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  gradeCreateSchema,
  gradeIdSchema,
  gradeListSchema,
  gradeSummarySchema,
  gradeUpdateSchema,
} from "../validations";

interface GradeExistingRow {
  id: string;
  student_id: string;
  course_id: string;
  grade_category_id: string | null;
  publish_status: AdminGradePublishStatus;
}

const COLS = GRADE_JOIN_COLS;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireAdminGradeSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped grade access required", 403);
  }
  return req.user.school_id;
}

function emptyToNull(value: string | undefined): string | null {
  if (value === undefined || value === "") return null;
  return value;
}

function hasOwnField<TField extends string>(
  body: Partial<Record<TField, unknown>>,
  field: TField,
) {
  return Object.prototype.hasOwnProperty.call(body, field);
}

function publishedAtForStatus(
  status: AdminGradeWritablePublishStatus,
  now: string,
) {
  return status === "published" ? now : null;
}

function buildGradeListWhere(filters: AdminGradeFilters, schoolId: string) {
  let whereClause = "WHERE g.school_id = ?";
  const params: Array<string | number> = [schoolId];

  if (filters.student_id) {
    whereClause += " AND g.student_id = ?";
    params.push(filters.student_id);
  }

  if (filters.course_id) {
    whereClause += " AND g.course_id = ?";
    params.push(filters.course_id);
  }

  if (filters.semester) {
    whereClause += " AND g.semester = ?";
    params.push(filters.semester);
  }

  if (filters.publish_status) {
    whereClause += " AND COALESCE(g.publish_status, 'published') = ?";
    params.push(filters.publish_status);
  }

  return { whereClause, params };
}

async function getGradeById(id: string, schoolId: string) {
  return qGet<AdminGradeRecord>(
    `SELECT ${COLS}
     FROM grades g
     ${GRADE_JOINS}
     WHERE g.id = ? AND g.school_id = ?`,
    [id, schoolId],
  );
}

async function getExistingGrade(id: string, schoolId: string) {
  return qGet<GradeExistingRow>(
    `SELECT id, student_id, course_id, grade_category_id,
            COALESCE(publish_status, 'published') AS publish_status
       FROM grades
      WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(gradeListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeListSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const page = parsed.query.page ?? adminGradesDefaultPage;
    const limit = parsed.query.limit ?? adminGradesDefaultLimit;
    const offset = (page - 1) * limit;
    const { whereClause, params } = buildGradeListWhere(
      parsed.query,
      schoolId,
    );

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM grades g ${GRADE_JOINS} ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll<AdminGradeRecord>(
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
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }),
);

router.get(
  "/summary",
  validate(gradeSummarySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeSummarySchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    let query = `SELECT g.student_id, s.name AS student_name, g.course_id,
                        c.name AS course_name, g.score, g.grade_category_id,
                        gc.name AS category_name, gc.weight AS category_weight,
                        g.weight AS grade_weight
                   FROM grades g
                   ${GRADE_JOINS}
                  WHERE g.school_id = ?
                    AND ${VISIBLE_GRADE_SQL}`;
    const params: Array<string | number> = [schoolId];

    if (parsed.query.course_id) {
      query += " AND g.course_id = ?";
      params.push(parsed.query.course_id);
    }

    if (parsed.query.semester) {
      query += " AND g.semester = ?";
      params.push(parsed.query.semester);
    }

    query += " ORDER BY s.name ASC, c.name ASC";
    const rows = await qAll<GradeSummaryInputRow>(query, params);
    const data = buildWeightedGradeSummaries(rows);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(gradeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const data = await getGradeById(parsed.params.id, schoolId);
    if (!data) return next(new AppError("Grade not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(gradeCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeCreateSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const body: AdminGradeCreatePayload = parsed.body;

    assertCanGradeStudentInCourse(req.user, body.student_id, body.course_id);
    assertCategoryBelongsToCourse(
      req.user,
      body.grade_category_id,
      body.course_id,
    );
    assertGradeWeight(body.weight);

    const nextStatus = body.publish_status ?? "draft";
    const now = new Date().toISOString();
    const id = uuidv4();
    await qRun(
      `INSERT INTO grades (
         id,
         student_id,
         course_id,
         grade_category_id,
         grade,
         score,
         weight,
         semester,
         comments,
         publish_status,
         published_at,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_id,
        body.course_id,
        body.grade_category_id ?? null,
        body.grade,
        body.score ?? null,
        body.weight ?? 1,
        emptyToNull(body.semester),
        emptyToNull(body.comments),
        nextStatus,
        publishedAtForStatus(nextStatus, now),
        schoolId,
      ],
    );

    const data = await getGradeById(id, schoolId);
    if (!data) {
      throw new AppError("Grade could not be loaded after creation", 500);
    }

    emitToSchool(schoolId, "grade:created", {
      id,
      student_id: data.student_id,
      course_id: data.course_id,
      publish_status: data.publish_status,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(gradeUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeUpdateSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const body: AdminGradeUpdatePayload = {
      id: parsed.params.id,
      ...parsed.body,
    };

    const existing = await getExistingGrade(body.id, schoolId);
    if (!existing) return next(new AppError("Grade not found", 404));

    const nextStudentId = body.student_id ?? existing.student_id;
    const nextCourseId = body.course_id ?? existing.course_id;
    const nextCategoryId =
      body.grade_category_id === undefined
        ? existing.grade_category_id
        : body.grade_category_id;

    assertCanGradeStudentInCourse(req.user, nextStudentId, nextCourseId);
    assertCategoryBelongsToCourse(req.user, nextCategoryId, nextCourseId);
    assertGradeWeight(body.weight);

    const hasStudentId = hasOwnField(body, "student_id");
    const hasCourseId = hasOwnField(body, "course_id");
    const hasCategoryId = hasOwnField(body, "grade_category_id");
    const hasGrade = hasOwnField(body, "grade");
    const hasScore = hasOwnField(body, "score");
    const hasWeight = hasOwnField(body, "weight");
    const hasSemester = hasOwnField(body, "semester");
    const hasComments = hasOwnField(body, "comments");
    const hasPublishStatus = hasOwnField(body, "publish_status");
    const now = new Date().toISOString();

    await qRun(
      `UPDATE grades SET
         student_id = CASE WHEN ? = 1 THEN ? ELSE student_id END,
         course_id = CASE WHEN ? = 1 THEN ? ELSE course_id END,
         grade_category_id = CASE WHEN ? = 1 THEN ? ELSE grade_category_id END,
         grade = CASE WHEN ? = 1 THEN ? ELSE grade END,
         score = CASE WHEN ? = 1 THEN ? ELSE score END,
         weight = CASE WHEN ? = 1 THEN ? ELSE weight END,
         semester = CASE WHEN ? = 1 THEN ? ELSE semester END,
         comments = CASE WHEN ? = 1 THEN ? ELSE comments END,
         publish_status = CASE WHEN ? = 1 THEN ? ELSE publish_status END,
         published_at = CASE
           WHEN ? = 1 AND ? = 'published' THEN COALESCE(published_at, ?)
           WHEN ? = 1 AND ? = 'draft' THEN NULL
           ELSE published_at
         END,
         finalized_at = CASE WHEN ? = 1 THEN NULL ELSE finalized_at END,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        hasStudentId ? 1 : 0,
        nextStudentId,
        hasCourseId ? 1 : 0,
        nextCourseId,
        hasCategoryId ? 1 : 0,
        nextCategoryId,
        hasGrade ? 1 : 0,
        body.grade ?? null,
        hasScore ? 1 : 0,
        body.score ?? null,
        hasWeight ? 1 : 0,
        body.weight ?? null,
        hasSemester ? 1 : 0,
        emptyToNull(body.semester),
        hasComments ? 1 : 0,
        emptyToNull(body.comments),
        hasPublishStatus ? 1 : 0,
        body.publish_status ?? null,
        hasPublishStatus ? 1 : 0,
        body.publish_status ?? null,
        now,
        hasPublishStatus ? 1 : 0,
        body.publish_status ?? null,
        hasPublishStatus ? 1 : 0,
        body.id,
        schoolId,
      ],
    );

    const data = await getGradeById(body.id, schoolId);
    if (!data) return next(new AppError("Grade not found", 404));

    emitToSchool(schoolId, "grade:updated", {
      id: data.id,
      student_id: data.student_id,
      course_id: data.course_id,
      publish_status: data.publish_status,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/publish",
  validate(gradeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const existing = getManageableGrade(req.user, parsed.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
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
      [now, parsed.params.id, schoolId],
    );
    const data = await getGradeById(parsed.params.id, schoolId);
    if (!data) return next(new AppError("Grade not found", 404));

    emitToSchool(schoolId, "grade:published", {
      id: data.id,
      student_id: data.student_id,
      course_id: data.course_id,
      publish_status: "published",
      action: "published",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/finalize",
  validate(gradeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const existing = getManageableGrade(req.user, parsed.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));

    const now = new Date().toISOString();
    await qRun(
      `UPDATE grades SET
         publish_status = 'finalized',
         published_at = COALESCE(published_at, ?),
         finalized_at = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [now, now, parsed.params.id, schoolId],
    );
    const data = await getGradeById(parsed.params.id, schoolId);
    if (!data) return next(new AppError("Grade not found", 404));

    emitToSchool(schoolId, "grade:finalized", {
      id: data.id,
      student_id: data.student_id,
      course_id: data.course_id,
      publish_status: "finalized",
      action: "finalized",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/reopen",
  validate(gradeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const existing = getManageableGrade(req.user, parsed.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));

    await qRun(
      `UPDATE grades SET
         publish_status = 'draft',
         published_at = NULL,
         finalized_at = NULL,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [parsed.params.id, schoolId],
    );
    const data = await getGradeById(parsed.params.id, schoolId);
    if (!data) return next(new AppError("Grade not found", 404));

    emitToSchool(schoolId, "grade:reopened", {
      id: data.id,
      student_id: data.student_id,
      course_id: data.course_id,
      publish_status: "draft",
      action: "reopened",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(gradeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminGradeSchoolId(req);
    const parsed = gradeIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const existing = await getExistingGrade(parsed.params.id, schoolId);
    if (!existing) return next(new AppError("Grade not found", 404));

    await qRun("DELETE FROM grades WHERE id = ? AND school_id = ?", [
      existing.id,
      schoolId,
    ]);

    emitToSchool(schoolId, "grade:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

export default router;
