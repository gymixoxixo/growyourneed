import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface AttendanceRow {
  id: string;
  student_id: string;
  date: string;
  status: string;
  notes: string | null;
  school_id: string;
  created_at: string;
}

const COLS = `at.id, at.student_id,
  at.date, at.status, at.notes, at.school_id, at.created_at`;

const router = Router();
router.use(protect);

// GET /api/student/attendance — own attendance records
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, req.user.school_id) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const attendance = db
      .prepare(
        `SELECT ${COLS}
         FROM attendance at
         WHERE at.student_id = ? AND at.school_id = ?
         ORDER BY at.date DESC`,
      )
      .all(student.id, req.user.school_id) as AttendanceRow[];

    // Compute summary
    const total = attendance.length;
    const present = attendance.filter((a) => a.status === "present").length;
    const absent = attendance.filter((a) => a.status === "absent").length;
    const late = attendance.filter((a) => a.status === "late").length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 100;

    res.json({
      status: "success",
      data: attendance,
      summary: { total, present, absent, late, rate },
    });
  }),
);

export default router;
