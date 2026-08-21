import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminProfessionalDevCreatePayload,
  AdminProfessionalDevRecord,
  AdminProfessionalDevSummaryEntry,
  AdminProfessionalDevUpdatePayload,
} from "../../../shared/admin-hr-performance";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  professionalDevCreateSchema,
  professionalDevIdSchema,
  professionalDevListSchema,
  professionalDevSummarySchema,
  professionalDevUpdateSchema,
} from "../../validations";

type NumericValue = number | string;

interface DbProfessionalDevRecord extends Omit<AdminProfessionalDevRecord, "hours"> {
  hours: NumericValue;
}

interface DbProfessionalDevSummaryEntry
  extends Omit<AdminProfessionalDevSummaryEntry, "completed_hours" | "total_activities"> {
  completed_hours: NumericValue | null;
  total_activities: NumericValue;
}

const PD_COLUMNS = `
  p.id, p.teacher_id, p.title, p.pd_type, p.provider, p.hours,
  p.completed_date, p.certificate_url, p.status, p.notes, p.school_id,
  p.created_at, p.updated_at, u.name AS teacher_name
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function nextRequiredText(value: string | undefined, fallback: string) {
  return value === undefined ? fallback : value.trim();
}

function toNumber(value: NumericValue | null | undefined) {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function normalizeRecord(row: DbProfessionalDevRecord): AdminProfessionalDevRecord {
  return {
    ...row,
    hours: toNumber(row.hours),
  };
}

function normalizeSummaryEntry(
  row: DbProfessionalDevSummaryEntry,
): AdminProfessionalDevSummaryEntry {
  return {
    ...row,
    completed_hours: toNumber(row.completed_hours),
    total_activities: toNumber(row.total_activities),
  };
}

async function assertTeacherBelongsToSchool(teacherId: string, schoolId: string) {
  const teacher = await qGet<{ id: string }>(
    "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher'",
    [teacherId, schoolId],
  );
  if (!teacher) {
    throw new AppError("Teacher not found", 404);
  }
}

async function getProfessionalDevRecord(id: string, schoolId: string) {
  const row = await qGet<DbProfessionalDevRecord>(
    `SELECT ${PD_COLUMNS}
     FROM professional_development p
     INNER JOIN users u
       ON u.id = p.teacher_id
      AND u.school_id = p.school_id
     WHERE p.id = ? AND p.school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeRecord(row) : undefined;
}

router.get(
  "/",
  validate(professionalDevListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const teacherId = typeof req.query.teacher_id === "string" ? req.query.teacher_id : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const pdType = typeof req.query.pd_type === "string" ? req.query.pd_type : "";

    let sql = `SELECT ${PD_COLUMNS}
               FROM professional_development p
               INNER JOIN users u
                 ON u.id = p.teacher_id
                AND u.school_id = p.school_id
               WHERE p.school_id = ?`;
    const params: string[] = [schoolId];

    if (teacherId) {
      sql += " AND p.teacher_id = ?";
      params.push(teacherId);
    }
    if (status) {
      sql += " AND p.status = ?";
      params.push(status);
    }
    if (pdType) {
      sql += " AND p.pd_type = ?";
      params.push(pdType);
    }

    sql += " ORDER BY p.created_at DESC";
    const rows = await qAll<DbProfessionalDevRecord>(sql, params);
    const records = rows.map(normalizeRecord);
    res.json({ status: "success", data: records });
  }),
);

router.get(
  "/summary",
  validate(professionalDevSummarySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<DbProfessionalDevSummaryEntry>(
      `SELECT
         p.teacher_id,
         u.name AS teacher_name,
         SUM(CASE WHEN p.status = 'completed' THEN p.hours ELSE 0 END) AS completed_hours,
         COUNT(*) AS total_activities
       FROM professional_development p
       INNER JOIN users u
         ON u.id = p.teacher_id
        AND u.school_id = p.school_id
       WHERE p.school_id = ?
       GROUP BY p.teacher_id, u.name
       ORDER BY completed_hours DESC`,
      [schoolId],
    );
    const summary = rows.map(normalizeSummaryEntry);
    res.json({ status: "success", data: summary });
  }),
);

router.post(
  "/",
  validate(professionalDevCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      teacher_id,
      title,
      pd_type,
      provider,
      hours,
      completed_date,
      certificate_url,
      status,
      notes,
    } = req.body as AdminProfessionalDevCreatePayload;

    await assertTeacherBelongsToSchool(teacher_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO professional_development (
         id, teacher_id, title, pd_type, provider, hours, completed_date,
         certificate_url, status, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        teacher_id,
        title.trim(),
        pd_type,
        normalizeOptionalText(provider) ?? null,
        hours ?? 0,
        normalizeOptionalText(completed_date) ?? null,
        normalizeOptionalText(certificate_url) ?? null,
        status ?? "planned",
        normalizeOptionalText(notes) ?? null,
        schoolId,
      ],
    );

    const record = await getProfessionalDevRecord(id, schoolId);
    if (!record) {
      throw new AppError("Professional development record could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  validate(professionalDevUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getProfessionalDevRecord(req.params.id, schoolId);
    if (!existing) throw new AppError("PD record not found", 404);

    const { title, pd_type, provider, hours, completed_date, certificate_url, status, notes } =
      req.body as Omit<AdminProfessionalDevUpdatePayload, "id">;

    await qRun(
      `UPDATE professional_development SET
         title = ?,
         pd_type = ?,
         provider = ?,
         hours = ?,
         completed_date = ?,
         certificate_url = ?,
         status = ?,
         notes = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextRequiredText(title, existing.title),
        pd_type ?? existing.pd_type,
        nextOptionalText(provider, existing.provider),
        hours ?? existing.hours,
        nextOptionalText(completed_date, existing.completed_date),
        nextOptionalText(certificate_url, existing.certificate_url),
        status ?? existing.status,
        nextOptionalText(notes, existing.notes),
        req.params.id,
        schoolId,
      ],
    );

    const record = await getProfessionalDevRecord(req.params.id, schoolId);
    if (!record) {
      throw new AppError("Professional development record could not be loaded", 500);
    }
    res.json({ status: "success", data: record });
  }),
);

router.delete(
  "/:id",
  validate(professionalDevIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getProfessionalDevRecord(req.params.id, schoolId);
    if (!existing) throw new AppError("PD record not found", 404);

    await qRun("DELETE FROM professional_development WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
