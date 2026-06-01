import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { gradeSchema } from "../validations";

const COLS =
  "id, student_id, course_id, grade, score, semester, comments, school_id, created_at, updated_at";
const JOIN_COLS =
  "g.id, g.student_id, g.course_id, g.grade, g.score, g.semester, g.comments, g.school_id, g.created_at, g.updated_at, s.name as student_name, c.name as course_name";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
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
    let whereClause = "WHERE g.school_id = ?";
    if (student_id) {
      whereClause += " AND g.student_id = ?";
      params.push(student_id);
    }
    if (course_id) {
      whereClause += " AND g.course_id = ?";
      params.push(course_id);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM grades g ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll(
      `SELECT ${JOIN_COLS} FROM grades g LEFT JOIN students s ON g.student_id = s.id LEFT JOIN courses c ON g.course_id = c.id ${whereClause} ORDER BY g.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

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
    const data = await qGet(
      `SELECT ${JOIN_COLS} FROM grades g LEFT JOIN students s ON g.student_id = s.id LEFT JOIN courses c ON g.course_id = c.id WHERE g.id = ? AND g.school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Grade not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(gradeSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, course_id, grade, score, semester, comments } =
      req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO grades (id, student_id, course_id, grade, score, semester, comments, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        student_id,
        course_id,
        grade,
        score ?? null,
        semester || null,
        comments || null,
        req.user.school_id,
      ],
    );
    const record = await qGet(
      `SELECT ${COLS} FROM grades WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "grade:created", {
      id,
      student_id,
      course_id,
      action: "created",
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(gradeSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM grades WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Grade not found", 404));
    const { student_id, course_id, grade, score, semester, comments } =
      req.body;
    await qRun(
      "UPDATE grades SET student_id = ?, course_id = ?, grade = ?, score = ?, semester = ?, comments = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        student_id,
        course_id,
        grade,
        score ?? null,
        semester || null,
        comments || null,
        req.params.id,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM grades WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "grade:updated", {
      id: req.params.id,
      student_id,
      course_id,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet<{
      id: string;
      student_id: string;
      course_id: string;
    }>(
      "SELECT id, student_id, course_id FROM grades WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Grade not found", 404));
    await qRun("DELETE FROM grades WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    emitToSchool(req.user.school_id, "grade:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Grade deleted" });
  }),
);

export default router;
