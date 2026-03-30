import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { assignmentSchema } from "../../validations";

interface AssignmentRow {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: "active" | "closed" | "draft";
  school_id: string;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

const COLS = `a.id, a.course_id, a.title, a.description, a.due_date,
  a.max_score, a.status, a.school_id, c.name AS course_name,
  a.created_at, a.updated_at`;

const router = Router();
router.use(protect);

// GET /api/teacher/assignments — all assignments for teacher's courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const due_before =
      typeof req.query.due_before === "string"
        ? req.query.due_before
        : undefined;
    const due_after =
      typeof req.query.due_after === "string" ? req.query.due_after : undefined;

    let query = `SELECT ${COLS}
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE a.school_id = ? AND c.teacher_id = ?`;
    const params: (string | number)[] = [req.user.school_id, req.user.id];

    if (course_id) {
      query += " AND a.course_id = ?";
      params.push(course_id);
    }
    if (status) {
      query += " AND a.status = ?";
      params.push(status);
    }
    if (due_before) {
      query += " AND a.due_date <= ?";
      params.push(due_before);
    }
    if (due_after) {
      query += " AND a.due_date >= ?";
      params.push(due_after);
    }
    query += " ORDER BY a.created_at DESC";

    const data = db.prepare(query).all(...params) as AssignmentRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/assignments/:id — single assignment
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | AssignmentRow
      | undefined;
    if (!data) return next(new AppError("Assignment not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/assignments — create assignment
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(assignmentSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { course_id, title, description, due_date, max_score, status } =
      req.body as {
        course_id: string;
        title: string;
        description?: string;
        due_date?: string;
        max_score?: number;
        status?: "active" | "closed" | "draft";
      };

    // Verify course belongs to this teacher
    const course = db
      .prepare(
        "SELECT id FROM courses WHERE id = ? AND school_id = ? AND teacher_id = ?",
      )
      .get(course_id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!course)
      return next(new AppError("Course not found or not yours", 403));

    const id = uuidv4();
    db.prepare(
      `INSERT INTO assignments
        (id, course_id, title, description, due_date, max_score, status, school_id)
       VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      course_id,
      title,
      description ?? null,
      due_date ?? null,
      max_score ?? null,
      status ?? "draft",
      req.user.school_id,
    );

    const created = db
      .prepare(
        `SELECT ${COLS} FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(id, req.user.school_id) as AssignmentRow;
    res.status(201).json({ status: "success", data: created });
  }),
);

// PUT /api/teacher/assignments/:id — update assignment
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT a.id FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Assignment not found", 404));

    const { title, description, due_date, max_score, status } = req.body as {
      title?: string;
      description?: string;
      due_date?: string;
      max_score?: number;
      status?: "active" | "closed" | "draft";
    };
    db.prepare(
      `UPDATE assignments SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        due_date = COALESCE(?, due_date),
        max_score = COALESCE(?, max_score),
        status = COALESCE(?, status),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      title ?? null,
      description ?? null,
      due_date ?? null,
      max_score ?? null,
      status ?? null,
      req.params.id,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AssignmentRow;
    res.json({ status: "success", data: updated });
  }),
);

// PUT /api/teacher/assignments/:id/publish — set status to active
router.put(
  "/:id/publish",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT a.id FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Assignment not found", 404));

    db.prepare(
      "UPDATE assignments SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AssignmentRow;
    res.json({ status: "success", data: updated });
  }),
);

// PUT /api/teacher/assignments/:id/close — set status to closed
router.put(
  "/:id/close",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT a.id FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Assignment not found", 404));

    db.prepare(
      "UPDATE assignments SET status = 'closed', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AssignmentRow;
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/assignments/:id
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT a.id FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Assignment not found", 404));

    db.prepare("DELETE FROM assignments WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.status(204).send();
  }),
);

export default router;
