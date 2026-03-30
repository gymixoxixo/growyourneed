import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { enrollmentSchema, statusUpdateSchema } from "../validations";

const COLS =
  "id, student_id, course_id, enrollment_date, status, school_id, created_at, updated_at";
const JOIN_COLS =
  "e.id, e.student_id, e.course_id, e.enrollment_date, e.status, e.school_id, e.created_at, e.updated_at, s.name as student_name, c.name as course_name";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    const params: (string | number)[] = [req.user.school_id];
    let whereClause = "WHERE e.school_id = ?";
    if (status) {
      whereClause += " AND e.status = ?";
      params.push(status);
    }
    if (student_id) {
      whereClause += " AND e.student_id = ?";
      params.push(student_id);
    }
    if (course_id) {
      whereClause += " AND e.course_id = ?";
      params.push(course_id);
    }

    const { count: total } = db
      .prepare(`SELECT COUNT(*) as count FROM enrollments e ${whereClause}`)
      .get(...params) as CountRow;
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS} FROM enrollments e LEFT JOIN students s ON e.student_id = s.id LEFT JOIN courses c ON e.course_id = c.id ${whereClause} ORDER BY e.created_at DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset);

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS} FROM enrollments e LEFT JOIN students s ON e.student_id = s.id LEFT JOIN courses c ON e.course_id = c.id WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Enrollment not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(enrollmentSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { student_id, course_id, enrollment_date } = req.body;
    const id = uuidv4();
    try {
      db.prepare(
        "INSERT INTO enrollments (id, student_id, course_id, enrollment_date, status, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(
        id,
        student_id,
        course_id,
        enrollment_date || new Date().toISOString().split("T")[0],
        "active",
        req.user.school_id,
      );
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes("UNIQUE constraint failed")
      ) {
        return next(
          new AppError("Student is already enrolled in this course", 409),
        );
      }
      throw err;
    }
    const enrollment = db
      .prepare(
        `SELECT ${JOIN_COLS} FROM enrollments e LEFT JOIN students s ON e.student_id = s.id LEFT JOIN courses c ON e.course_id = c.id WHERE e.id = ?`,
      )
      .get(id);
    res.status(201).json({ status: "success", data: enrollment });
  }),
);

router.patch(
  "/:id/status",
  restrictTo("admin"),
  validate(statusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM enrollments WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Enrollment not found", 404));
    const { status } = req.body;
    if (!["active", "completed", "dropped", "suspended"].includes(status))
      return next(new AppError("Invalid status", 400));
    db.prepare(
      "UPDATE enrollments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(status, req.params.id, req.user.school_id);
    const data = db
      .prepare(`SELECT ${COLS} FROM enrollments WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM enrollments WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Enrollment not found", 404));
    db.prepare("DELETE FROM enrollments WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Enrollment deleted" });
  }),
);

export default router;
