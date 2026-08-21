import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminFeeStructure,
  AdminFeeStructureCreatePayload,
  AdminFeeStructureFilters,
  AdminFeeStructureUpdatePayload,
} from "../../shared/admin-fee-structures";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  feeStructureCreateSchema,
  feeStructureIdSchema,
  feeStructureListSchema,
  feeStructureUpdateSchema,
} from "../validations";

const FEE_STRUCTURE_COLS =
  "id, name, grade, amount, frequency, category, academic_year, status, school_id, created_at, updated_at";

type DbFeeStructure = Omit<AdminFeeStructure, "amount"> & {
  amount: number | string;
};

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

function normalizeAmount(value: number | string): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeFeeStructure(row: DbFeeStructure): AdminFeeStructure {
  return {
    ...row,
    amount: normalizeAmount(row.amount),
  };
}

function normalizeOptionalFeeStructure(
  row: DbFeeStructure | undefined,
): AdminFeeStructure | undefined {
  return row ? normalizeFeeStructure(row) : undefined;
}

async function selectFeeStructureById(
  id: string,
  schoolId: string,
): Promise<AdminFeeStructure | undefined> {
  return normalizeOptionalFeeStructure(
    await qGet<DbFeeStructure>(
      `SELECT ${FEE_STRUCTURE_COLS}
       FROM fee_structures
       WHERE id = ? AND school_id = ?`,
      [id, schoolId],
    ),
  );
}

async function getFeeStructureOrThrow(id: string, schoolId: string): Promise<AdminFeeStructure> {
  const feeStructure = await selectFeeStructureById(id, schoolId);
  if (!feeStructure) {
    throw new AppError("Fee structure not found", 404);
  }
  return feeStructure;
}

router.get(
  "/",
  validate(feeStructureListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = req.query as {
      grade?: string;
      category?: AdminFeeStructureFilters["category"];
      academic_year?: string;
      status?: AdminFeeStructureFilters["status"];
    };

    let query = `SELECT ${FEE_STRUCTURE_COLS} FROM fee_structures WHERE school_id = ?`;
    const params: Array<string | number> = [schoolId];

    if (filters.grade) {
      query += " AND grade = ?";
      params.push(filters.grade.trim());
    }
    if (filters.category) {
      query += " AND category = ?";
      params.push(filters.category);
    }
    if (filters.academic_year) {
      query += " AND academic_year = ?";
      params.push(filters.academic_year.trim());
    }
    if (filters.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }

    query += " ORDER BY grade ASC, name ASC";
    const rows = await qAll<DbFeeStructure>(query, params);
    const data = rows.map(normalizeFeeStructure);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(feeStructureIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getFeeStructureOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(feeStructureCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminFeeStructureCreatePayload;
    const id = uuidv4();

    await qRun(
      `INSERT INTO fee_structures (
         id, name, grade, amount, frequency, category, academic_year,
         status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        payload.name.trim(),
        nullableText(payload.grade),
        payload.amount,
        payload.frequency ?? "monthly",
        payload.category ?? "tuition",
        nullableText(payload.academic_year),
        payload.status ?? "active",
        schoolId,
      ],
    );

    const data = await getFeeStructureOrThrow(id, schoolId);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(feeStructureUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getFeeStructureOrThrow(req.params.id, schoolId);
    const payload = req.body as AdminFeeStructureUpdatePayload;

    await qRun(
      `UPDATE fee_structures
       SET name = ?,
           grade = ?,
           amount = ?,
           frequency = ?,
           category = ?,
           academic_year = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        payload.name === undefined ? existing.name : payload.name.trim(),
        textOrExisting(payload.grade, existing.grade),
        payload.amount ?? existing.amount,
        payload.frequency ?? existing.frequency,
        payload.category ?? existing.category,
        textOrExisting(payload.academic_year, existing.academic_year),
        payload.status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getFeeStructureOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(feeStructureIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getFeeStructureOrThrow(req.params.id, schoolId);

    await qRun("DELETE FROM fee_structures WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
