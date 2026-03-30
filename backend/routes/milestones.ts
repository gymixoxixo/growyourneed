import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { milestoneSchema } from "../validations";

const COLS =
  "id, objective_id, title, description, due_date, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const objective_id =
      typeof req.query.objective_id === "string"
        ? req.query.objective_id
        : undefined;
    let query = `SELECT ${COLS} FROM milestones WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (objective_id) {
      query += " AND objective_id = ?";
      params.push(objective_id);
    }
    query += " ORDER BY due_date ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Milestone not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(milestoneSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, description, due_date, status, objective_id } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO milestones (id, title, description, due_date, status, objective_id, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      title,
      description || null,
      due_date || null,
      status || "pending",
      objective_id || null,
      req.user.school_id,
    );
    const milestone = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: milestone });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(milestoneSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM milestones WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Milestone not found", 404));
    const { title, description, due_date, status, objective_id } = req.body;
    db.prepare(
      "UPDATE milestones SET title = ?, description = ?, due_date = ?, status = ?, objective_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      title,
      description || null,
      due_date || null,
      status || "pending",
      objective_id || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM milestones WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Milestone not found", 404));
    db.prepare("DELETE FROM milestones WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Milestone deleted" });
  }),
);

export default router;
