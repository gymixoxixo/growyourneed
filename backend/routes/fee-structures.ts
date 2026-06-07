import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminFeeStructure,
  AdminFeeStructureCreatePayload,
  AdminFeeStructureFilters,
  AdminFeeStructureUpdatePayload,
} from "../../shared/admin-fee-structures";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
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

function textOrExisting(
  value: string | undefined,
  existing: string | null,
): string | null {
  return value === undefined ? existing : nullableText(value);
}

function selectFeeStructureById(
  id: string,
  schoolId: string,
): AdminFeeStructure | undefined {
  return db
    .prepare(
      `SELECT ${FEE_STRUCTURE_COLS}
       FROM fee_structures
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as AdminFeeStructure | undefined;
}

function getFeeStructureOrThrow(
  id: string,
  schoolId: string,
): AdminFeeStructure {
  const feeStructure = selectFeeStructureById(id, schoolId);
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
    const data = db.prepare(query).all(...params) as AdminFeeStructure[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(feeStructureIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getFeeStructureOrThrow(req.params.id, schoolId);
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

    db.prepare(
      `INSERT INTO fee_structures (
         id, name, grade, amount, frequency, category, academic_year,
         status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      payload.name.trim(),
      nullableText(payload.grade),
      payload.amount,
      payload.frequency ?? "monthly",
      payload.category ?? "tuition",
      nullableText(payload.academic_year),
      payload.status ?? "active",
      schoolId,
    );

    const data = getFeeStructureOrThrow(id, schoolId);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(feeStructureUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getFeeStructureOrThrow(req.params.id, schoolId);
    const payload = req.body as AdminFeeStructureUpdatePayload;

    db.prepare(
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
    ).run(
      payload.name === undefined ? existing.name : payload.name.trim(),
      textOrExisting(payload.grade, existing.grade),
      payload.amount ?? existing.amount,
      payload.frequency ?? existing.frequency,
      payload.category ?? existing.category,
      textOrExisting(payload.academic_year, existing.academic_year),
      payload.status ?? existing.status,
      req.params.id,
      schoolId,
    );

    const data = getFeeStructureOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(feeStructureIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    getFeeStructureOrThrow(req.params.id, schoolId);

    db.prepare("DELETE FROM fee_structures WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
