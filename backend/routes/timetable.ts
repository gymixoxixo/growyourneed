import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  assertCanManageTimetableSlot,
  assertNoTimetableConflicts,
  assertTimetableReferences,
  normalizeDayOfWeek,
  normalizeRoom,
  normalizeTimetableSlotPayload,
  requireTimetableSchoolId,
} from "../services/timetable-conflicts";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { timetableSchema } from "../validations";

interface TimetableSlotRow {
  id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string;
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
router.use(restrictTo("admin", "teacher"));

// GET timetable (all slots)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const day_of_week =
      typeof req.query.day_of_week === "string"
        ? normalizeDayOfWeek(req.query.day_of_week)
        : undefined;
    const teacher_id =
      typeof req.query.teacher_id === "string"
        ? req.query.teacher_id
        : undefined;
    const room =
      typeof req.query.room === "string" ? normalizeRoom(req.query.room) : undefined;
    let query = `SELECT ${COLS} FROM timetable_slots WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (req.user.role === "teacher") {
      query += " AND teacher_id = ?";
      params.push(req.user.id);
    }
    if (day_of_week) {
      query += " AND day_of_week = ?";
      params.push(day_of_week);
    }
    if (teacher_id) {
      query += " AND teacher_id = ?";
      params.push(teacher_id);
    }
    if (room) {
      query += " AND LOWER(TRIM(room)) = LOWER(?)";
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
    const schoolId = requireTimetableSchoolId(req.user);
    const where =
      req.user.role === "teacher"
        ? "WHERE id = ? AND school_id = ? AND teacher_id = ?"
        : "WHERE id = ? AND school_id = ?";
    const params =
      req.user.role === "teacher"
        ? [req.params.id, schoolId, req.user.id]
        : [req.params.id, schoolId];
    const data = db
      .prepare(
        `SELECT ${COLS} FROM timetable_slots ${where}`,
      )
      .get(...params);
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
    const schoolId = requireTimetableSchoolId(req.user);
    const slot = normalizeTimetableSlotPayload(req.user, req.body, {
      requirePeriod: true,
    });
    assertTimetableReferences(req.user, slot);
    assertNoTimetableConflicts("timetable_slots", schoolId, slot);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO timetable_slots (id, course_id, teacher_id, room, day_of_week, period, start_time, end_time, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      slot.course_id,
      slot.teacher_id,
      slot.room,
      slot.day_of_week,
      slot.period,
      slot.start_time,
      slot.end_time,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM timetable_slots WHERE id = ? AND school_id = ?`)
      .get(id, schoolId) as TimetableSlotRow;
    emitToSchool(schoolId, "timetable:updated", {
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
    const schoolId = requireTimetableSchoolId(req.user);
    const existing = assertCanManageTimetableSlot(
      req.user,
      "timetable_slots",
      req.params.id,
    );
    const slot = normalizeTimetableSlotPayload(req.user, {
      course_id: req.body.course_id ?? existing.course_id,
      teacher_id: req.body.teacher_id ?? existing.teacher_id,
      room: req.body.room ?? existing.room,
      day_of_week: req.body.day_of_week ?? existing.day_of_week,
      period: req.body.period ?? existing.period,
      start_time: req.body.start_time ?? existing.start_time,
      end_time: req.body.end_time ?? existing.end_time,
    }, {
      requirePeriod: true,
    });
    assertTimetableReferences(req.user, slot);
    assertNoTimetableConflicts("timetable_slots", schoolId, slot, req.params.id);

    db.prepare(
      `UPDATE timetable_slots SET course_id=?, teacher_id=?, room=?, day_of_week=?, period=?, start_time=?, end_time=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      slot.course_id,
      slot.teacher_id,
      slot.room,
      slot.day_of_week,
      slot.period,
      slot.start_time,
      slot.end_time,
      req.params.id,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM timetable_slots WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as TimetableSlotRow;
    emitToSchool(schoolId, "timetable:updated", {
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
    const schoolId = requireTimetableSchoolId(req.user);
    assertCanManageTimetableSlot(req.user, "timetable_slots", req.params.id);
    db.prepare(
      "DELETE FROM timetable_slots WHERE id = ? AND school_id = ?",
    ).run(req.params.id, schoolId);
    emitToSchool(schoolId, "timetable:updated", {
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
    const schoolId = requireTimetableSchoolId(req.user);
    const slots = db
      .prepare(
        `SELECT ${COLS} FROM timetable_slots WHERE school_id = ? ORDER BY day_of_week ASC, period ASC`,
      )
      .all(schoolId) as TimetableSlotRow[];
    const grid: Record<string, TimetableSlotRow[]> = {
      monday: [],
      tuesday: [],
      wednesday: [],
      thursday: [],
      friday: [],
      saturday: [],
      sunday: [],
    };
    slots.forEach((s) => {
      grid[s.day_of_week] = grid[s.day_of_week] || [];
      grid[s.day_of_week].push(s);
    });
    res.json({ status: "success", data: grid });
  }),
);

export default router;
