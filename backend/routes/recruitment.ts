import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import type { AdminRecruitmentPosting } from "../../shared/admin-recruitment";
import { adminRecruitmentStatuses } from "../../shared/admin-recruitment";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  recruitmentCreateSchema,
  recruitmentIdSchema,
  recruitmentListSchema,
  recruitmentUpdateSchema,
} from "../validations";

type RecruitmentListQuery = NonNullable<z.infer<typeof recruitmentListSchema>["query"]>;
type RecruitmentIdParams = z.infer<typeof recruitmentIdSchema>["params"];
type RecruitmentCreateBody = z.infer<typeof recruitmentCreateSchema>["body"];
type RecruitmentUpdateBody = z.infer<typeof recruitmentUpdateSchema>["body"];

const recruitmentPostingRowSchema: z.ZodType<AdminRecruitmentPosting> = z
  .object({
    id: z.string(),
    job_title: z.string(),
    department: z.string().nullable(),
    status: z.enum(adminRecruitmentStatuses),
    description: z.string().nullable(),
    requirements: z.string().nullable(),
    salary_range: z.string().nullable(),
    deadline: z.string().nullable(),
    school_id: z.string(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .strict();

const COLS =
  "id, job_title, department, description, requirements, salary_range, deadline, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null): string | null {
  if (value === undefined) return fallback;
  return normalizeOptionalText(value);
}

function requestShape(req: AuthRequest) {
  return {
    body: req.body,
    query: req.query,
    params: req.params,
  };
}

function parseListQuery(req: AuthRequest): RecruitmentListQuery {
  return recruitmentListSchema.parse(requestShape(req)).query ?? {};
}

function parseIdParams(req: AuthRequest): RecruitmentIdParams {
  return recruitmentIdSchema.parse(requestShape(req)).params;
}

function parseCreateBody(req: AuthRequest): RecruitmentCreateBody {
  return recruitmentCreateSchema.parse(requestShape(req)).body;
}

function parseUpdateRequest(req: AuthRequest): {
  params: RecruitmentIdParams;
  body: RecruitmentUpdateBody;
} {
  const parsed = recruitmentUpdateSchema.parse(requestShape(req));
  return {
    params: parsed.params,
    body: parsed.body,
  };
}

async function getRecruitmentPosting(
  id: string,
  schoolId: string,
): Promise<AdminRecruitmentPosting | undefined> {
  const row = await qGet(`SELECT ${COLS} FROM recruitment WHERE id = ? AND school_id = ?`, [
    id,
    schoolId,
  ]);
  return row ? recruitmentPostingRowSchema.parse(row) : undefined;
}

router.get(
  "/",
  validate(recruitmentListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);

    let query = `SELECT ${COLS} FROM recruitment WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }
    if (filters.department?.trim()) {
      query += " AND department = ?";
      params.push(filters.department.trim());
    }
    if (filters.search?.trim()) {
      query +=
        " AND (job_title LIKE ? OR COALESCE(department, '') LIKE ? OR COALESCE(description, '') LIKE ?)";
      const pattern = `%${filters.search.trim()}%`;
      params.push(pattern, pattern, pattern);
    }

    query += " ORDER BY created_at DESC";
    const rows = await qAll(query, params);
    const data = z.array(recruitmentPostingRowSchema).parse(rows);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(recruitmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { id } = parseIdParams(req);
    const data = await getRecruitmentPosting(id, schoolId);
    if (!data) throw new AppError("Recruitment posting not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(recruitmentCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { job_title, department, description, requirements, salary_range, deadline, status } =
      parseCreateBody(req);
    const id = uuidv4();

    await qRun(
      `INSERT INTO recruitment (
         id, job_title, department, description, requirements, salary_range,
         deadline, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        job_title.trim(),
        normalizeOptionalText(department),
        normalizeOptionalText(description),
        normalizeOptionalText(requirements),
        normalizeOptionalText(salary_range),
        normalizeOptionalText(deadline),
        status ?? "open",
        schoolId,
      ],
    );

    const data = await getRecruitmentPosting(id, schoolId);
    if (!data) throw new AppError("Recruitment posting could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(recruitmentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { params: routeParams, body } = parseUpdateRequest(req);
    const existing = await getRecruitmentPosting(routeParams.id, schoolId);
    if (!existing) throw new AppError("Recruitment posting not found", 404);

    const { job_title, department, description, requirements, salary_range, deadline, status } =
      body;

    await qRun(
      `UPDATE recruitment SET
         job_title = ?,
         department = ?,
         description = ?,
         requirements = ?,
         salary_range = ?,
         deadline = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        job_title === undefined ? existing.job_title : job_title.trim(),
        nextOptionalText(department, existing.department),
        nextOptionalText(description, existing.description),
        nextOptionalText(requirements, existing.requirements),
        nextOptionalText(salary_range, existing.salary_range),
        nextOptionalText(deadline, existing.deadline),
        status ?? existing.status,
        routeParams.id,
        schoolId,
      ],
    );

    const data = await getRecruitmentPosting(routeParams.id, schoolId);
    if (!data) throw new AppError("Recruitment posting could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(recruitmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { id } = parseIdParams(req);
    const existing = await getRecruitmentPosting(id, schoolId);
    if (!existing) throw new AppError("Recruitment posting not found", 404);

    await qRun("DELETE FROM recruitment WHERE id = ? AND school_id = ?", [id, schoolId]);
    res.json({ status: "success", data: { id } });
  }),
);

export default router;
