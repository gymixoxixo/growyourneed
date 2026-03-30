import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { substitutionSchema } from "../validations";

const COLS =
  "id, original_teacher_id, substitute_teacher_id, course_id, date, start_time, end_time, reason, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all substitutions
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const date =
      typeof req.query.date === "string" ? req.query.date : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const original_teacher_id =
      typeof req.query.original_teacher_id === "string"
        ? req.query.original_teacher_id
        : undefined;
    const substitute_teacher_id =
      typeof req.query.substitute_teacher_id === "string"
        ? req.query.substitute_teacher_id
        : undefined;
    let query = `SELECT ${COLS} FROM substitutions WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (date) {
      query += " AND date = ?";
      params.push(date);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (original_teacher_id) {
      query += " AND original_teacher_id = ?";
      params.push(original_teacher_id);
    }
    if (substitute_teacher_id) {
      query += " AND substitute_teacher_id = ?";
      params.push(substitute_teacher_id);
    }
    query += " ORDER BY date DESC, start_time ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single substitution
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM substitutions WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Substitution not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create substitution
router.post(
  "/",
  restrictTo("admin"),
  validate(substitutionSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      original_teacher_id,
      substitute_teacher_id,
      course_id,
      date,
      start_time,
      end_time,
      reason,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO substitutions (id, original_teacher_id, substitute_teacher_id, course_id, date, start_time, end_time, reason, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      original_teacher_id,
      substitute_teacher_id,
      course_id || null,
      date,
      start_time,
      end_time,
      reason || null,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM substitutions WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data });
  }),
);

// PUT update substitution
router.put(
  "/:id",
  restrictTo("admin"),
  validate(substitutionSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM substitutions WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Substitution not found", 404));
    const {
      substitute_teacher_id,
      course_id,
      date,
      start_time,
      end_time,
      reason,
      status,
    } = req.body;
    db.prepare(
      `UPDATE substitutions SET substitute_teacher_id=?, course_id=?, date=?, start_time=?, end_time=?, reason=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      substitute_teacher_id,
      course_id || null,
      date,
      start_time,
      end_time,
      reason || null,
      status || "pending",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM substitutions WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// DELETE substitution
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM substitutions WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Substitution not found", 404));
    db.prepare("DELETE FROM substitutions WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Substitution deleted" });
  }),
);

export default router;
