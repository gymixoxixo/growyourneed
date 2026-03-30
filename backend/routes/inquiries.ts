import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { inquirySchema, statusUpdateSchema } from "../validations";

const COLS =
  "id, name, email, phone, message, status, notes, source, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${COLS} FROM inquiries WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (name LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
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
      .prepare(`SELECT ${COLS} FROM inquiries WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Inquiry not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(inquirySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, email, phone, message, source } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO inquiries (id, name, email, phone, message, source, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      name,
      email,
      phone || null,
      message,
      source || null,
      "pending",
      req.user.school_id,
    );
    const inquiry = db
      .prepare(`SELECT ${COLS} FROM inquiries WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: inquiry });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(inquirySchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM inquiries WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Inquiry not found", 404));
    const { name, email, phone, message, source } = req.body;
    db.prepare(
      "UPDATE inquiries SET name = ?, email = ?, phone = ?, message = ?, source = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      name,
      email,
      phone || null,
      message,
      source || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM inquiries WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/status",
  restrictTo("admin"),
  validate(statusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM inquiries WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Inquiry not found", 404));
    const { status } = req.body;
    if (!["pending", "responded", "converted", "closed"].includes(status))
      return next(new AppError("Invalid status", 400));
    db.prepare(
      "UPDATE inquiries SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(status, req.params.id, req.user.school_id);
    const data = db
      .prepare(`SELECT ${COLS} FROM inquiries WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM inquiries WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Inquiry not found", 404));
    db.prepare("DELETE FROM inquiries WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Inquiry deleted" });
  }),
);

export default router;
