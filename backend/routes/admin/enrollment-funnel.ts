import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminEnrollmentFunnelStats,
  AdminEnrollmentLead,
  AdminEnrollmentLeadCreatePayload,
  AdminEnrollmentLeadFilters,
  AdminEnrollmentLeadSource,
  AdminEnrollmentLeadStage,
  AdminEnrollmentLeadUpdatePayload,
  AdminEnrollmentStageCounts,
  AdminEnrollmentStageSourceCount,
} from "../../../shared/admin-enrollment-funnel";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  enrollmentFunnelStatsSchema,
  enrollmentLeadCreateSchema,
  enrollmentLeadIdSchema,
  enrollmentLeadListSchema,
  enrollmentLeadUpdateSchema,
} from "../../validations";

interface UserIdentityRow {
  id: string;
  name: string;
}

interface CountRow {
  count: number | string;
}

interface StageCountRow {
  stage: AdminEnrollmentLeadStage;
  count: number | string;
}

type StageSourceCountRow = Omit<AdminEnrollmentStageSourceCount, "count"> & {
  count: number | string;
};

const LEAD_COLUMNS = `
  l.id,
  l.name,
  l.email,
  l.phone,
  l.grade_level,
  l.source,
  l.stage,
  l.notes,
  l.assigned_to,
  l.expected_year,
  l.school_id,
  l.created_at,
  l.updated_at,
  u.name AS assigned_name
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped enrollment funnel access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined): string | null | undefined {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null): string | null {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function nextRequiredText(value: string | undefined, fallback: string): string {
  return value === undefined ? fallback : value.trim();
}

function queryFilters(req: AuthRequest): AdminEnrollmentLeadFilters {
  return {
    stage:
      typeof req.query.stage === "string"
        ? (req.query.stage as AdminEnrollmentLeadStage)
        : undefined,
    source:
      typeof req.query.source === "string"
        ? (req.query.source as AdminEnrollmentLeadSource)
        : undefined,
  };
}

function toCount(value: number | string | null | undefined): number {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeStageSourceCount(row: StageSourceCountRow): AdminEnrollmentStageSourceCount {
  return {
    ...row,
    count: toCount(row.count),
  };
}

async function getAssignableUser(
  userId: string | undefined,
  schoolId: string,
): Promise<UserIdentityRow | null> {
  if (!userId) return null;
  const user = await qGet<UserIdentityRow>(
    `SELECT id, name
     FROM users
     WHERE id = ? AND school_id = ? AND role IN ('admin', 'staff')`,
    [userId, schoolId],
  );
  if (!user) {
    throw new AppError("Assigned user not found", 404);
  }
  return user;
}

function getLead(id: string, schoolId: string): Promise<AdminEnrollmentLead | undefined> {
  return qGet<AdminEnrollmentLead>(
    `SELECT ${LEAD_COLUMNS}
     FROM enrollment_leads l
     LEFT JOIN users u
       ON l.assigned_to = u.id AND u.school_id = l.school_id
     WHERE l.id = ? AND l.school_id = ?`,
    [id, schoolId],
  );
}

async function fetchLead(id: string, schoolId: string): Promise<AdminEnrollmentLead> {
  const lead = await getLead(id, schoolId);
  if (!lead) {
    throw new AppError("Lead not found", 404);
  }
  return lead;
}

function blankStageCounts(): AdminEnrollmentStageCounts {
  return {
    inquiry: 0,
    contacted: 0,
    toured: 0,
    applied: 0,
    enrolled: 0,
    lost: 0,
  };
}

function conversionRate(total: number, enrolled: number): number {
  if (total === 0) return 0;
  return Number(((enrolled / total) * 100).toFixed(1));
}

async function buildStats(schoolId: string): Promise<AdminEnrollmentFunnelStats> {
  const byStage = blankStageCounts();
  const stageRows = await qAll<StageCountRow>(
    `SELECT stage, COUNT(*) AS count
     FROM enrollment_leads
     WHERE school_id = ?
     GROUP BY stage`,
    [schoolId],
  );

  for (const row of stageRows) {
    byStage[row.stage] = toCount(row.count);
  }

  const totalRow = await qGet<CountRow>(
    `SELECT COUNT(*) AS count
     FROM enrollment_leads
     WHERE school_id = ?`,
    [schoolId],
  );
  const total = toCount(totalRow?.count);

  const byStageSource = (
    await qAll<StageSourceCountRow>(
      `SELECT stage, source, COUNT(*) AS count
       FROM enrollment_leads
       WHERE school_id = ?
       GROUP BY stage, source
       ORDER BY stage, source`,
      [schoolId],
    )
  ).map(normalizeStageSourceCount);

  return {
    by_stage: byStage,
    by_stage_source: byStageSource,
    total,
    conversion_rate: conversionRate(total, byStage.enrolled),
  };
}

router.get(
  "/",
  validate(enrollmentLeadListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = queryFilters(req);
    let sql = `SELECT ${LEAD_COLUMNS}
      FROM enrollment_leads l
      LEFT JOIN users u
        ON l.assigned_to = u.id AND u.school_id = l.school_id
      WHERE l.school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.stage) {
      sql += " AND l.stage = ?";
      params.push(filters.stage);
    }
    if (filters.source) {
      sql += " AND l.source = ?";
      params.push(filters.source);
    }

    sql += " ORDER BY l.created_at DESC";
    const leads = await qAll<AdminEnrollmentLead>(sql, params);
    res.json({ status: "success", data: leads });
  }),
);

router.get(
  "/stats",
  validate(enrollmentFunnelStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    res.json({ status: "success", data: await buildStats(schoolId) });
  }),
);

router.post(
  "/",
  validate(enrollmentLeadCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, email, phone, grade_level, source, stage, notes, assigned_to, expected_year } =
      req.body as AdminEnrollmentLeadCreatePayload;
    await getAssignableUser(assigned_to, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO enrollment_leads (
         id,
         name,
         email,
         phone,
         grade_level,
         source,
         stage,
         notes,
         assigned_to,
         expected_year,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        name.trim(),
        normalizeOptionalText(email) ?? null,
        normalizeOptionalText(phone) ?? null,
        normalizeOptionalText(grade_level) ?? null,
        source ?? null,
        stage ?? "inquiry",
        normalizeOptionalText(notes) ?? null,
        assigned_to ?? null,
        normalizeOptionalText(expected_year) ?? null,
        schoolId,
      ],
    );

    res.status(201).json({ status: "success", data: await fetchLead(id, schoolId) });
  }),
);

router.put(
  "/:id",
  validate(enrollmentLeadUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await fetchLead(req.params.id, schoolId);
    const { name, email, phone, grade_level, source, stage, notes, assigned_to, expected_year } =
      req.body as Omit<AdminEnrollmentLeadUpdatePayload, "id">;
    await getAssignableUser(assigned_to, schoolId);

    await qRun(
      `UPDATE enrollment_leads SET
         name = ?,
         email = ?,
         phone = ?,
         grade_level = ?,
         source = ?,
         stage = ?,
         notes = ?,
         assigned_to = ?,
         expected_year = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextRequiredText(name, existing.name),
        nextOptionalText(email, existing.email),
        nextOptionalText(phone, existing.phone),
        nextOptionalText(grade_level, existing.grade_level),
        source === undefined ? existing.source : source,
        stage ?? existing.stage,
        nextOptionalText(notes, existing.notes),
        assigned_to === undefined ? existing.assigned_to : assigned_to,
        nextOptionalText(expected_year, existing.expected_year),
        existing.id,
        schoolId,
      ],
    );

    res.json({ status: "success", data: await fetchLead(existing.id, schoolId) });
  }),
);

router.delete(
  "/:id",
  validate(enrollmentLeadIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await fetchLead(req.params.id, schoolId);
    await qRun(
      `DELETE FROM enrollment_leads
       WHERE id = ? AND school_id = ?`,
      [existing.id, schoolId],
    );
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

export default router;
