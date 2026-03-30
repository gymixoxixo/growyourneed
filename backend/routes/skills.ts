import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { skillSchema } from "../validations";

const COLS =
  "id, student_id, name, category, level, progress, verified, verified_by, notes, school_id, created_at, updated_at";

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
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${COLS} FROM skills WHERE school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (student_id) {
      query += " AND student_id = ?";
      params.push(student_id);
    }
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (search) {
      query += " AND name LIKE ?";
      params.push(`%${search}%`);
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
      .prepare(`SELECT ${COLS} FROM skills WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Skill not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(skillSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, name, category, level, progress, notes } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO skills (id, student_id, name, category, level, progress, notes, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      student_id,
      name,
      category || "academic",
      level || "beginner",
      progress || 0,
      notes || null,
      req.user.school_id,
    );
    const skill = db.prepare(`SELECT ${COLS} FROM skills WHERE id = ? AND school_id = ?`).get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: skill });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(skillSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM skills WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Skill not found", 404));
    const { student_id, name, category, level, progress, notes } = req.body;
    db.prepare(
      "UPDATE skills SET student_id = ?, name = ?, category = ?, level = ?, progress = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      student_id,
      name,
      category || "academic",
      level || "beginner",
      progress || 0,
      notes || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM skills WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/verify",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM skills WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Skill not found", 404));
    db.prepare(
      "UPDATE skills SET verified = 1, verified_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(req.user.id, req.params.id);
    const data = db
      .prepare(`SELECT ${COLS} FROM skills WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM skills WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Skill not found", 404));
    db.prepare("DELETE FROM skills WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Skill deleted" });
  }),
);

export default router;
