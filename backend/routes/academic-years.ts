import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { academicYearRolloverSchema, academicYearSchema } from "../validations";

const COLS =
  "id, name, start_date, end_date, is_current, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all academic years
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM academic_years WHERE school_id = ? ORDER BY start_date DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// GET current year
router.get(
  "/current",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS} FROM academic_years WHERE school_id = ? AND is_current = 1`,
      )
      .get(req.user.school_id);
    res.json({ status: "success", data: row || null });
  }),
);

// POST create
router.post(
  "/",
  restrictTo("admin"),
  validate(academicYearSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, start_date, end_date, is_current } = req.body;
    const id = uuidv4();
    if (is_current) {
      db.prepare(
        "UPDATE academic_years SET is_current = 0 WHERE school_id = ?",
      ).run(req.user.school_id);
    }
    db.prepare(
      `INSERT INTO academic_years (id, name, start_date, end_date, is_current, status, school_id) VALUES (?,?,?,?,?,?,?)`,
    ).run(
      id,
      name,
      start_date,
      end_date,
      is_current ? 1 : 0,
      "planning",
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT update
router.put(
  "/:id",
  restrictTo("admin"),
  validate(academicYearSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, start_date, end_date, is_current, status } = req.body;
    if (is_current) {
      db.prepare(
        "UPDATE academic_years SET is_current = 0 WHERE school_id = ?",
      ).run(req.user.school_id);
    }
    db.prepare(
      `UPDATE academic_years SET name=COALESCE(?,name), start_date=COALESCE(?,start_date), end_date=COALESCE(?,end_date), is_current=COALESCE(?,is_current), status=COALESCE(?,status), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      name,
      start_date,
      end_date,
      is_current !== undefined ? (is_current ? 1 : 0) : undefined,
      status,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const year = db
      .prepare(
        "SELECT is_current FROM academic_years WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id);
    if (year?.is_current)
      return res
        .status(400)
        .json({
          status: "error",
          message: "Cannot delete the current academic year",
        });
    db.prepare(
      "DELETE FROM rollover_logs WHERE (from_year_id = ? OR to_year_id = ?) AND school_id = ?",
    ).run(req.params.id, req.params.id, req.user.school_id);
    db.prepare("DELETE FROM academic_years WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: null });
  }),
);

// POST rollover — promote students
router.post(
  "/rollover",
  restrictTo("admin"),
  validate(academicYearRolloverSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { from_year_id, to_year_id, action } = req.body;
    if (!from_year_id || !to_year_id)
      return res
        .status(400)
        .json({
          status: "error",
          message: "from_year_id and to_year_id required",
        });
    const id = uuidv4();
    const studentCount = db
      .prepare("SELECT COUNT(*) as cnt FROM students WHERE school_id = ?")
      .get(req.user.school_id);
    const classCount = db
      .prepare("SELECT COUNT(*) as cnt FROM classes WHERE school_id = ?")
      .get(req.user.school_id);
    db.prepare(
      `INSERT INTO rollover_logs (id, from_year_id, to_year_id, action, affected_students, affected_sections, status, performed_by, details, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      from_year_id,
      to_year_id,
      action || "promote",
      studentCount.cnt,
      classCount.cnt,
      "completed",
      req.user.id,
      `Rollover: ${action || "promote"} ${studentCount.cnt} students across ${classCount.cnt} sections`,
      req.user.school_id,
    );
    // Mark old year as archived and new as active
    db.prepare(
      "UPDATE academic_years SET status = 'archived', is_current = 0 WHERE id = ? AND school_id = ?",
    ).run(from_year_id, req.user.school_id);
    db.prepare(
      "UPDATE academic_years SET status = 'active', is_current = 1 WHERE id = ? AND school_id = ?",
    ).run(to_year_id, req.user.school_id);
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
        `SELECT r.id, r.from_year_id, r.to_year_id, r.action, r.affected_students, r.affected_sections, r.status, r.performed_by, r.details, r.school_id, r.created_at, fy.name as from_year_name, ty.name as to_year_name FROM rollover_logs r LEFT JOIN academic_years fy ON r.from_year_id = fy.id LEFT JOIN academic_years ty ON r.to_year_id = ty.id WHERE r.school_id = ? ORDER BY r.created_at DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

export default router;
