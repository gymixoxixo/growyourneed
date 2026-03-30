import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface GradeRow {
  id: string;
  student_id: string;
  course_id: string;
  course_name: string | null;
  grade: string | null;
  score: number | null;
  semester: string | null;
  school_id: string;
  created_at: string;
}

interface StandardRow {
  course_id: string;
  course_name: string | null;
  avg_score: number | null;
  mastery_level: string;
  grade_count: number;
}

interface StudentRow {
  id: string;
}

function getStudent(email: string, schoolId: string): StudentRow | undefined {
  return db
    .prepare(
      "SELECT id FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
    )
    .get(email, schoolId) as StudentRow | undefined;
}

function computeMasteryLevel(avgScore: number | null): string {
  if (avgScore === null) return "not-started";
  if (avgScore >= 90) return "mastered";
  if (avgScore >= 75) return "proficient";
  if (avgScore >= 60) return "developing";
  return "needs-improvement";
}

const router = Router();
router.use(protect);

// GET /api/student/standards — mastery per course derived from grades
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const gradeRows = db
      .prepare(
        `SELECT g.course_id, c.name AS course_name, g.grade, g.score, g.semester
         FROM grades g
         LEFT JOIN courses c ON g.course_id = c.id
         WHERE g.student_id = ? AND g.school_id = ?
         ORDER BY g.course_id, g.created_at DESC`,
      )
      .all(student.id, req.user.school_id) as GradeRow[];

    // Group by course and compute average percentage
    const courseMap = new Map<
      string,
      { course_name: string | null; scores: number[]; count: number }
    >();
    for (const row of gradeRows) {
      if (!courseMap.has(row.course_id)) {
        courseMap.set(row.course_id, {
          course_name: row.course_name,
          scores: [],
          count: 0,
        });
      }
      const entry = courseMap.get(row.course_id)!;
      entry.count++;
      if (row.score !== null) {
        entry.scores.push(row.score);
      }
    }

    const standards: StandardRow[] = [];
    for (const [course_id, entry] of courseMap.entries()) {
      const avg =
        entry.scores.length > 0
          ? entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length
          : null;
      standards.push({
        course_id,
        course_name: entry.course_name,
        avg_score: avg !== null ? Math.round(avg * 10) / 10 : null,
        mastery_level: computeMasteryLevel(avg),
        grade_count: entry.count,
      });
    }

    res.json({ status: "success", data: standards });
  }),
);

export default router;
