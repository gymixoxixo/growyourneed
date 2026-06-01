import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { eventSchema } from "../validations";

const COLS =
  "id, title, description, event_type, start_date, start_time, end_date, end_time, location, organizer_id, target_audience, is_holiday, color, school_id, created_at, updated_at";

interface SchoolEventIdentityRow {
  id: string;
  target_audience: string;
  start_date: string;
}

const router = Router();
router.use(protect);

// GET all events
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const event_type =
      typeof req.query.event_type === "string"
        ? req.query.event_type
        : undefined;
    const month =
      typeof req.query.month === "string" ? req.query.month : undefined;
    const year =
      typeof req.query.year === "string" ? req.query.year : undefined;
    const is_holiday =
      typeof req.query.is_holiday === "string"
        ? req.query.is_holiday
        : undefined;
    let query = `SELECT ${COLS} FROM school_events WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (event_type) {
      query += " AND event_type = ?";
      params.push(event_type);
    }
    if (is_holiday !== undefined) {
      query += " AND is_holiday = ?";
      params.push(is_holiday === "true" ? 1 : 0);
    }
    if (month && year) {
      query +=
        " AND strftime('%m', start_date) = ? AND strftime('%Y', start_date) = ?";
      params.push(String(month).padStart(2, "0"), String(year));
    } else if (year) {
      query += " AND strftime('%Y', start_date) = ?";
      params.push(String(year));
    }
    query += " ORDER BY start_date ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single event
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM school_events WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Event not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create event
router.post(
  "/",
  restrictTo("admin"),
  validate(eventSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      title,
      description,
      event_type,
      start_date,
      start_time,
      end_date,
      end_time,
      location,
      organizer_id,
      target_audience,
      is_holiday,
      color,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO school_events (id, title, description, event_type, start_date, start_time, end_date, end_time, location, organizer_id, target_audience, is_holiday, color, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      description || null,
      event_type || "academic",
      start_date,
      start_time || null,
      end_date || start_date,
      end_time || null,
      location || null,
      organizer_id || null,
      target_audience || "all",
      is_holiday ? 1 : 0,
      color || "#4F46E5",
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM school_events WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    emitToSchool(req.user.school_id, "event:created", {
      id,
      target_audience: target_audience || "all",
      start_date,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

// PUT update event
router.put(
  "/:id",
  restrictTo("admin"),
  validate(eventSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM school_events WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Event not found", 404));
    const {
      title,
      description,
      event_type,
      start_date,
      start_time,
      end_date,
      end_time,
      location,
      organizer_id,
      target_audience,
      is_holiday,
      color,
    } = req.body;
    db.prepare(
      `UPDATE school_events SET title=?, description=?, event_type=?, start_date=?, start_time=?, end_date=?, end_time=?, location=?, organizer_id=?, target_audience=?, is_holiday=?, color=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      title,
      description || null,
      event_type || "academic",
      start_date,
      start_time || null,
      end_date || start_date,
      end_time || null,
      location || null,
      organizer_id || null,
      target_audience || "all",
      is_holiday ? 1 : 0,
      color || "#4F46E5",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM school_events WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    emitToSchool(req.user.school_id, "event:updated", {
      id: req.params.id,
      target_audience: target_audience || "all",
      start_date,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

// DELETE event
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id, target_audience, start_date FROM school_events WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as
      | SchoolEventIdentityRow
      | undefined;
    if (!existing) return next(new AppError("Event not found", 404));
    db.prepare("DELETE FROM school_events WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "event:deleted", {
      id: existing.id,
      target_audience: existing.target_audience,
      start_date: existing.start_date,
      action: "deleted",
    });
    res.json({ status: "success", message: "Event deleted" });
  }),
);

// GET upcoming events
router.get(
  "/upcoming/list",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM school_events WHERE school_id = ? AND start_date >= date('now') ORDER BY start_date ASC LIMIT 20`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

export default router;
