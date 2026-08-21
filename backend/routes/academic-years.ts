import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAcademicYear,
  AdminAcademicYearCreatePayload,
  AdminAcademicYearRolloverAction,
  AdminAcademicYearRolloverLog,
  AdminAcademicYearRolloverPayload,
  AdminAcademicYearUpdatePayload,
} from "../../shared/admin-academic-years";
import { knex, qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  academicYearCreateSchema,
  academicYearCurrentSchema,
  academicYearIdSchema,
  academicYearListSchema,
  academicYearRolloverLogsSchema,
  academicYearRolloverSchema,
  academicYearUpdateSchema,
} from "../validations";

interface CountRow {
  cnt: number | string;
}

interface DbAcademicYear extends Omit<AdminAcademicYear, "is_current"> {
  is_current: boolean | number | string;
}

interface DbAcademicYearRolloverLog
  extends Omit<AdminAcademicYearRolloverLog, "affected_students" | "affected_sections"> {
  affected_students: number | string;
  affected_sections: number | string;
}

interface RolloverExecutionResult {
  id: string;
  fromYear: AdminAcademicYear;
  toYear: AdminAcademicYear;
  action: AdminAcademicYearRolloverAction;
  affectedStudents: number;
  affectedSections: number;
}

const ACADEMIC_YEAR_COLS =
  "id, name, start_date, end_date, is_current, status, school_id, created_at, updated_at";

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

function isCurrent(value: boolean | number | undefined): boolean {
  return value === true || value === 1;
}

function toNumber(value: number | string | null | undefined) {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function toBooleanNumber(value: boolean | number | string): number {
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (typeof value === "string") {
    return value.toLowerCase() === "true" || value === "1" ? 1 : 0;
  }
  return value === 1 ? 1 : 0;
}

function normalizeAcademicYear(row: DbAcademicYear): AdminAcademicYear {
  return {
    ...row,
    is_current: toBooleanNumber(row.is_current),
  };
}

function normalizeRolloverLog(row: DbAcademicYearRolloverLog): AdminAcademicYearRolloverLog {
  return {
    ...row,
    affected_students: toNumber(row.affected_students),
    affected_sections: toNumber(row.affected_sections),
  };
}

async function selectAcademicYearById(
  id: string,
  schoolId: string,
): Promise<AdminAcademicYear | undefined> {
  const row = await qGet<DbAcademicYear>(
    `SELECT ${ACADEMIC_YEAR_COLS}
     FROM academic_years
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeAcademicYear(row) : undefined;
}

async function getAcademicYearOrThrow(id: string, schoolId: string): Promise<AdminAcademicYear> {
  const year = await selectAcademicYearById(id, schoolId);
  if (!year) {
    throw new AppError("Academic year not found", 404);
  }
  return year;
}

function emitAcademicYearUpdated(schoolId: string, year: AdminAcademicYear) {
  emitToSchool(schoolId, "academic-year:updated", {
    id: year.id,
    name: year.name,
    status: year.status,
    is_current: year.is_current,
    action: "updated",
  });
}

async function countSchoolRows(tableName: "students" | "classes", schoolId: string) {
  const row = await qGet<CountRow>(`SELECT COUNT(*) as cnt FROM ${tableName} WHERE school_id = ?`, [
    schoolId,
  ]);
  return toNumber(row?.cnt);
}

async function executeAcademicYearRollover(
  schoolId: string,
  body: AdminAcademicYearRolloverPayload,
  performedBy: string,
): Promise<RolloverExecutionResult> {
  const fromYear = await getAcademicYearOrThrow(body.from_year_id, schoolId);
  const toYear = await getAcademicYearOrThrow(body.to_year_id, schoolId);
  const id = uuidv4();
  const action: AdminAcademicYearRolloverAction = body.action ?? "promote";
  const affectedStudents = await countSchoolRows("students", schoolId);
  const affectedSections = await countSchoolRows("classes", schoolId);

  await knex.transaction(async (trx) => {
    await trx.raw(
      `INSERT INTO rollover_logs (
         id, from_year_id, to_year_id, action, affected_students,
         affected_sections, status, performed_by, details, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        fromYear.id,
        toYear.id,
        action,
        affectedStudents,
        affectedSections,
        "completed",
        performedBy,
        `Rollover: ${action} ${affectedStudents} students across ${affectedSections} sections`,
        schoolId,
      ],
    );
    await trx.raw(
      "UPDATE academic_years SET status = 'archived', is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [fromYear.id, schoolId],
    );
    await trx.raw(
      "UPDATE academic_years SET status = 'active', is_current = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [toYear.id, schoolId],
    );
  });

  return { id, fromYear, toYear, action, affectedStudents, affectedSections };
}

router.get(
  "/",
  validate(academicYearListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<DbAcademicYear>(
      `SELECT ${ACADEMIC_YEAR_COLS}
       FROM academic_years
       WHERE school_id = ?
       ORDER BY start_date DESC`,
      [schoolId],
    );
    const data = rows.map(normalizeAcademicYear);

    res.json({ status: "success", data });
  }),
);

router.get(
  "/current",
  validate(academicYearCurrentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await qGet<DbAcademicYear>(
      `SELECT ${ACADEMIC_YEAR_COLS}
       FROM academic_years
       WHERE school_id = ? AND is_current = 1
       ORDER BY start_date DESC
       LIMIT 1`,
      [schoolId],
    );
    const data = row ? normalizeAcademicYear(row) : null;

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(academicYearIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getAcademicYearOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(academicYearCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as AdminAcademicYearCreatePayload;
    const id = uuidv4();
    const current = isCurrent(body.is_current);

    await knex.transaction(async (trx) => {
      if (current) {
        await trx.raw(
          "UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?",
          [schoolId],
        );
      }

      await trx.raw(
        `INSERT INTO academic_years (
           id, name, start_date, end_date, is_current, status, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          body.name.trim(),
          body.start_date.trim(),
          body.end_date.trim(),
          current ? 1 : 0,
          body.status ?? (current ? "active" : "planning"),
          schoolId,
        ],
      );
    });
    const year = await getAcademicYearOrThrow(id, schoolId);

    emitToSchool(schoolId, "academic-year:created", {
      id: year.id,
      name: year.name,
      status: year.status,
      is_current: year.is_current,
      action: "created",
    });
    if (year.is_current) {
      emitAcademicYearUpdated(schoolId, year);
    }

    res.status(201).json({ status: "success", data: year });
  }),
);

router.put(
  "/:id",
  validate(academicYearUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAcademicYearOrThrow(req.params.id, schoolId);
    const body = req.body as AdminAcademicYearUpdatePayload;
    const current =
      body.is_current === undefined ? Boolean(existing.is_current) : isCurrent(body.is_current);

    if (
      body.start_date !== undefined &&
      body.end_date === undefined &&
      Date.parse(existing.end_date) < Date.parse(body.start_date)
    ) {
      throw new AppError("End date must be on or after start date", 400);
    }
    if (
      body.end_date !== undefined &&
      body.start_date === undefined &&
      Date.parse(body.end_date) < Date.parse(existing.start_date)
    ) {
      throw new AppError("End date must be on or after start date", 400);
    }

    await knex.transaction(async (trx) => {
      if (body.is_current !== undefined && current) {
        await trx.raw(
          "UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?",
          [schoolId],
        );
      }

      await trx.raw(
        `UPDATE academic_years
         SET name = ?,
             start_date = ?,
             end_date = ?,
             is_current = ?,
             status = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [
          body.name === undefined ? existing.name : body.name.trim(),
          body.start_date === undefined ? existing.start_date : body.start_date.trim(),
          body.end_date === undefined ? existing.end_date : body.end_date.trim(),
          body.is_current === undefined ? existing.is_current : current ? 1 : 0,
          body.status ?? existing.status,
          req.params.id,
          schoolId,
        ],
      );
    });
    const year = await getAcademicYearOrThrow(req.params.id, schoolId);

    emitAcademicYearUpdated(schoolId, year);
    res.json({ status: "success", data: year });
  }),
);

router.delete(
  "/:id",
  validate(academicYearIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const year = await getAcademicYearOrThrow(req.params.id, schoolId);
    if (year.is_current) {
      throw new AppError("Cannot delete the current academic year", 400);
    }

    await knex.transaction(async (trx) => {
      await trx.raw(
        "DELETE FROM rollover_logs WHERE (from_year_id = ? OR to_year_id = ?) AND school_id = ?",
        [req.params.id, req.params.id, schoolId],
      );
      await trx.raw("DELETE FROM academic_years WHERE id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
    });

    emitToSchool(schoolId, "academic-year:deleted", {
      id: year.id,
      name: year.name,
      status: year.status,
      is_current: year.is_current,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.post(
  "/rollover",
  validate(academicYearRolloverSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as AdminAcademicYearRolloverPayload;
    if (body.from_year_id === body.to_year_id) {
      throw new AppError("Source and target academic years must differ", 400);
    }

    const result = await executeAcademicYearRollover(schoolId, body, req.user.id);

    emitToSchool(schoolId, "academic-year:rollover", {
      id: result.id,
      from_year_id: result.fromYear.id,
      to_year_id: result.toYear.id,
      action: result.action,
      status: "completed",
    });
    emitAcademicYearUpdated(schoolId, await getAcademicYearOrThrow(result.toYear.id, schoolId));

    res.json({
      status: "success",
      data: {
        id: result.id,
        affected_students: result.affectedStudents,
        affected_sections: result.affectedSections,
      },
    });
  }),
);

router.get(
  "/rollover/logs",
  validate(academicYearRolloverLogsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<DbAcademicYearRolloverLog>(
      `SELECT r.id, r.from_year_id, r.to_year_id, r.action,
              r.affected_students, r.affected_sections, r.status,
              r.performed_by, r.details, r.school_id, r.created_at,
              fy.name AS from_year_name, ty.name AS to_year_name
       FROM rollover_logs r
       LEFT JOIN academic_years fy
         ON r.from_year_id = fy.id AND fy.school_id = r.school_id
       LEFT JOIN academic_years ty
         ON r.to_year_id = ty.id AND ty.school_id = r.school_id
       WHERE r.school_id = ?
       ORDER BY r.created_at DESC`,
      [schoolId],
    );
    const data = rows.map(normalizeRolloverLog);

    res.json({ status: "success", data });
  }),
);

export default router;
