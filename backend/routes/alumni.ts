import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAlumni,
  AdminAlumniCreatePayload,
  AdminAlumniDetail,
  AdminAlumniDonation,
  AdminAlumniDonationCreatePayload,
  AdminAlumniFilters,
  AdminAlumniStats,
  AdminAlumniStatsYear,
  AdminAlumniUpdatePayload,
} from "../../shared/admin-alumni";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  alumniCreateSchema,
  alumniDonationCreateSchema,
  alumniDonationListSchema,
  alumniIdSchema,
  alumniListSchema,
  alumniStatsSchema,
  alumniUpdateSchema,
} from "../validations";

const ALUMNI_COLS =
  "id, name, email, phone, graduation_year, degree, department, current_company, current_position, location, linkedin_url, engagement_level, total_donations, notes, school_id, created_at, updated_at";
const DONATION_COLS =
  "d.id, d.alumni_id, a.name AS alumni_name, d.amount, d.purpose, d.date, d.payment_method, d.receipt_number, d.status, d.school_id, d.created_at";

type NumericValue = number | string;

interface CountRow {
  cnt: NumericValue;
}

interface TotalRow {
  total: NumericValue | null;
}

interface DbAdminAlumni extends Omit<AdminAlumni, "graduation_year" | "total_donations"> {
  graduation_year: NumericValue;
  total_donations: NumericValue;
}

interface DbAdminAlumniDonation extends Omit<AdminAlumniDonation, "amount"> {
  amount: NumericValue;
}

interface DbAdminAlumniStatsYear extends Omit<AdminAlumniStatsYear, "count" | "graduation_year"> {
  count: NumericValue;
  graduation_year: NumericValue;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function toNumber(value: NumericValue | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeAlumni(row: DbAdminAlumni): AdminAlumni {
  return {
    ...row,
    graduation_year: toNumber(row.graduation_year),
    total_donations: toNumber(row.total_donations),
  };
}

function normalizeDonation(row: DbAdminAlumniDonation): AdminAlumniDonation {
  return {
    ...row,
    amount: toNumber(row.amount),
  };
}

function normalizeStatsYear(row: DbAdminAlumniStatsYear): AdminAlumniStatsYear {
  return {
    count: toNumber(row.count),
    graduation_year: toNumber(row.graduation_year),
  };
}

function nullableText(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function textOrExisting(value: string | undefined, existing: string | null): string | null {
  return value === undefined ? existing : nullableText(value);
}

async function selectAlumniById(id: string, schoolId: string): Promise<AdminAlumni | undefined> {
  const row = await qGet<DbAdminAlumni>(
    `SELECT ${ALUMNI_COLS} FROM alumni WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeAlumni(row) : undefined;
}

async function getAlumniOrThrow(id: string, schoolId: string): Promise<AdminAlumni> {
  const alumni = await selectAlumniById(id, schoolId);
  if (!alumni) {
    throw new AppError("Alumni not found", 404);
  }
  return alumni;
}

async function selectAlumniDonations(
  alumniId: string,
  schoolId: string,
): Promise<AdminAlumniDonation[]> {
  const rows = await qAll<DbAdminAlumniDonation>(
    `SELECT ${DONATION_COLS}
     FROM alumni_donations d
     INNER JOIN alumni a ON a.id = d.alumni_id AND a.school_id = d.school_id
     WHERE d.alumni_id = ? AND d.school_id = ?
     ORDER BY d.date DESC, d.created_at DESC`,
    [alumniId, schoolId],
  );
  return rows.map(normalizeDonation);
}

async function selectDonationById(
  id: string,
  schoolId: string,
): Promise<AdminAlumniDonation | undefined> {
  const row = await qGet<DbAdminAlumniDonation>(
    `SELECT ${DONATION_COLS}
     FROM alumni_donations d
     INNER JOIN alumni a ON a.id = d.alumni_id AND a.school_id = d.school_id
     WHERE d.id = ? AND d.school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeDonation(row) : undefined;
}

router.get(
  "/",
  validate(alumniListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = req.query as {
      department?: string;
      engagement_level?: AdminAlumniFilters["engagement_level"];
      graduation_year?: string;
    };
    let sql = `SELECT ${ALUMNI_COLS} FROM alumni WHERE school_id = ?`;
    const params: Array<string | number> = [schoolId];

    if (filters.graduation_year) {
      sql += " AND graduation_year = ?";
      params.push(Number(filters.graduation_year));
    }
    if (filters.engagement_level) {
      sql += " AND engagement_level = ?";
      params.push(filters.engagement_level);
    }
    if (filters.department) {
      sql += " AND department = ?";
      params.push(filters.department.trim());
    }

    sql += " ORDER BY graduation_year DESC, name ASC";
    const data = (await qAll<DbAdminAlumni>(sql, params)).map(normalizeAlumni);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/stats/summary",
  validate(alumniStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const [total, active, totalDonations, byYear] = await Promise.all([
      qGet<CountRow>("SELECT COUNT(*) as cnt FROM alumni WHERE school_id = ?", [schoolId]),
      qGet<CountRow>(
        "SELECT COUNT(*) as cnt FROM alumni WHERE school_id = ? AND engagement_level = 'active'",
        [schoolId],
      ),
      qGet<TotalRow>(
        "SELECT COALESCE(SUM(total_donations), 0) as total FROM alumni WHERE school_id = ?",
        [schoolId],
      ),
      qAll<DbAdminAlumniStatsYear>(
        `SELECT graduation_year, COUNT(*) as count
         FROM alumni
         WHERE school_id = ?
         GROUP BY graduation_year
         ORDER BY graduation_year DESC`,
        [schoolId],
      ),
    ]);

    const data: AdminAlumniStats = {
      total: toNumber(total?.cnt),
      active: toNumber(active?.cnt),
      total_donations: toNumber(totalDonations?.total),
      by_year: byYear.map(normalizeStatsYear),
    };

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(alumniIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const alumni = await getAlumniOrThrow(req.params.id, schoolId);
    const donations = await selectAlumniDonations(req.params.id, schoolId);
    const data: AdminAlumniDetail = { ...alumni, donations };
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(alumniCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminAlumniCreatePayload;
    const id = uuidv4();

    await qRun(
      `INSERT INTO alumni (
         id, name, email, phone, graduation_year, degree, department,
         current_company, current_position, location, linkedin_url,
         engagement_level, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        payload.name.trim(),
        nullableText(payload.email),
        nullableText(payload.phone),
        payload.graduation_year,
        nullableText(payload.degree),
        nullableText(payload.department),
        nullableText(payload.current_company),
        nullableText(payload.current_position),
        nullableText(payload.location),
        nullableText(payload.linkedin_url),
        payload.engagement_level ?? "inactive",
        nullableText(payload.notes),
        schoolId,
      ],
    );

    const alumni = await getAlumniOrThrow(id, schoolId);
    res.status(201).json({ status: "success", data: alumni });
  }),
);

router.put(
  "/:id",
  validate(alumniUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAlumniOrThrow(req.params.id, schoolId);
    const payload = req.body as AdminAlumniUpdatePayload;

    await qRun(
      `UPDATE alumni
       SET name = ?,
           email = ?,
           phone = ?,
           graduation_year = ?,
           degree = ?,
           department = ?,
           current_company = ?,
           current_position = ?,
           location = ?,
           linkedin_url = ?,
           engagement_level = ?,
           notes = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        payload.name === undefined ? existing.name : payload.name.trim(),
        textOrExisting(payload.email, existing.email),
        textOrExisting(payload.phone, existing.phone),
        payload.graduation_year ?? existing.graduation_year,
        textOrExisting(payload.degree, existing.degree),
        textOrExisting(payload.department, existing.department),
        textOrExisting(payload.current_company, existing.current_company),
        textOrExisting(payload.current_position, existing.current_position),
        textOrExisting(payload.location, existing.location),
        textOrExisting(payload.linkedin_url, existing.linkedin_url),
        payload.engagement_level ?? existing.engagement_level,
        textOrExisting(payload.notes, existing.notes),
        req.params.id,
        schoolId,
      ],
    );

    const alumni = await getAlumniOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data: alumni });
  }),
);

router.delete(
  "/:id",
  validate(alumniIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getAlumniOrThrow(req.params.id, schoolId);

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM alumni_donations WHERE alumni_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      await trx.raw("DELETE FROM alumni WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    });

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.get(
  "/:id/donations",
  validate(alumniDonationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getAlumniOrThrow(req.params.id, schoolId);
    const data = await selectAlumniDonations(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/donations",
  validate(alumniDonationCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getAlumniOrThrow(req.params.id, schoolId);
    const payload = req.body as AdminAlumniDonationCreatePayload;
    const id = uuidv4();

    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO alumni_donations (
           id, alumni_id, amount, purpose, date, payment_method,
           receipt_number, status, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          req.params.id,
          payload.amount,
          nullableText(payload.purpose),
          payload.date.trim(),
          payload.payment_method ?? null,
          nullableText(payload.receipt_number),
          payload.status ?? "completed",
          schoolId,
        ],
      );

      await trx.raw(
        `UPDATE alumni
         SET total_donations = total_donations + ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [payload.amount, req.params.id, schoolId],
      );
    });

    const donation = await selectDonationById(id, schoolId);
    if (!donation) {
      throw new AppError("Alumni donation could not be loaded after create", 500);
    }

    res.status(201).json({ status: "success", data: donation });
  }),
);

export default router;
