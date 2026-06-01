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
import { AppError, catchAsync } from "../utils/error-handler";
import { scheduleSchema } from "../validations";

const COLS =
  "id, course_id, teacher_id, room, day_of_week, start_time, end_time, school_id, created_at, updated_at";
const JOIN_COLS =
  "s.id, s.course_id, s.teacher_id, s.room, s.day_of_week, s.start_time, s.end_time, s.school_id, s.created_at, s.updated_at, c.name as course_name, u.name as teacher_name";

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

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
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const room =
      typeof req.query.room === "string" ? normalizeRoom(req.query.room) : undefined;
    let query = `SELECT ${JOIN_COLS}
    FROM schedule s
    LEFT JOIN courses c ON s.course_id = c.id AND s.school_id = c.school_id
    LEFT JOIN users u ON s.teacher_id = u.id AND s.school_id = u.school_id
    WHERE s.school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (req.user.role === "teacher") {
      query += " AND s.teacher_id = ?";
      params.push(req.user.id);
    }
    if (day_of_week) {
      query += " AND s.day_of_week = ?";
      params.push(day_of_week);
    }
    if (teacher_id) {
      query += " AND s.teacher_id = ?";
      params.push(teacher_id);
    }
    if (course_id) {
      query += " AND s.course_id = ?";
      params.push(course_id);
    }
    if (room) {
      query += " AND LOWER(TRIM(s.room)) = LOWER(?)";
      params.push(room);
    }
    query += " ORDER BY s.day_of_week, s.start_time";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const where =
      req.user.role === "teacher"
        ? "WHERE s.id = ? AND s.school_id = ? AND s.teacher_id = ?"
        : "WHERE s.id = ? AND s.school_id = ?";
    const params =
      req.user.role === "teacher"
        ? [req.params.id, schoolId, req.user.id]
        : [req.params.id, schoolId];
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS}
    FROM schedule s
    LEFT JOIN courses c ON s.course_id = c.id AND s.school_id = c.school_id
    LEFT JOIN users u ON s.teacher_id = u.id AND s.school_id = u.school_id
    ${where}`,
      )
      .get(...params);
    if (!data) return next(new AppError("Schedule entry not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(scheduleSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const slot = normalizeTimetableSlotPayload(req.user, req.body, {
      requirePeriod: false,
    });
    assertTimetableReferences(req.user, slot);
    assertNoTimetableConflicts("schedule", schoolId, slot);

    const id = uuidv4();
    db.prepare(
      "INSERT INTO schedule (id, course_id, teacher_id, room, day_of_week, start_time, end_time, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      slot.course_id,
      slot.teacher_id,
      slot.room,
      slot.day_of_week,
      slot.start_time,
      slot.end_time,
      schoolId,
    );
    const entry = db
      .prepare(`SELECT ${COLS} FROM schedule WHERE id = ? AND school_id = ?`)
      .get(id, schoolId);
    res.status(201).json({ status: "success", data: entry });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(scheduleSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const existing = assertCanManageTimetableSlot(
      req.user,
      "schedule",
      req.params.id,
    );
    const slot = normalizeTimetableSlotPayload(req.user, {
      course_id: req.body.course_id ?? existing.course_id,
      teacher_id: req.body.teacher_id ?? existing.teacher_id,
      room: req.body.room ?? existing.room,
      day_of_week: req.body.day_of_week ?? existing.day_of_week,
      start_time: req.body.start_time ?? existing.start_time,
      end_time: req.body.end_time ?? existing.end_time,
    }, {
      requirePeriod: false,
    });
    assertTimetableReferences(req.user, slot);
    assertNoTimetableConflicts("schedule", schoolId, slot, req.params.id);

    db.prepare(
      "UPDATE schedule SET course_id = ?, teacher_id = ?, room = ?, day_of_week = ?, start_time = ?, end_time = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      slot.course_id,
      slot.teacher_id,
      slot.room,
      slot.day_of_week,
      slot.start_time,
      slot.end_time,
      req.params.id,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM schedule WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTimetableSchoolId(req.user);
    assertCanManageTimetableSlot(req.user, "schedule", req.params.id);
    db.prepare("DELETE FROM schedule WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", message: "Schedule entry deleted" });
  }),
);

export default router;
