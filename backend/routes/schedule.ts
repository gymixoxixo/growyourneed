import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { scheduleSchema } from "../validations";

const COLS =
  "id, course_id, teacher_id, room, day_of_week, start_time, end_time, school_id, created_at, updated_at";
const JOIN_COLS =
  "s.id, s.course_id, s.teacher_id, s.room, s.day_of_week, s.start_time, s.end_time, s.school_id, s.created_at, s.updated_at, c.name as course_name, u.name as teacher_name";

const router = Router();
router.use(protect);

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
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    let query = `SELECT ${JOIN_COLS}
    FROM schedule s
    LEFT JOIN courses c ON s.course_id = c.id
    LEFT JOIN users u ON s.teacher_id = u.id
    WHERE s.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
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
    query += " ORDER BY s.day_of_week, s.start_time";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS}
    FROM schedule s LEFT JOIN courses c ON s.course_id = c.id LEFT JOIN users u ON s.teacher_id = u.id
    WHERE s.id = ? AND s.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Schedule entry not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(scheduleSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { course_id, teacher_id, room, day_of_week, start_time, end_time } =
      req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO schedule (id, course_id, teacher_id, room, day_of_week, start_time, end_time, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      course_id,
      teacher_id || null,
      room || null,
      day_of_week,
      start_time,
      end_time,
      req.user.school_id,
    );
    const entry = db
      .prepare(`SELECT ${COLS} FROM schedule WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: entry });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(scheduleSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM schedule WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Schedule entry not found", 404));
    const { course_id, teacher_id, room, day_of_week, start_time, end_time } =
      req.body;
    db.prepare(
      "UPDATE schedule SET course_id = ?, teacher_id = ?, room = ?, day_of_week = ?, start_time = ?, end_time = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      course_id,
      teacher_id || null,
      room || null,
      day_of_week,
      start_time,
      end_time,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM schedule WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM schedule WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Schedule entry not found", 404));
    db.prepare("DELETE FROM schedule WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Schedule entry deleted" });
  }),
);

export default router;
