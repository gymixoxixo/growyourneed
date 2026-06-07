import { Response, Router } from "express";
import type { ParsedQs } from "qs";
import type {
  StudentAttendanceListResponse,
  StudentAttendanceRecord,
  StudentAttendanceSummary,
  StudentAttendanceStatus,
} from "../../../shared/student-attendance";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  AttendanceQueryFilters,
  buildAttendanceQueryFilter,
  calculateAttendanceSummary,
  parseAttendanceStatusFilter,
} from "../../services/attendance-access";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { AppError, catchAsync } from "../../utils/error-handler";
import { studentAttendanceListQuerySchema } from "../../validations";

interface StudentAttendanceRow {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: StudentAttendanceStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `at.id, at.student_id, s.name AS student_name,
  at.date, at.status, at.notes, at.school_id, at.created_at, at.updated_at`;

const EMPTY_SUMMARY: StudentAttendanceSummary = {
  total: 0,
  present: 0,
  absent: 0,
  late: 0,
  excused: 0,
  rate: 100,
};

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

type StudentAttendanceQueryValue =
  | string
  | string[]
  | ParsedQs
  | ParsedQs[]
  | undefined;

function getOptionalQueryString(
  value: StudentAttendanceQueryValue,
  label: string,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new AppError(`Invalid attendance ${label}`, 400);
  }

  return value;
}

function getOptionalAttendanceStatus(
  value: StudentAttendanceQueryValue,
): StudentAttendanceStatus | undefined {
  return parseAttendanceStatusFilter(getOptionalQueryString(value, "status"));
}

function getAttendanceFilters(req: AuthRequest): AttendanceQueryFilters {
  return {
    date: getOptionalQueryString(req.query.date, "date"),
    date_from: getOptionalQueryString(req.query.date_from, "date_from"),
    date_to: getOptionalQueryString(req.query.date_to, "date_to"),
    status: getOptionalAttendanceStatus(req.query.status),
  };
}

function serializeAttendance(
  attendance: StudentAttendanceRow,
): StudentAttendanceRecord {
  return {
    id: attendance.id,
    student_id: attendance.student_id,
    student_name: attendance.student_name,
    date: attendance.date,
    status: attendance.status,
    notes: attendance.notes,
    school_id: attendance.school_id,
    created_at: attendance.created_at,
    updated_at: attendance.updated_at,
  };
}

router.get(
  "/",
  validate(studentAttendanceListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAttendanceListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);

    if (!student) {
      const response: StudentAttendanceListResponse = {
        status: "success",
        data: [],
        summary: EMPTY_SUMMARY,
      };
      res.json(response);
      return;
    }

    const filters = buildAttendanceQueryFilter(getAttendanceFilters(req), "at");
    const attendance = db
      .prepare(
        `SELECT ${COLS}
         FROM attendance at
         INNER JOIN students s
           ON s.id = at.student_id
          AND s.school_id = at.school_id
         WHERE at.student_id = ?
           AND at.school_id = ?${filters.sql}
         ORDER BY at.date DESC, at.id ASC`,
      )
      .all(student.id, schoolId, ...filters.params) as StudentAttendanceRow[];

    const summary = calculateAttendanceSummary(attendance);
    const response: StudentAttendanceListResponse = {
      status: "success",
      data: attendance.map(serializeAttendance),
      summary,
    };

    res.json(response);
  }),
);

export default router;
