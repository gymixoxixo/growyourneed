import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface AttendanceRow {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: string;
  notes: string | null;
  school_id: string;
  created_at: string;
}

const COLS = `at.id, at.student_id, s.name AS student_name,
  at.date, at.status, at.notes,
  at.school_id, at.created_at`;

const router = Router();
router.use(protect);

// GET /api/parent/attendance — attendance for all children
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        "SELECT id FROM students WHERE parent_email = ? AND school_id = ?",
      )
      .all(req.user.email, req.user.school_id) as { id: string }[];

    if (children.length === 0) {
      res.json({
        status: "success",
        data: [],
        summary: { total: 0, present: 0, absent: 0, late: 0, rate: 100 },
      });
      return;
    }

    const placeholders = children.map(() => "?").join(", ");
    const ids = children.map((c) => c.id);

    const attendance = db
      .prepare(
        `SELECT ${COLS}
         FROM attendance at
         LEFT JOIN students s ON at.student_id = s.id
         WHERE at.student_id IN (${placeholders}) AND at.school_id = ?
         ORDER BY at.date DESC`,
      )
      .all(...ids, req.user.school_id) as AttendanceRow[];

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
