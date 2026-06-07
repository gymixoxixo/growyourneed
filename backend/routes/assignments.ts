import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAssignmentCreatePayload,
  AdminAssignmentFilters,
  AdminAssignmentRecord,
  AdminAssignmentUpdatePayload,
} from "../../shared/admin-assignments";
import { adminAssignmentDefaultMaxScore } from "../../shared/admin-assignments";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  assignmentCreateSchema,
  assignmentIdSchema,
  assignmentListSchema,
  assignmentUpdateSchema,
} from "../validations";

interface AssignmentIdentityRow {
  id: string;
  course_id: string;
}

interface CourseIdentityRow {
  id: string;
}

const ASSIGNMENT_SELECT = `
  a.id,
  a.course_id,
  a.title,
  a.description,
  a.due_date,
  a.max_score,
  a.status,
  a.school_id,
  c.name AS course_name,
  c.code AS course_code,
  a.created_at,
  a.updated_at
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireAdminAssignmentSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped assignment access required", 403);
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

async function ensureCourse(courseId: string, schoolId: string) {
  const course = await qGet<CourseIdentityRow>(
    "SELECT id FROM courses WHERE id = ? AND school_id = ?",
    [courseId, schoolId],
  );
  if (!course) {
    throw new AppError("Course not found", 404);
  }
}

async function getAssignmentById(id: string, schoolId: string) {
  return qGet<AdminAssignmentRecord>(
    `SELECT ${ASSIGNMENT_SELECT}
     FROM assignments a
     JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
     WHERE a.id = ? AND a.school_id = ?`,
    [id, schoolId],
  );
}

function buildAssignmentListQuery(filters: AdminAssignmentFilters) {
  let query = `SELECT ${ASSIGNMENT_SELECT}
    FROM assignments a
    JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
    WHERE a.school_id = ?`;
  const params: string[] = [];

  if (filters.course_id) {
    query += " AND a.course_id = ?";
    params.push(filters.course_id);
  }

  if (filters.status) {
    query += " AND a.status = ?";
    params.push(filters.status);
  }

  query += " ORDER BY a.due_date ASC, a.created_at DESC";
  return { query, params };
}

router.get(
  "/",
  validate(assignmentListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminAssignmentSchoolId(req);
    const parsed = assignmentListSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (parsed.query.course_id) {
      await ensureCourse(parsed.query.course_id, schoolId);
    }

    const { query, params } = buildAssignmentListQuery(parsed.query);
    const data = await qAll<AdminAssignmentRecord>(query, [
      schoolId,
      ...params,
    ]);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(assignmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminAssignmentSchoolId(req);
    const parsed = assignmentIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const data = await getAssignmentById(parsed.params.id, schoolId);
    if (!data) return next(new AppError("Assignment not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(assignmentCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminAssignmentSchoolId(req);
    const parsed = assignmentCreateSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const body: AdminAssignmentCreatePayload = parsed.body;

    await ensureCourse(body.course_id, schoolId);

    const id = uuidv4();
    const status = body.status ?? "active";
    await qRun(
      `INSERT INTO assignments (
         id,
         course_id,
         title,
         description,
         due_date,
         max_score,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.course_id,
        body.title,
        emptyToNull(body.description),
        emptyToNull(body.due_date),
        body.max_score ?? adminAssignmentDefaultMaxScore,
        status,
        schoolId,
      ],
    );

    const data = await getAssignmentById(id, schoolId);
    if (!data) {
      throw new AppError("Assignment could not be loaded after creation", 500);
    }

    emitToSchool(schoolId, "assignment:created", {
      id: data.id,
      course_id: data.course_id,
      status: data.status,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(assignmentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminAssignmentSchoolId(req);
    const parsed = assignmentUpdateSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const body: AdminAssignmentUpdatePayload = {
      id: parsed.params.id,
      ...parsed.body,
    };

    const existing = await qGet<AssignmentIdentityRow>(
      "SELECT id, course_id FROM assignments WHERE id = ? AND school_id = ?",
      [body.id, schoolId],
    );
    if (!existing) return next(new AppError("Assignment not found", 404));

    if (body.course_id) {
      await ensureCourse(body.course_id, schoolId);
    }

    const hasCourseId = hasOwnField(body, "course_id");
    const hasTitle = hasOwnField(body, "title");
    const hasDescription = hasOwnField(body, "description");
    const hasDueDate = hasOwnField(body, "due_date");
    const hasMaxScore = hasOwnField(body, "max_score");
    const hasStatus = hasOwnField(body, "status");

    await qRun(
      `UPDATE assignments SET
         course_id = CASE WHEN ? = 1 THEN ? ELSE course_id END,
         title = CASE WHEN ? = 1 THEN ? ELSE title END,
         description = CASE WHEN ? = 1 THEN ? ELSE description END,
         due_date = CASE WHEN ? = 1 THEN ? ELSE due_date END,
         max_score = CASE WHEN ? = 1 THEN ? ELSE max_score END,
         status = CASE WHEN ? = 1 THEN ? ELSE status END,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        hasCourseId ? 1 : 0,
        body.course_id ?? existing.course_id,
        hasTitle ? 1 : 0,
        body.title ?? null,
        hasDescription ? 1 : 0,
        emptyToNull(body.description),
        hasDueDate ? 1 : 0,
        emptyToNull(body.due_date),
        hasMaxScore ? 1 : 0,
        body.max_score ?? null,
        hasStatus ? 1 : 0,
        body.status ?? null,
        body.id,
        schoolId,
      ],
    );

    const data = await getAssignmentById(body.id, schoolId);
    if (!data) return next(new AppError("Assignment not found", 404));

    emitToSchool(schoolId, "assignment:updated", {
      id: data.id,
      course_id: data.course_id,
      status: data.status,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(assignmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminAssignmentSchoolId(req);
    const parsed = assignmentIdSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const existing = await qGet<AssignmentIdentityRow>(
      "SELECT id, course_id FROM assignments WHERE id = ? AND school_id = ?",
      [parsed.params.id, schoolId],
    );
    if (!existing) return next(new AppError("Assignment not found", 404));

    await qRun("DELETE FROM assignments WHERE id = ? AND school_id = ?", [
      existing.id,
      schoolId,
    ]);

    emitToSchool(schoolId, "assignment:deleted", {
      id: existing.id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

export default router;
