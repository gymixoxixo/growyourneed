import { Response, Router } from "express";
import type {
  ParentAttendanceListResponse,
  ParentAttendanceSummary,
  ParentChildAttendance,
} from "../../../shared/parent-attendance";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  AttendanceQueryFilters,
  buildAttendanceQueryFilter,
  calculateAttendanceSummary,
  parseAttendanceStatusFilter,
  requireAttendanceSchoolId,
  toLegacyAttendanceSummary,
} from "../../services/attendance-access";
import { listGuardianChildIds } from "../../services/guardian-access";
import { catchAsync } from "../../utils/error-handler";
import { parentAttendanceListQuerySchema } from "../../validations";

const COLS = `at.id, at.student_id, s.name AS student_name,
  at.date, at.status, at.notes,
  at.school_id, at.created_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

const EMPTY_PARENT_ATTENDANCE_SUMMARY: ParentAttendanceSummary = {
  total: 0,
  present: 0,
  absent: 0,
  late: 0,
  rate: 100,
};

function getAttendanceFilters(req: AuthRequest): AttendanceQueryFilters {
  return {
    date: typeof req.query.date === "string" ? req.query.date : undefined,
    date_from:
      typeof req.query.date_from === "string" ? req.query.date_from : undefined,
    date_to:
      typeof req.query.date_to === "string" ? req.query.date_to : undefined,
    status: parseAttendanceStatusFilter(
      typeof req.query.status === "string" ? req.query.status : undefined,
    ),
  };
}

// GET /api/parent/attendance - attendance for all children
router.get(
  "/",
  validate(parentAttendanceListQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentAttendanceListResponse>) => {
      const schoolId = requireAttendanceSchoolId(req.user);
      const ids = listGuardianChildIds(req.user, "attendance");

      if (ids.length === 0) {
        res.json({
          status: "success",
          data: [],
          summary: EMPTY_PARENT_ATTENDANCE_SUMMARY,
        });
        return;
      }

      const studentIdMarkers = ids.map(() => "?").join(", ");
      const filters = buildAttendanceQueryFilter(getAttendanceFilters(req), "at");

      const attendance = db
        .prepare(
          `SELECT ${COLS}
         FROM attendance at
         LEFT JOIN students s
           ON at.student_id = s.id
          AND at.school_id = s.school_id
         WHERE at.student_id IN (${studentIdMarkers}) AND at.school_id = ?${filters.sql}
         ORDER BY at.date DESC`,
        )
        .all(...ids, schoolId, ...filters.params) as ParentChildAttendance[];

      const summary = toLegacyAttendanceSummary(
        calculateAttendanceSummary(attendance),
      );

      res.json({
        status: "success",
        data: attendance,
        summary,
      });
    },
  ),
);

export default router;
