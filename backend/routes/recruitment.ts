import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { recruitmentSchema } from "../validations";

const COLS =
  "id, job_title, department, description, requirements, salary_range, deadline, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const department =
      typeof req.query.department === "string"
        ? req.query.department
        : undefined;
    let query = `SELECT ${COLS} FROM recruitment WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (department) {
      query += " AND department = ?";
      params.push(department);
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
      .prepare(`SELECT ${COLS} FROM recruitment WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Recruitment posting not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(recruitmentSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      job_title,
      department,
      description,
      requirements,
      salary_range,
      deadline,
      status,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO recruitment (id, job_title, department, description, requirements, salary_range, deadline, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      job_title,
      department,
      description || null,
      requirements || null,
      salary_range || null,
      deadline || null,
      status || "open",
      req.user.school_id,
    );
    const record = db
      .prepare(`SELECT ${COLS} FROM recruitment WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  validate(recruitmentSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM recruitment WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing)
      return next(new AppError("Recruitment posting not found", 404));
    const {
      job_title,
      department,
      description,
      requirements,
      salary_range,
      deadline,
      status,
    } = req.body;
    db.prepare(
      "UPDATE recruitment SET job_title = ?, department = ?, description = ?, requirements = ?, salary_range = ?, deadline = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      job_title,
      department,
      description || null,
      requirements || null,
      salary_range || null,
      deadline || null,
      status || "open",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM recruitment WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM recruitment WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing)
      return next(new AppError("Recruitment posting not found", 404));
    db.prepare("DELETE FROM recruitment WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Recruitment posting deleted" });
  }),
);

export default router;
