import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminVisitor,
  AdminVisitorCreatePayload,
  AdminVisitorUpdatePayload,
} from "../../shared/admin-visitors";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  visitorCreateSchema,
  visitorIdSchema,
  visitorListSchema,
  visitorStatsSchema,
  visitorUpdateSchema,
} from "../validations";

const VISITOR_COLUMNS = `
  id,
  name,
  phone,
  email,
  purpose,
  visiting_whom,
  id_type,
  id_number,
  check_in,
  check_out,
  badge_number,
  vehicle_number,
  status,
  notes,
  school_id,
  created_at,
  updated_at
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

type NumericValue = number | string;

interface CountRow {
  count: NumericValue;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: NumericValue | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function getVisitor(id: string, schoolId: string): Promise<AdminVisitor | undefined> {
  return qGet<AdminVisitor>(
    `SELECT ${VISITOR_COLUMNS} FROM visitors WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(visitorListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const date = typeof req.query.date === "string" ? req.query.date : "";
    const purpose = typeof req.query.purpose === "string" ? req.query.purpose : "";

    let sql = `SELECT ${VISITOR_COLUMNS} FROM visitors WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    if (date) {
      sql += " AND date(check_in) = ?";
      params.push(date);
    }
    if (purpose) {
      sql += " AND purpose = ?";
      params.push(purpose);
    }

    sql += " ORDER BY check_in DESC";
    const visitors = await qAll<AdminVisitor>(sql, params);
    res.json({ status: "success", data: visitors });
  }),
);

router.get(
  "/stats/today",
  validate(visitorStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const today = new Date().toISOString().split("T")[0];
    const [totalToday, currentlyIn, checkedOut] = await Promise.all([
      qGet<CountRow>(
        "SELECT COUNT(*) as count FROM visitors WHERE school_id = ? AND date(check_in) = ?",
        [schoolId, today],
      ),
      qGet<CountRow>(
        "SELECT COUNT(*) as count FROM visitors WHERE school_id = ? AND status = 'checked-in'",
        [schoolId],
      ),
      qGet<CountRow>(
        "SELECT COUNT(*) as count FROM visitors WHERE school_id = ? AND date(check_in) = ? AND status = 'checked-out'",
        [schoolId, today],
      ),
    ]);

    res.json({
      status: "success",
      data: {
        total_today: toNumber(totalToday?.count),
        currently_in: toNumber(currentlyIn?.count),
        checked_out: toNumber(checkedOut?.count),
      },
    });
  }),
);

router.get(
  "/:id",
  validate(visitorIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const visitor = await getVisitor(req.params.id, schoolId);
    if (!visitor) {
      throw new AppError("Visitor not found", 404);
    }
    res.json({ status: "success", data: visitor });
  }),
);

router.post(
  "/",
  validate(visitorCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      name,
      phone,
      email,
      purpose,
      visiting_whom,
      id_type,
      id_number,
      badge_number,
      vehicle_number,
      notes,
    } = req.body as AdminVisitorCreatePayload;
    const id = uuidv4();

    await qRun(
      `INSERT INTO visitors (
         id,
         name,
         phone,
         email,
         purpose,
         visiting_whom,
         id_type,
         id_number,
         check_in,
         badge_number,
         vehicle_number,
         status,
         notes,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        name.trim(),
        normalizeOptionalText(phone),
        normalizeOptionalText(email),
        purpose ?? "visit",
        normalizeOptionalText(visiting_whom),
        id_type ?? null,
        normalizeOptionalText(id_number),
        new Date().toISOString(),
        normalizeOptionalText(badge_number),
        normalizeOptionalText(vehicle_number),
        "checked-in",
        normalizeOptionalText(notes),
        schoolId,
      ],
    );

    const visitor = await getVisitor(id, schoolId);
    if (!visitor) {
      throw new AppError("Visitor could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: visitor });
  }),
);

router.put(
  "/:id/checkout",
  validate(visitorIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const visitor = await getVisitor(req.params.id, schoolId);
    if (!visitor) {
      throw new AppError("Visitor not found", 404);
    }
    if (visitor.status !== "checked-in") {
      throw new AppError("Only checked-in visitors can be checked out", 400);
    }

    await qRun(
      `UPDATE visitors
       SET check_out = ?,
           status = 'checked-out',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [new Date().toISOString(), req.params.id, schoolId],
    );

    const updated = await getVisitor(req.params.id, schoolId);
    if (!updated) {
      throw new AppError("Visitor could not be loaded", 500);
    }
    res.json({ status: "success", data: updated });
  }),
);

router.put(
  "/:id",
  validate(visitorUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getVisitor(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Visitor not found", 404);
    }

    const body = req.body as Omit<AdminVisitorUpdatePayload, "id">;
    await qRun(
      `UPDATE visitors
       SET name = ?,
           phone = ?,
           email = ?,
           purpose = ?,
           visiting_whom = ?,
           id_type = ?,
           id_number = ?,
           badge_number = ?,
           vehicle_number = ?,
           notes = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        body.name === undefined ? existing.name : body.name.trim(),
        body.phone === undefined ? existing.phone : normalizeOptionalText(body.phone),
        body.email === undefined ? existing.email : normalizeOptionalText(body.email),
        body.purpose ?? existing.purpose,
        body.visiting_whom === undefined
          ? existing.visiting_whom
          : normalizeOptionalText(body.visiting_whom),
        body.id_type === undefined ? existing.id_type : body.id_type,
        body.id_number === undefined ? existing.id_number : normalizeOptionalText(body.id_number),
        body.badge_number === undefined
          ? existing.badge_number
          : normalizeOptionalText(body.badge_number),
        body.vehicle_number === undefined
          ? existing.vehicle_number
          : normalizeOptionalText(body.vehicle_number),
        body.notes === undefined ? existing.notes : normalizeOptionalText(body.notes),
        req.params.id,
        schoolId,
      ],
    );

    const updated = await getVisitor(req.params.id, schoolId);
    if (!updated) {
      throw new AppError("Visitor could not be loaded", 500);
    }
    res.json({ status: "success", data: updated });
  }),
);

router.delete(
  "/:id",
  validate(visitorIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getVisitor(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Visitor not found", 404);
    }

    await qRun("DELETE FROM visitors WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
