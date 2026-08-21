import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminStudentGrowthDeleteResult,
  AdminWellnessRecord,
} from "../../shared/admin-student-growth";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  wellnessCreateSchema,
  wellnessIdSchema,
  wellnessListSchema,
  wellnessUpdateSchema,
} from "../validations";

const WELLNESS_COLUMNS =
  "id, student_id, category, severity, title, description, recommendations, resolved, resolved_at, counselor_id, school_id, created_at, updated_at";

type WellnessListQuery = NonNullable<z.infer<typeof wellnessListSchema>["query"]>;
type WellnessCreateBody = z.infer<typeof wellnessCreateSchema>["body"];
type WellnessUpdateBody = z.infer<typeof wellnessUpdateSchema>["body"];

interface StudentIdentityRow {
  id: string;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function parseWellnessList(req: AuthRequest): WellnessListQuery {
  return (
    wellnessListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseWellnessCreate(req: AuthRequest): WellnessCreateBody {
  return wellnessCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseWellnessUpdate(req: AuthRequest): WellnessUpdateBody {
  return wellnessUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function assertStudentBelongsToSchool(studentId: string, schoolId: string): Promise<void> {
  const student = await qGet<StudentIdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function getWellnessById(id: string, schoolId: string): Promise<AdminWellnessRecord | undefined> {
  return qGet<AdminWellnessRecord>(
    `SELECT ${WELLNESS_COLUMNS}
       FROM wellness_records
       WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

function getDeleteResult(id: string): AdminStudentGrowthDeleteResult {
  return { id };
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

router.get(
  "/",
  validate(wellnessListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const queryFilters = parseWellnessList(req);
    let query = `SELECT ${WELLNESS_COLUMNS} FROM wellness_records WHERE school_id = ?`;
    const params: Array<string | number> = [schoolId];

    if (queryFilters.student_id) {
      await assertStudentBelongsToSchool(queryFilters.student_id, schoolId);
      query += " AND student_id = ?";
      params.push(queryFilters.student_id);
    }
    if (queryFilters.category) {
      query += " AND category = ?";
      params.push(queryFilters.category);
    }
    if (queryFilters.severity) {
      query += " AND severity = ?";
      params.push(queryFilters.severity);
    }
    if (queryFilters.resolved !== undefined) {
      query += " AND resolved = ?";
      params.push(queryFilters.resolved ? 1 : 0);
    }

    query += " ORDER BY created_at DESC";
    const data = await qAll<AdminWellnessRecord>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(wellnessIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getWellnessById(req.params.id, schoolId);
    if (!data) throw new AppError("Wellness record not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(wellnessCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseWellnessCreate(req);
    await assertStudentBelongsToSchool(body.student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO wellness_records (
         id, student_id, category, severity, title, description,
         recommendations, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_id,
        body.category ?? "mental",
        body.severity ?? "low",
        body.title,
        normalizeOptionalText(body.description),
        normalizeOptionalText(body.recommendations),
        schoolId,
      ],
    );

    const data = await getWellnessById(id, schoolId);
    if (!data) {
      throw new AppError("Created wellness record could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(wellnessUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getWellnessById(req.params.id, schoolId);
    if (!existing) throw new AppError("Wellness record not found", 404);

    const body = parseWellnessUpdate(req);
    const studentId = body.student_id ?? existing.student_id;
    await assertStudentBelongsToSchool(studentId, schoolId);

    await qRun(
      `UPDATE wellness_records
       SET student_id = ?,
           category = ?,
           severity = ?,
           title = ?,
           description = ?,
           recommendations = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        studentId,
        body.category ?? existing.category,
        body.severity ?? existing.severity,
        body.title ?? existing.title,
        body.description !== undefined
          ? normalizeOptionalText(body.description)
          : existing.description,
        body.recommendations !== undefined
          ? normalizeOptionalText(body.recommendations)
          : existing.recommendations,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getWellnessById(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated wellness record could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/resolve",
  validate(wellnessIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getWellnessById(req.params.id, schoolId);
    if (!existing) throw new AppError("Wellness record not found", 404);

    await qRun(
      `UPDATE wellness_records
       SET resolved = 1,
           resolved_at = CURRENT_TIMESTAMP,
           counselor_id = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [req.user.id, req.params.id, schoolId],
    );

    const data = await getWellnessById(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Resolved wellness record could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(wellnessIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getWellnessById(req.params.id, schoolId);
    if (!existing) throw new AppError("Wellness record not found", 404);

    await qRun("DELETE FROM wellness_records WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: getDeleteResult(req.params.id) });
  }),
);

export default router;
