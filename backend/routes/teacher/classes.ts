import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { TeacherClassRow, TeacherClassStudentRow } from "../../../shared/teacher-dashboard";
import db from "../../db";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { classSchema } from "../../validations";

const CLASS_COLS = `cl.id, cl.course_id, cl.room, cl.schedule, cl.capacity,
  cl.school_id, cl.created_at, cl.updated_at,
  c.name AS course_name, c.code AS course_code,
  c.description AS course_description, c.teacher_id`;

const router = Router();
router.use(protect);

// GET /api/teacher/classes — all classes for the logged-in teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${CLASS_COLS}
         FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.school_id = ? AND c.teacher_id = ?
         ORDER BY cl.created_at DESC`,
      )
      .all(req.user.school_id, req.user.id) as TeacherClassRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/classes/my — alias for / (returns teacher's own classes)
router.get(
  "/my",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${CLASS_COLS}
         FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.school_id = ? AND c.teacher_id = ?
         ORDER BY cl.created_at DESC`,
      )
      .all(req.user.school_id, req.user.id) as TeacherClassRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/classes/:id — single class belonging to this teacher
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${CLASS_COLS}
         FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.id = ? AND cl.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as TeacherClassRow | undefined;
    if (!data) return next(new AppError("Class not found", 404));
    res.json({ status: "success", data });
  }),
);

// GET /api/teacher/classes/:id/students — students enrolled in a specific class
router.get(
  "/:id/students",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    // Verify the class belongs to this teacher first
    const cls = db
      .prepare(
        `SELECT cl.id FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.id = ? AND cl.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as { id: string } | undefined;
    if (!cls) return next(new AppError("Class not found", 404));

    // Enrollments are course-scoped, so join via course_id from the class
    const data = db
      .prepare(
        `SELECT s.id, s.name, s.email, s.grade, s.status, s.school_id,
                e.course_id, c.name AS course_name
         FROM students s
         JOIN enrollments e ON s.id = e.student_id
         JOIN classes cl ON cl.course_id = e.course_id
         JOIN courses c ON e.course_id = c.id
         WHERE cl.id = ? AND s.school_id = ?
         ORDER BY s.name ASC`,
      )
      .all(req.params.id, req.user.school_id) as TeacherClassStudentRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// POST /api/teacher/classes — create a new class (for teacher's own courses only)
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(classSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { course_id, room, schedule, capacity } = req.body as {
      course_id: string;
      room?: string;
      schedule?: string;
      capacity?: number;
    };

    // Ensure the course belongs to this teacher
    const course = db
      .prepare("SELECT id FROM courses WHERE id = ? AND school_id = ? AND teacher_id = ?")
      .get(course_id, req.user.school_id, req.user.id) as { id: string } | undefined;
    if (!course) return next(new AppError("Course not found or not yours", 403));

    const id = uuidv4();
    db.prepare(
      "INSERT INTO classes (id, course_id, room, schedule, capacity, school_id) VALUES (?,?,?,?,?,?)",
    ).run(id, course_id, room ?? null, schedule ?? null, capacity ?? 30, req.user.school_id);

    const created = db
      .prepare(
        `SELECT ${CLASS_COLS} FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.id = ? AND cl.school_id = ?`,
      )
      .get(id, req.user.school_id) as TeacherClassRow;
    res.status(201).json({ status: "success", data: created });
  }),
);

// PUT /api/teacher/classes/:id — update a class
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT cl.id FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.id = ? AND cl.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as { id: string } | undefined;
    if (!existing) return next(new AppError("Class not found", 404));

    const { room, schedule, capacity } = req.body as {
      room?: string;
      schedule?: string;
      capacity?: number;
    };
    db.prepare(
      `UPDATE classes SET
        room = COALESCE(?, room),
        schedule = COALESCE(?, schedule),
        capacity = COALESCE(?, capacity),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(room ?? null, schedule ?? null, capacity ?? null, req.params.id, req.user.school_id);

    const updated = db
      .prepare(
        `SELECT ${CLASS_COLS} FROM classes cl
         JOIN courses c ON cl.course_id = c.id
         WHERE cl.id = ? AND cl.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as TeacherClassRow;
    res.json({ status: "success", data: updated });
  }),
);

export default router;
