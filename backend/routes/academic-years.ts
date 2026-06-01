import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { academicYearRolloverSchema, academicYearSchema } from "../validations";

type AcademicYearStatus = "planning" | "active" | "completed" | "archived";
type AcademicYearRolloverAction = "promote" | "retain" | "transfer" | "archive";

interface AcademicYearRow {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: number;
  status: AcademicYearStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface AcademicYearBody {
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean | number;
  status?: AcademicYearStatus;
}

interface RolloverBody {
  from_year_id: string;
  to_year_id: string;
  action?: AcademicYearRolloverAction;
}

interface CountRow {
  cnt: number;
}

const COLS =
  "id, name, start_date, end_date, is_current, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

function isCurrent(value: boolean | number | undefined): boolean {
  return value === true || value === 1;
}

function fetchAcademicYear(id: string, schoolId: string): AcademicYearRow {
  const year = db
    .prepare(`SELECT ${COLS} FROM academic_years WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as AcademicYearRow | undefined;
  if (!year) {
    throw new AppError("Academic year not found", 404);
  }
  return year;
}

function emitAcademicYearUpdated(schoolId: string, year: AcademicYearRow) {
  emitToSchool(schoolId, "academic-year:updated", {
    id: year.id,
    name: year.name,
    status: year.status,
    is_current: year.is_current,
    action: "updated",
  });
}

// GET all academic years
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM academic_years
         WHERE school_id = ?
         ORDER BY start_date DESC`,
      )
      .all(req.user.school_id) as AcademicYearRow[];
    res.json({ status: "success", data });
  }),
);

// GET current year
router.get(
  "/current",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS}
         FROM academic_years
         WHERE school_id = ? AND is_current = 1`,
      )
      .get(req.user.school_id) as AcademicYearRow | undefined;
    res.json({ status: "success", data: row || null });
  }),
);

// POST create
router.post(
  "/",
  restrictTo("admin"),
  validate(academicYearSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as AcademicYearBody;
    const id = uuidv4();
    const current = isCurrent(body.is_current);
    const createYear = db.transaction(() => {
      if (current) {
        db.prepare(
          "UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?",
        ).run(req.user.school_id);
      }
      db.prepare(
        `INSERT INTO academic_years (
           id, name, start_date, end_date, is_current, status, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        body.name,
        body.start_date,
        body.end_date,
        current ? 1 : 0,
        body.status ?? (current ? "active" : "planning"),
        req.user.school_id,
      );
      return fetchAcademicYear(id, req.user.school_id);
    });
    const year = createYear();

    emitToSchool(req.user.school_id, "academic-year:created", {
      id: year.id,
      name: year.name,
      status: year.status,
      is_current: year.is_current,
      action: "created",
    });
    if (year.is_current) {
      emitAcademicYearUpdated(req.user.school_id, year);
    }

    res.status(201).json({ status: "success", data: year });
  }),
);

// PUT update
router.put(
  "/:id",
  restrictTo("admin"),
  validate(academicYearSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    fetchAcademicYear(req.params.id, req.user.school_id);
    const body = req.body as AcademicYearBody;
    const current = isCurrent(body.is_current);
    const updateYear = db.transaction(() => {
      if (current) {
        db.prepare(
          "UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?",
        ).run(req.user.school_id);
      }
      db.prepare(
        `UPDATE academic_years
         SET name = COALESCE(?, name),
             start_date = COALESCE(?, start_date),
             end_date = COALESCE(?, end_date),
             is_current = COALESCE(?, is_current),
             status = COALESCE(?, status),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      ).run(
        body.name,
        body.start_date,
        body.end_date,
        body.is_current !== undefined ? (current ? 1 : 0) : null,
        body.status,
        req.params.id,
        req.user.school_id,
      );
      return fetchAcademicYear(req.params.id, req.user.school_id);
    });
    const year = updateYear();

    emitAcademicYearUpdated(req.user.school_id, year);
    res.json({ status: "success", data: year });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const year = fetchAcademicYear(req.params.id, req.user.school_id);
    if (year.is_current) {
      throw new AppError("Cannot delete the current academic year", 400);
    }

    db.transaction(() => {
      db.prepare(
        "DELETE FROM rollover_logs WHERE (from_year_id = ? OR to_year_id = ?) AND school_id = ?",
      ).run(req.params.id, req.params.id, req.user.school_id);
      db.prepare("DELETE FROM academic_years WHERE id = ? AND school_id = ?").run(
        req.params.id,
        req.user.school_id,
      );
    })();

    emitToSchool(req.user.school_id, "academic-year:deleted", {
      id: year.id,
      name: year.name,
      status: year.status,
      is_current: year.is_current,
      action: "deleted",
    });
    res.json({ status: "success", data: null });
  }),
);

// POST rollover - promote students
router.post(
  "/rollover",
  restrictTo("admin"),
  validate(academicYearRolloverSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as RolloverBody;
    if (body.from_year_id === body.to_year_id) {
      throw new AppError("Source and target academic years must differ", 400);
    }

    const fromYear = fetchAcademicYear(body.from_year_id, req.user.school_id);
    const toYear = fetchAcademicYear(body.to_year_id, req.user.school_id);
    const id = uuidv4();
    const action = body.action ?? "promote";
    const studentCount = db
      .prepare("SELECT COUNT(*) as cnt FROM students WHERE school_id = ?")
      .get(req.user.school_id) as CountRow;
    const classCount = db
      .prepare("SELECT COUNT(*) as cnt FROM classes WHERE school_id = ?")
      .get(req.user.school_id) as CountRow;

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
        req.user.school_id,
      );
      db.prepare(
        "UPDATE academic_years SET status = 'archived', is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      ).run(fromYear.id, req.user.school_id);
      db.prepare(
        "UPDATE academic_years SET status = 'active', is_current = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      ).run(toYear.id, req.user.school_id);
    })();

    emitToSchool(req.user.school_id, "academic-year:rollover", {
      id,
      from_year_id: fromYear.id,
      to_year_id: toYear.id,
      action,
      status: "completed",
    });
    emitAcademicYearUpdated(
      req.user.school_id,
      fetchAcademicYear(toYear.id, req.user.school_id),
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

// GET rollover logs
router.get(
  "/rollover/logs",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT r.id, r.from_year_id, r.to_year_id, r.action,
                r.affected_students, r.affected_sections, r.status,
                r.performed_by, r.details, r.school_id, r.created_at,
                fy.name as from_year_name, ty.name as to_year_name
         FROM rollover_logs r
         LEFT JOIN academic_years fy ON r.from_year_id = fy.id
         LEFT JOIN academic_years ty ON r.to_year_id = ty.id
         WHERE r.school_id = ?
         ORDER BY r.created_at DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

export default router;
