import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import {
  AttendanceQueryFilters,
  buildAttendanceQueryFilter,
  buildStudentSelfAttendanceFilter,
  calculateAttendanceSummary,
  toLegacyAttendanceSummary,
} from "../../services/attendance-access";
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
router.use(restrictTo("student"));

function getAttendanceFilters(req: AuthRequest): AttendanceQueryFilters {
  return {
    date: typeof req.query.date === "string" ? req.query.date : undefined,
    date_from:
      typeof req.query.date_from === "string" ? req.query.date_from : undefined,
    date_to:
      typeof req.query.date_to === "string" ? req.query.date_to : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
  };
}

// GET /api/student/attendance — own attendance records
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const access = buildStudentSelfAttendanceFilter(req.user, "at");
    const filters = buildAttendanceQueryFilter(getAttendanceFilters(req), "at");
    const attendance = db
      .prepare(
        `SELECT ${COLS}
         FROM attendance at
         WHERE ${access.sql}${filters.sql}
         ORDER BY at.date DESC`,
      )
      .all(...access.params, ...filters.params) as AttendanceRow[];

    const summary = toLegacyAttendanceSummary(
      calculateAttendanceSummary(attendance),
    );

    res.json({
      status: "success",
      data: attendance,
      summary,
    });
  }),
);

export default router;
