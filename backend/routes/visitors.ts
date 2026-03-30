import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { visitorSchema } from "../validations";

const COLS =
  "id, name, phone, email, purpose, visiting_whom, id_type, id_number, check_in, check_out, badge_number, vehicle_number, status, notes, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all visitors
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const date =
      typeof req.query.date === "string" ? req.query.date : undefined;
    const purpose =
      typeof req.query.purpose === "string" ? req.query.purpose : undefined;
    let query = `SELECT ${COLS} FROM visitors WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (date) {
      query += " AND date(check_in) = ?";
      params.push(date);
    }
    if (purpose) {
      query += " AND purpose = ?";
      params.push(purpose);
    }
    query += " ORDER BY check_in DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single visitor
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM visitors WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Visitor not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST check-in visitor
router.post(
  "/",
  restrictTo("admin"),
  validate(visitorSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      phone,
      email,
      purpose,
      visiting_whom,
      id_type,
      id_number,
      badge_number,
      vehicle_number,
      notes,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO visitors (id, name, phone, email, purpose, visiting_whom, id_type, id_number, check_in, badge_number, vehicle_number, status, notes, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      name,
      phone || null,
      email || null,
      purpose || "visit",
      visiting_whom || null,
      id_type || null,
      id_number || null,
      new Date().toISOString(),
      badge_number || null,
      vehicle_number || null,
      "checked_in",
      notes || null,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM visitors WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data });
  }),
);

// PUT check-out visitor
router.put(
  "/:id/checkout",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM visitors WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Visitor not found", 404));
    db.prepare(
      "UPDATE visitors SET check_out=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?",
    ).run(
      new Date().toISOString(),
      "checked_out",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM visitors WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// PUT update visitor
router.put(
  "/:id",
  restrictTo("admin"),
  validate(visitorSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM visitors WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Visitor not found", 404));
    const { name, phone, email, purpose, visiting_whom, notes } = req.body;
    db.prepare(
      "UPDATE visitors SET name=?, phone=?, email=?, purpose=?, visiting_whom=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?",
    ).run(
      name,
      phone || null,
      email || null,
      purpose || "visit",
      visiting_whom || null,
      notes || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM visitors WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// DELETE visitor record
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM visitors WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Visitor not found", 404));
    db.prepare("DELETE FROM visitors WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Visitor record deleted" });
  }),
);

// GET today's stats
router.get(
  "/stats/today",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const today = new Date().toISOString().split("T")[0];
    const totalToday = db
      .prepare(
        "SELECT COUNT(*) as count FROM visitors WHERE school_id = ? AND date(check_in) = ?",
      )
      .get(req.user.school_id, today) as CountRow;
    const currentlyIn = db
      .prepare(
        "SELECT COUNT(*) as count FROM visitors WHERE school_id = ? AND status = 'checked_in'",
      )
      .get(req.user.school_id) as CountRow;
    const checkedOut = db
      .prepare(
        "SELECT COUNT(*) as count FROM visitors WHERE school_id = ? AND date(check_in) = ? AND status = 'checked_out'",
      )
      .get(req.user.school_id, today) as CountRow;
    res.json({
      status: "success",
      data: {
        total_today: totalToday.count,
        currently_in: currentlyIn.count,
        checked_out: checkedOut.count,
      },
    });
  }),
);

export default router;
