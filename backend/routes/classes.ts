import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { classSchema } from "../validations";

const COLS =
  "id, course_id, room, schedule, capacity, school_id, created_at, updated_at";
const JOIN_COLS =
  "cl.id, cl.course_id, cl.room, cl.schedule, cl.capacity, cl.school_id, cl.created_at, cl.updated_at, c.name as course_name";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS} FROM classes cl LEFT JOIN courses c ON cl.course_id = c.id WHERE cl.school_id = ? ORDER BY cl.created_at DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS} FROM classes cl LEFT JOIN courses c ON cl.course_id = c.id WHERE cl.id = ? AND cl.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Class not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(classSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { course_id, room, schedule, capacity } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO classes (id, course_id, room, schedule, capacity, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      course_id,
      room || null,
      schedule || null,
      capacity || 30,
      req.user.school_id,
    );
    const cls = db.prepare(`SELECT ${COLS} FROM classes WHERE id = ? AND school_id = ?`).get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: cls });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(classSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM classes WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Class not found", 404));
    const { course_id, room, schedule, capacity } = req.body;
    db.prepare(
      "UPDATE classes SET course_id = ?, room = ?, schedule = ?, capacity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      course_id,
      room || null,
      schedule || null,
      capacity || 30,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM classes WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM classes WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Class not found", 404));
    db.prepare("DELETE FROM classes WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Class deleted" });
  }),
);

export default router;
