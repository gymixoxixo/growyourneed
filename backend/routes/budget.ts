import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { budgetSchema } from "../validations";

const COLS =
  "id, department, category, allocated, spent, fiscal_year, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const fiscal_year =
      typeof req.query.fiscal_year === "string"
        ? req.query.fiscal_year
        : undefined;
    const department =
      typeof req.query.department === "string"
        ? req.query.department
        : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM budget WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (fiscal_year) {
      query += " AND fiscal_year = ?";
      params.push(fiscal_year);
    }
    if (department) {
      query += " AND department = ?";
      params.push(department);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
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
      .prepare(`SELECT ${COLS} FROM budget WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Budget item not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(budgetSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { department, category, allocated, spent, fiscal_year, status } =
      req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO budget (id, department, category, allocated, spent, fiscal_year, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      department,
      category || null,
      allocated,
      spent || 0,
      fiscal_year,
      status || "active",
      req.user.school_id,
    );
    const budget = db
      .prepare(`SELECT ${COLS} FROM budget WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: budget });
  }),
);

router.put(
  "/:id",
  validate(budgetSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM budget WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Budget item not found", 404));
    const { department, category, allocated, spent, fiscal_year, status } =
      req.body;
    db.prepare(
      "UPDATE budget SET department = ?, category = ?, allocated = ?, spent = ?, fiscal_year = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      department,
      category || null,
      allocated,
      spent || 0,
      fiscal_year,
      status || "active",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM budget WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM budget WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Budget item not found", 404));
    db.prepare("DELETE FROM budget WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Budget item deleted" });
  }),
);

export default router;
