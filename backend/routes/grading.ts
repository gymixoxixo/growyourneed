import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { gradingBulkSchema } from "../validations";

const router = Router();
router.use(protect);

// Get grades with student and course details
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;
    let query =
      "SELECT g.id, g.student_id, g.course_id, g.grade, g.semester, g.comments, g.school_id, g.created_at, g.updated_at, s.name as student_name, c.name as course_name FROM grades g LEFT JOIN students s ON g.student_id = s.id LEFT JOIN courses c ON g.course_id = c.id WHERE g.school_id = ?";
    const params: (string | number)[] = [req.user.school_id];
    if (course_id) {
      query += " AND g.course_id = ?";
      params.push(course_id);
    }
    if (student_id) {
      query += " AND g.student_id = ?";
      params.push(student_id);
    }
    if (semester) {
      query += " AND g.semester = ?";
      params.push(semester);
    }
    query += " ORDER BY s.name, c.name";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// Bulk grade entry for a course
router.post(
  "/bulk",
  restrictTo("admin", "teacher"),
  validate(gradingBulkSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { course_id, semester, grades: gradeEntries } = req.body;
    const insert = db.prepare(
      "INSERT INTO grades (id, student_id, course_id, grade, semester, comments, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    const results: Record<string, string | number | null>[] = [];
    const runBulk = db.transaction(() => {
      for (const entry of gradeEntries) {
        const id = uuidv4();
        insert.run(
          id,
          entry.student_id,
          course_id,
          entry.grade,
          semester || null,
          entry.comments || null,
          req.user.school_id,
        );
        results.push({ id, student_id: entry.student_id, grade: entry.grade });
      }
    });
    runBulk();
    res
      .status(201)
      .json({ status: "success", results: results.length, data: results });
  }),
);

// Grade statistics for a course
router.get(
  "/stats/:course_id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const stats = db
      .prepare(
        `
    SELECT 
      COUNT(*) as total_grades,
      AVG(CAST(grade AS REAL)) as average,
      MIN(CAST(grade AS REAL)) as min_grade,
      MAX(CAST(grade AS REAL)) as max_grade
    FROM grades WHERE course_id = ? AND school_id = ?
  `,
      )
      .get(req.params.course_id, req.user.school_id);
    res.json({ status: "success", data: stats });
  }),
);

export default router;
