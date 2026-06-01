import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { timetableSchema } from "../validations";

interface TimetableSlotRow {
  id: string;
  course_id: string | null;
  teacher_id: string;
  room: string | null;
  day_of_week: number;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS =
  "id, course_id, teacher_id, room, day_of_week, period, start_time, end_time, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET timetable (all slots)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const day_of_week =
      typeof req.query.day_of_week === "string"
        ? req.query.day_of_week
        : undefined;
    const teacher_id =
      typeof req.query.teacher_id === "string"
        ? req.query.teacher_id
        : undefined;
    const room =
      typeof req.query.room === "string" ? req.query.room : undefined;
    let query = `SELECT ${COLS} FROM timetable_slots WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (day_of_week) {
      query += " AND day_of_week = ?";
      params.push(day_of_week);
    }
    if (teacher_id) {
      query += " AND teacher_id = ?";
      params.push(teacher_id);
    }
    if (room) {
      query += " AND room = ?";
      params.push(room);
    }
    query += " ORDER BY day_of_week ASC, period ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single slot
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM timetable_slots WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Timetable slot not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create slot (with conflict check)
router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(timetableSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const {
      course_id,
      teacher_id,
      room,
      day_of_week,
      period,
      start_time,
      end_time,
    } = req.body;
    // Check teacher conflict
    const teacherConflict = db
      .prepare(
        "SELECT id FROM timetable_slots WHERE school_id = ? AND teacher_id = ? AND day_of_week = ? AND period = ?",
      )
      .get(req.user.school_id, teacher_id, day_of_week, period);
    if (teacherConflict)
      return next(
        new AppError("Teacher already has a class in this period", 409),
      );
    // Check room conflict
    if (room) {
      const roomConflict = db
        .prepare(
          "SELECT id FROM timetable_slots WHERE school_id = ? AND room = ? AND day_of_week = ? AND period = ?",
        )
        .get(req.user.school_id, room, day_of_week, period);
      if (roomConflict)
        return next(new AppError("Room already booked for this period", 409));
    }
    const id = uuidv4();
    db.prepare(
      `INSERT INTO timetable_slots (id, course_id, teacher_id, room, day_of_week, period, start_time, end_time, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      course_id,
      teacher_id,
      room || null,
      day_of_week,
      period,
      start_time,
      end_time,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM timetable_slots WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id) as TimetableSlotRow;
    emitToSchool(req.user.school_id, "timetable:updated", {
      id: data.id,
      course_id: data.course_id,
      teacher_id: data.teacher_id,
      day_of_week: data.day_of_week,
      period: data.period,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

// PUT update slot
router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(timetableSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM timetable_slots WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Timetable slot not found", 404));
    const {
      course_id,
      teacher_id,
      room,
      day_of_week,
      period,
      start_time,
      end_time,
    } = req.body;
    // Check teacher conflict (exclude self)
    const teacherConflict = db
      .prepare(
        "SELECT id FROM timetable_slots WHERE school_id = ? AND teacher_id = ? AND day_of_week = ? AND period = ? AND id != ?",
      )
      .get(req.user.school_id, teacher_id, day_of_week, period, req.params.id);
    if (teacherConflict)
      return next(
        new AppError("Teacher already has a class in this period", 409),
      );
    if (room) {
      const roomConflict = db
        .prepare(
          "SELECT id FROM timetable_slots WHERE school_id = ? AND room = ? AND day_of_week = ? AND period = ? AND id != ?",
        )
        .get(req.user.school_id, room, day_of_week, period, req.params.id);
      if (roomConflict)
        return next(new AppError("Room already booked for this period", 409));
    }
    db.prepare(
      `UPDATE timetable_slots SET course_id=?, teacher_id=?, room=?, day_of_week=?, period=?, start_time=?, end_time=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      course_id,
      teacher_id,
      room || null,
      day_of_week,
      period,
      start_time,
      end_time,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM timetable_slots WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as TimetableSlotRow;
    emitToSchool(req.user.school_id, "timetable:updated", {
      id: data.id,
      course_id: data.course_id,
      teacher_id: data.teacher_id,
      day_of_week: data.day_of_week,
      period: data.period,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

// DELETE slot
router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM timetable_slots WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Timetable slot not found", 404));
    db.prepare(
      "DELETE FROM timetable_slots WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    emitToSchool(req.user.school_id, "timetable:updated", {
      id: req.params.id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Timetable slot deleted" });
  }),
);

// GET timetable grid (organized by day/period)
router.get(
  "/grid/view",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const slots = db
      .prepare(
        `SELECT ${COLS} FROM timetable_slots WHERE school_id = ? ORDER BY day_of_week ASC, period ASC`,
      )
      .all(req.user.school_id) as TimetableSlotRow[];
    const grid: Record<number, TimetableSlotRow[]> = {};
    for (let day = 0; day <= 6; day++) grid[day] = [];
    slots.forEach((s) => {
      grid[s.day_of_week] = grid[s.day_of_week] || [];
      grid[s.day_of_week].push(s);
    });
    res.json({ status: "success", data: grid });
  }),
);

export default router;
