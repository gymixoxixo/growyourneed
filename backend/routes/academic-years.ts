import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAcademicYear,
  AdminAcademicYearCreatePayload,
  AdminAcademicYearRolloverAction,
  AdminAcademicYearRolloverLog,
  AdminAcademicYearRolloverPayload,
  AdminAcademicYearUpdatePayload,
} from "../../shared/admin-academic-years";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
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
  cnt: number;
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

function selectAcademicYearById(
  id: string,
  schoolId: string,
): AdminAcademicYear | undefined {
  return db
    .prepare(
      `SELECT ${ACADEMIC_YEAR_COLS}
       FROM academic_years
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as AdminAcademicYear | undefined;
}

function getAcademicYearOrThrow(
  id: string,
  schoolId: string,
): AdminAcademicYear {
  const year = selectAcademicYearById(id, schoolId);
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

function countSchoolRows(tableName: "students" | "classes", schoolId: string) {
  return db
    .prepare(`SELECT COUNT(*) as cnt FROM ${tableName} WHERE school_id = ?`)
    .get(schoolId) as CountRow;
}

router.get(
  "/",
  validate(academicYearListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT ${ACADEMIC_YEAR_COLS}
         FROM academic_years
         WHERE school_id = ?
         ORDER BY start_date DESC`,
      )
      .all(schoolId) as AdminAcademicYear[];

    res.json({ status: "success", data });
  }),
);

router.get(
  "/current",
  validate(academicYearCurrentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT ${ACADEMIC_YEAR_COLS}
         FROM academic_years
         WHERE school_id = ? AND is_current = 1
         ORDER BY start_date DESC
         LIMIT 1`,
      )
      .get(schoolId) as AdminAcademicYear | undefined;

    res.json({ status: "success", data: data ?? null });
  }),
);

router.get(
  "/:id",
  validate(academicYearIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getAcademicYearOrThrow(req.params.id, schoolId);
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

    const createYear = db.transaction(() => {
      if (current) {
        db.prepare(
          "UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?",
        ).run(schoolId);
      }

      db.prepare(
        `INSERT INTO academic_years (
           id, name, start_date, end_date, is_current, status, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        body.name.trim(),
        body.start_date.trim(),
        body.end_date.trim(),
        current ? 1 : 0,
        body.status ?? (current ? "active" : "planning"),
        schoolId,
      );

      return getAcademicYearOrThrow(id, schoolId);
    });
    const year = createYear();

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
    const existing = getAcademicYearOrThrow(req.params.id, schoolId);
    const body = req.body as AdminAcademicYearUpdatePayload;
    const current =
      body.is_current === undefined
        ? Boolean(existing.is_current)
        : isCurrent(body.is_current);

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

    const updateYear = db.transaction(() => {
      if (body.is_current !== undefined && current) {
        db.prepare(
          "UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?",
        ).run(schoolId);
      }

      db.prepare(
        `UPDATE academic_years
         SET name = ?,
             start_date = ?,
             end_date = ?,
             is_current = ?,
             status = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      ).run(
        body.name === undefined ? existing.name : body.name.trim(),
        body.start_date === undefined ? existing.start_date : body.start_date.trim(),
        body.end_date === undefined ? existing.end_date : body.end_date.trim(),
        body.is_current === undefined ? existing.is_current : current ? 1 : 0,
        body.status ?? existing.status,
        req.params.id,
        schoolId,
      );

      return getAcademicYearOrThrow(req.params.id, schoolId);
    });
    const year = updateYear();

    emitAcademicYearUpdated(schoolId, year);
    res.json({ status: "success", data: year });
  }),
);

router.delete(
  "/:id",
  validate(academicYearIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const year = getAcademicYearOrThrow(req.params.id, schoolId);
    if (year.is_current) {
      throw new AppError("Cannot delete the current academic year", 400);
    }

    const deleteYear = db.transaction(() => {
      db.prepare(
        "DELETE FROM rollover_logs WHERE (from_year_id = ? OR to_year_id = ?) AND school_id = ?",
      ).run(req.params.id, req.params.id, schoolId);
      db.prepare("DELETE FROM academic_years WHERE id = ? AND school_id = ?").run(
        req.params.id,
        schoolId,
      );
    });
    deleteYear();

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

    const fromYear = getAcademicYearOrThrow(body.from_year_id, schoolId);
    const toYear = getAcademicYearOrThrow(body.to_year_id, schoolId);
    const id = uuidv4();
    const action: AdminAcademicYearRolloverAction = body.action ?? "promote";
    const studentCount = countSchoolRows("students", schoolId);
    const classCount = countSchoolRows("classes", schoolId);

    db.transaction(() => {
      db.prepare(
        `INSERT INTO rollover_logs (
           id, from_year_id, to_year_id, action, affected_students,
           affected_sections, status, performed_by, details, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        fromYear.id,
        toYear.id,
        action,
        studentCount.cnt,
        classCount.cnt,
        "completed",
        req.user.id,
        `Rollover: ${action} ${studentCount.cnt} students across ${classCount.cnt} sections`,
        schoolId,
      );
      db.prepare(
        "UPDATE academic_years SET status = 'archived', is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      ).run(fromYear.id, schoolId);
      db.prepare(
        "UPDATE academic_years SET status = 'active', is_current = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      ).run(toYear.id, schoolId);
    })();

    emitToSchool(schoolId, "academic-year:rollover", {
      id,
      from_year_id: fromYear.id,
      to_year_id: toYear.id,
      action,
      status: "completed",
    });
    emitAcademicYearUpdated(
      schoolId,
      getAcademicYearOrThrow(toYear.id, schoolId),
    );

    res.json({
      status: "success",
      data: {
        id,
        affected_students: studentCount.cnt,
        affected_sections: classCount.cnt,
      },
    });
  }),
);

router.get(
  "/rollover/logs",
  validate(academicYearRolloverLogsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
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
      )
      .all(schoolId) as AdminAcademicYearRolloverLog[];

    res.json({ status: "success", data });
  }),
);

export default router;
