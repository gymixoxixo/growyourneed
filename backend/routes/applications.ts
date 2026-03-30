import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { ApplicationRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { applicationSchema, statusUpdateSchema } from "../validations";

const APPLICATION_STATUSES = [
  "pending",
  "reviewing",
  "accepted",
  "rejected",
] as const;
const COLUMNS =
  "id, student_name, parent_name, email, phone, grade_applying_for, status, notes, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${COLUMNS} FROM applications WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query +=
        " AND (student_name LIKE ? OR email LIKE ? OR parent_name LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params) as ApplicationRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLUMNS} FROM applications WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as ApplicationRow | undefined;
    if (!data) return next(new AppError("Application not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(applicationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_name,
      parent_name,
      email,
      phone,
      grade_applying_for,
      notes,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO applications (id, student_name, parent_name, email, phone, grade_applying_for, status, notes, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      student_name,
      parent_name || null,
      email,
      phone || null,
      grade_applying_for || null,
      "pending",
      notes || null,
      req.user.school_id,
    );
    const application = db
      .prepare(`SELECT ${COLUMNS} FROM applications WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id) as ApplicationRow;
    res.status(201).json({ status: "success", data: application });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(applicationSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM applications WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing) return next(new AppError("Application not found", 404));
    const {
      student_name,
      parent_name,
      email,
      phone,
      grade_applying_for,
      notes,
    } = req.body;
    db.prepare(
      "UPDATE applications SET student_name = ?, parent_name = ?, email = ?, phone = ?, grade_applying_for = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      student_name,
      parent_name || null,
      email,
      phone || null,
      grade_applying_for || null,
      notes || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLUMNS} FROM applications WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as ApplicationRow;
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/status",
  restrictTo("admin"),
  validate(statusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM applications WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing) return next(new AppError("Application not found", 404));
    const { status } = req.body;
    if (!(APPLICATION_STATUSES as readonly string[]).includes(status))
      return next(
        new AppError(
          "Invalid status. Must be one of: pending, reviewing, accepted, rejected",
          400,
        ),
      );
    db.prepare(
      "UPDATE applications SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(status, req.params.id, req.user.school_id);
    const data = db
      .prepare(`SELECT ${COLUMNS} FROM applications WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as ApplicationRow;
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM applications WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing) return next(new AppError("Application not found", 404));
    db.prepare("DELETE FROM applications WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Application deleted" });
  }),
);

export default router;
