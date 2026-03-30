import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { gradeSchema } from "../../validations";

interface GradeRow {
  id: string;
  student_id: string;
  course_id: string;
  grade: string;
  score: number | null;
  semester: string | null;
  comments: string | null;
  school_id: string;
  student_name: string | null;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

interface BulkGradeEntry {
  student_id: string;
  grade: string;
  comments?: string;
}

const COLS = `g.id, g.student_id, g.course_id, g.grade, g.score, g.semester, g.comments,
  g.school_id, s.name AS student_name, c.name AS course_name,
  g.created_at, g.updated_at`;

const router = Router();
router.use(protect);

// GET /api/teacher/grades — grades for teacher's courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;

    let query = `SELECT ${COLS}
      FROM grades g
      LEFT JOIN students s ON g.student_id = s.id
      JOIN courses c ON g.course_id = c.id
      WHERE g.school_id = ? AND c.teacher_id = ?`;
    const params: (string | number)[] = [req.user.school_id, req.user.id];

    if (student_id) {
      query += " AND g.student_id = ?";
      params.push(student_id);
    }
    if (course_id) {
      query += " AND g.course_id = ?";
      params.push(course_id);
    }
    if (semester) {
      query += " AND g.semester = ?";
      params.push(semester);
    }
    query += " ORDER BY g.created_at DESC";

    const data = db.prepare(query).all(...params) as GradeRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/grades/:id — single grade
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM grades g
         LEFT JOIN students s ON g.student_id = s.id
         JOIN courses c ON g.course_id = c.id
         WHERE g.id = ? AND g.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | GradeRow
      | undefined;
    if (!data) return next(new AppError("Grade not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/grades — submit a grade
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(gradeSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { student_id, course_id, grade, score, semester, comments } =
      req.body as {
        student_id: string;
        course_id: string;
        grade: string;
        score?: number;
        semester?: string;
        comments?: string;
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
      "INSERT INTO grades (id, student_id, course_id, grade, score, semester, comments, school_id) VALUES (?,?,?,?,?,?,?,?)",
    ).run(
      id,
      student_id,
      course_id,
      grade,
      score ?? null,
      semester ?? null,
      comments ?? null,
      req.user.school_id,
    );

    const record = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         LEFT JOIN students s ON g.student_id = s.id
         JOIN courses c ON g.course_id = c.id
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(id, req.user.school_id) as GradeRow;
    res.status(201).json({ status: "success", data: record });
  }),
);

// POST /api/teacher/grades/bulk — bulk submit grades for a course
router.post(
  "/bulk",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { course_id, semester, entries } = req.body as {
      course_id: string;
      semester?: string;
      entries: BulkGradeEntry[];
    };

    if (!Array.isArray(entries) || entries.length === 0) {
      res
        .status(400)
        .json({ status: "error", message: "entries array is required" });
      return;
    }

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

    const insert = db.prepare(
      "INSERT INTO grades (id, student_id, course_id, grade, semester, comments, school_id) VALUES (?,?,?,?,?,?,?)",
    );

    const insertMany = db.transaction((rows: BulkGradeEntry[]) => {
      const ids: string[] = [];
      for (const row of rows) {
        const id = uuidv4();
        insert.run(
          id,
          row.student_id,
          course_id,
          row.grade,
          semester ?? null,
          row.comments ?? null,
          req.user.school_id,
        );
        ids.push(id);
      }
      return ids;
    });

    const ids = insertMany(entries);
    res
      .status(201)
      .json({ status: "success", created: ids.length, data: { ids } });
  }),
);

// PUT /api/teacher/grades/:id — update a grade
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT g.id FROM grades g
         JOIN courses c ON g.course_id = c.id
         WHERE g.id = ? AND g.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Grade not found", 404));

    const { grade, score, semester, comments } = req.body as {
      grade?: string;
      score?: number;
      semester?: string;
      comments?: string;
    };
    db.prepare(
      `UPDATE grades SET
        grade = COALESCE(?, grade),
        score = COALESCE(?, score),
        semester = COALESCE(?, semester),
        comments = COALESCE(?, comments),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      grade ?? null,
      score ?? null,
      semester ?? null,
      comments ?? null,
      req.params.id,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         LEFT JOIN students s ON g.student_id = s.id
         JOIN courses c ON g.course_id = c.id
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as GradeRow;
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/grades/:id
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT g.id FROM grades g
         JOIN courses c ON g.course_id = c.id
         WHERE g.id = ? AND g.school_id = ? AND c.teacher_id = ?`,
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Grade not found", 404));

    db.prepare("DELETE FROM grades WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.status(204).send();
  }),
);

export default router;
