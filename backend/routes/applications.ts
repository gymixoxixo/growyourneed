import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type { AdminApplication, AdminApplicationStatus } from "../../shared/admin-applications";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  applicationCreateSchema,
  applicationIdSchema,
  applicationListSchema,
  applicationStatusUpdateSchema,
  applicationUpdateSchema,
} from "../validations";

type ApplicationListQuery = NonNullable<z.infer<typeof applicationListSchema>["query"]>;
type ApplicationCreateBody = z.infer<typeof applicationCreateSchema>["body"];
type ApplicationUpdateBody = z.infer<typeof applicationUpdateSchema>["body"];
type ApplicationStatusUpdateBody = z.infer<typeof applicationStatusUpdateSchema>["body"];

const APPLICATION_COLUMNS =
  "id, student_name, parent_name, email, phone, grade_applying_for, status, notes, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function parseListQuery(req: AuthRequest): ApplicationListQuery {
  return (
    applicationListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseCreateBody(req: AuthRequest): ApplicationCreateBody {
  return applicationCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseUpdateBody(req: AuthRequest): ApplicationUpdateBody {
  return applicationUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseStatusUpdateBody(req: AuthRequest): ApplicationStatusUpdateBody {
  return applicationStatusUpdateSchema.parse({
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

function getApplication(id: string, schoolId: string): Promise<AdminApplication | undefined> {
  return qGet<AdminApplication>(
    `SELECT ${APPLICATION_COLUMNS}
       FROM applications
       WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(applicationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);

    let query = `SELECT ${APPLICATION_COLUMNS} FROM applications WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }

    if (filters.search) {
      query += " AND (student_name LIKE ? OR email LIKE ? OR parent_name LIKE ?)";
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += " ORDER BY created_at DESC";
    const data = await qAll<AdminApplication>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(applicationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getApplication(req.params.id, schoolId);
    if (!data) throw new AppError("Application not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(applicationCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseCreateBody(req);
    const id = uuidv4();

    await qRun(
      `INSERT INTO applications (
         id, student_name, parent_name, email, phone, grade_applying_for,
         status, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_name,
        body.parent_name,
        body.email,
        normalizeOptionalText(body.phone),
        normalizeOptionalText(body.grade_applying_for),
        "submitted" satisfies AdminApplicationStatus,
        normalizeOptionalText(body.notes),
        schoolId,
      ],
    );

    const data = await getApplication(id, schoolId);
    if (!data) {
      throw new AppError("Created application could not be loaded", 500);
    }

    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(applicationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getApplication(req.params.id, schoolId);
    if (!existing) throw new AppError("Application not found", 404);

    const body = parseUpdateBody(req);
    await qRun(
      `UPDATE applications
       SET student_name = ?,
           parent_name = ?,
           email = ?,
           phone = ?,
           grade_applying_for = ?,
           notes = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        body.student_name,
        body.parent_name,
        body.email,
        normalizeOptionalText(body.phone),
        normalizeOptionalText(body.grade_applying_for),
        normalizeOptionalText(body.notes),
        req.params.id,
        schoolId,
      ],
    );

    const data = await getApplication(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated application could not be loaded", 500);
    }

    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/status",
  validate(applicationStatusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getApplication(req.params.id, schoolId);
    if (!existing) throw new AppError("Application not found", 404);

    const { status } = parseStatusUpdateBody(req);
    await qRun(
      `UPDATE applications
       SET status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [status, req.params.id, schoolId],
    );

    const data = await getApplication(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated application status could not be loaded", 500);
    }

    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(applicationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getApplication(req.params.id, schoolId);
    if (!existing) throw new AppError("Application not found", 404);

    await qRun("DELETE FROM applications WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
