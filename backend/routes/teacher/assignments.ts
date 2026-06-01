import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitToSchool } from "../../socket";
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
  enrolled_student_count: number;
  submitted_count: number;
  pending_review_count: number;
  graded_count: number;
  returned_count: number;
  late_count: number;
  missing_submission_count: number;
  latest_submission_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AssignmentStudentRow {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  status: string;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `a.id, a.course_id, a.title, a.description, a.due_date,
  a.max_score, a.status, a.school_id, c.name AS course_name,
  COALESCE(enrollment_stats.enrolled_student_count, 0) AS enrolled_student_count,
  COALESCE(submission_stats.submitted_count, 0) AS submitted_count,
  COALESCE(submission_stats.pending_review_count, 0) AS pending_review_count,
  COALESCE(submission_stats.graded_count, 0) AS graded_count,
  COALESCE(submission_stats.returned_count, 0) AS returned_count,
  COALESCE(submission_stats.late_count, 0) AS late_count,
  CASE
    WHEN COALESCE(enrollment_stats.enrolled_student_count, 0) > COALESCE(submission_stats.submitted_count, 0)
    THEN COALESCE(enrollment_stats.enrolled_student_count, 0) - COALESCE(submission_stats.submitted_count, 0)
    ELSE 0
  END AS missing_submission_count,
  submission_stats.latest_submission_at,
  a.created_at, a.updated_at`;

const STATS_JOINS = `
  LEFT JOIN (
    SELECT course_id, school_id, COUNT(*) AS enrolled_student_count
    FROM enrollments
    WHERE status = 'active'
    GROUP BY course_id, school_id
  ) enrollment_stats
    ON enrollment_stats.course_id = a.course_id
   AND enrollment_stats.school_id = a.school_id
  LEFT JOIN (
    SELECT latest.assignment_id,
           latest.school_id,
           COUNT(*) AS submitted_count,
           SUM(CASE WHEN latest.status IN ('submitted', 'late') THEN 1 ELSE 0 END) AS pending_review_count,
           SUM(CASE WHEN latest.status = 'graded' THEN 1 ELSE 0 END) AS graded_count,
           SUM(CASE WHEN latest.status = 'returned' THEN 1 ELSE 0 END) AS returned_count,
           SUM(CASE WHEN latest.status = 'late' THEN 1 ELSE 0 END) AS late_count,
           MAX(latest.submitted_at) AS latest_submission_at
    FROM submissions latest
    WHERE latest.id = (
      SELECT sub2.id
      FROM submissions sub2
      WHERE sub2.assignment_id = latest.assignment_id
        AND sub2.student_id = latest.student_id
        AND sub2.school_id = latest.school_id
      ORDER BY sub2.submitted_at DESC, sub2.id DESC
      LIMIT 1
    )
    GROUP BY latest.assignment_id, latest.school_id
  ) submission_stats
    ON submission_stats.assignment_id = a.id
   AND submission_stats.school_id = a.school_id`;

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
      ${STATS_JOINS}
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

// GET /api/teacher/assignments/:id/students - active students in the assignment course
router.get(
  "/:id/students",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const assignment = db
      .prepare(
        `SELECT a.course_id
         FROM assignments a
         JOIN courses c ON a.course_id = c.id
         WHERE a.id = ? AND a.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { course_id: string }
      | undefined;

    if (!assignment) return next(new AppError("Assignment not found", 404));

    const data = db
      .prepare(
        `SELECT DISTINCT s.id, s.name, s.email, s.grade, s.status,
                s.parent_name, s.parent_email, s.parent_phone,
                s.date_of_birth, s.address, s.school_id,
                s.created_at, s.updated_at
         FROM students s
         JOIN enrollments e ON e.student_id = s.id AND e.school_id = s.school_id
         WHERE e.course_id = ?
           AND e.school_id = ?
           AND e.status = 'active'
         ORDER BY s.name ASC`,
      )
      .all(assignment.course_id, req.user.school_id) as AssignmentStudentRow[];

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
         ${STATS_JOINS}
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
         ${STATS_JOINS}
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(id, req.user.school_id) as AssignmentRow;
    emitToSchool(req.user.school_id, "assignment:created", {
      id: created.id,
      course_id: created.course_id,
      status: created.status,
      action: "created",
    });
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
         ${STATS_JOINS}
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AssignmentRow;
    emitToSchool(req.user.school_id, "assignment:updated", {
      id: updated.id,
      course_id: updated.course_id,
      status: updated.status,
      action: "updated",
    });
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
         ${STATS_JOINS}
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AssignmentRow;
    emitToSchool(req.user.school_id, "assignment:updated", {
      id: updated.id,
      course_id: updated.course_id,
      status: updated.status,
      action: "published",
    });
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
         ${STATS_JOINS}
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AssignmentRow;
    emitToSchool(req.user.school_id, "assignment:updated", {
      id: updated.id,
      course_id: updated.course_id,
      status: updated.status,
      action: "closed",
    });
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
    emitToSchool(req.user.school_id, "assignment:deleted", {
      id: existing.id,
      action: "deleted",
    });
    res.status(204).send();
  }),
);

export default router;
