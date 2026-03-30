import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { wellnessSchema } from "../validations";

const COLS =
  "id, student_id, category, severity, title, description, recommendations, resolved, resolved_at, counselor_id, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    const severity =
      typeof req.query.severity === "string" ? req.query.severity : undefined;
    const resolved =
      typeof req.query.resolved === "string" ? req.query.resolved : undefined;
    let query = `SELECT ${COLS} FROM wellness_records WHERE school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (student_id) {
      query += " AND student_id = ?";
      params.push(student_id);
    }
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (severity) {
      query += " AND severity = ?";
      params.push(severity);
    }
    if (resolved !== undefined) {
      query += " AND resolved = ?";
      params.push(resolved);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM wellness_records WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Wellness record not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(wellnessSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      category,
      severity,
      title,
      description,
      recommendations,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO wellness_records (id, student_id, category, severity, title, description, recommendations, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      student_id,
      category || "mental",
      severity || "low",
      title,
      description || null,
      recommendations || null,
      req.user.school_id,
    );
    const record = db
      .prepare(`SELECT ${COLS} FROM wellness_records WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(wellnessSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM wellness_records WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Wellness record not found", 404));
    const {
      student_id,
      category,
      severity,
      title,
      description,
      recommendations,
    } = req.body;
    db.prepare(
      "UPDATE wellness_records SET student_id = ?, category = ?, severity = ?, title = ?, description = ?, recommendations = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      student_id,
      category || "mental",
      severity || "low",
      title,
      description || null,
      recommendations || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM wellness_records WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/resolve",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM wellness_records WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Wellness record not found", 404));
    db.prepare(
      "UPDATE wellness_records SET resolved = 1, resolved_at = CURRENT_TIMESTAMP, counselor_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(req.user.id, req.params.id);
    const data = db
      .prepare(`SELECT ${COLS} FROM wellness_records WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM wellness_records WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Wellness record not found", 404));
    db.prepare(
      "DELETE FROM wellness_records WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", message: "Wellness record deleted" });
  }),
);

export default router;
