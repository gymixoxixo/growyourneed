import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  type AttendanceQueryFilters,
  type AttendanceReportRecord,
  type AttendanceStatus,
  buildAttendanceQueryFilter,
  buildAttendanceRecordAccessFilter,
  buildAttendanceStatusCounts,
  buildManageableStudentAccessFilter,
  buildStudentAttendanceSummaries,
  calculateAttendanceSummary,
  isAttendanceStatus,
  parseAttendanceStatusFilter,
  requireAttendanceSchoolId,
} from "../../services/attendance-access";
import { emitAttendanceUpdate } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { attendanceSchema } from "../../validations";

interface AttendanceRow {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface BulkAttendanceEntry {
  student_id: string;
  date: string;
  status: AttendanceStatus;
  notes?: string;
}

interface StudentAccessRow {
  id: string;
}

const COLS = `a.id, a.student_id, s.name AS student_name,
  a.date, a.status, a.notes, a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function getAttendanceFilters(req: AuthRequest): AttendanceQueryFilters {
  return {
    student_id: typeof req.query.student_id === "string" ? req.query.student_id : undefined,
    date: typeof req.query.date === "string" ? req.query.date : undefined,
    date_from: typeof req.query.date_from === "string" ? req.query.date_from : undefined,
    date_to: typeof req.query.date_to === "string" ? req.query.date_to : undefined,
    status: parseAttendanceStatusFilter(
      typeof req.query.status === "string" ? req.query.status : undefined,
    ),
  };
}

async function canManageStudent(req: AuthRequest, studentId: string): Promise<boolean> {
  const studentAccess = buildManageableStudentAccessFilter(req.user, "s");
  const student = await qGet<StudentAccessRow>(
    `SELECT s.id
     FROM students s
     WHERE s.id = ?
       AND ${studentAccess.sql}`,
    [studentId, ...studentAccess.params],
  );
  return Boolean(student);
}

async function assertCanManageStudent(req: AuthRequest, studentId: string) {
  if (!(await canManageStudent(req, studentId))) {
    throw new AppError("Student not found or not assigned to you", 403);
  }
}

async function getAccessibleAttendanceRecord(
  req: AuthRequest,
  attendanceId: string,
): Promise<Pick<AttendanceRow, "id" | "student_id" | "date" | "status"> | undefined> {
  const access = buildAttendanceRecordAccessFilter(req.user, "a");
  return qGet<Pick<AttendanceRow, "id" | "student_id" | "date" | "status">>(
    `SELECT a.id, a.student_id, a.date, a.status
     FROM attendance a
     WHERE a.id = ?
       AND ${access.sql}`,
    [attendanceId, ...access.params],
  );
}

// GET /api/teacher/attendance — attendance records for teacher's students
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireAttendanceSchoolId(req.user);
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const filters = buildAttendanceQueryFilter(getAttendanceFilters(req), "a");
    let query = `SELECT ${COLS}
      FROM attendance a
      LEFT JOIN students s
        ON a.student_id = s.id
       AND a.school_id = s.school_id
      WHERE ${access.sql}${filters.sql}`;
    const params = [...access.params, ...filters.params];
    query += " ORDER BY a.date DESC";

    const data = await qAll<AttendanceRow>(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/attendance/my-classes — attendance for students in teacher's classes
router.get(
  "/report",
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireAttendanceSchoolId(req.user);
    const rawFilters = getAttendanceFilters(req);
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const filters = buildAttendanceQueryFilter(rawFilters, "a");
    const records = await qAll<AttendanceReportRecord>(
      `SELECT a.student_id, s.name AS student_name, a.status
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE ${access.sql}${filters.sql}
       ORDER BY s.name ASC, a.date ASC`,
      [...access.params, ...filters.params],
    );
    const summary = calculateAttendanceSummary(records);

    res.json({
      status: "success",
      data: {
        filters: rawFilters,
        summary,
        by_status: buildAttendanceStatusCounts(summary),
        by_student: buildStudentAttendanceSummaries(records),
      },
    });
  }),
);

router.get(
  "/my-classes",
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireAttendanceSchoolId(req.user);
    const filters = buildAttendanceQueryFilter(getAttendanceFilters(req), "a");
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const data = await qAll<AttendanceRow>(
      `SELECT ${COLS}
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE ${access.sql}${filters.sql}
       ORDER BY a.date DESC`,
      [...access.params, ...filters.params],
    );
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/attendance/:id — single attendance record
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const data = await qGet<AttendanceRow>(
      `SELECT ${COLS}
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE a.id = ?
         AND ${access.sql}`,
      [req.params.id, ...access.params],
    );
    if (!data) return next(new AppError("Attendance record not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/attendance — record single attendance entry
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(attendanceSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const { student_id, date, status, notes } = req.body as {
      student_id: string;
      date: string;
      status: AttendanceStatus;
      notes?: string;
    };
    await assertCanManageStudent(req, student_id);
    const id = uuidv4();
    await qRun(
      "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?,?,?,?,?,?)",
      [id, student_id, date, status, notes ?? null, schoolId],
    );

    const record = await qGet<AttendanceRow>(
      `SELECT ${COLS} FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE a.id = ? AND a.school_id = ?`,
      [id, schoolId],
    );
    if (!record) {
      throw new AppError("Attendance record could not be loaded", 500);
    }
    emitAttendanceUpdate(schoolId, {
      id,
      student_id,
      date,
      status,
      action: "created",
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

// POST /api/teacher/attendance/bulk — submit attendance for an entire class at once
router.post(
  "/bulk",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const { entries } = req.body as { entries: BulkAttendanceEntry[] };

    if (!Array.isArray(entries) || entries.length === 0) {
      throw new AppError("entries array is required", 400);
    }

    for (const entry of entries) {
      if (
        !(entry.student_id && entry.date) ||
        Number.isNaN(Date.parse(entry.date)) ||
        !isAttendanceStatus(entry.status)
      ) {
        throw new AppError("Invalid attendance entry", 400);
      }
      await assertCanManageStudent(req, entry.student_id);
    }

    const ids = await knex.transaction(async (trx) => {
      const ids: string[] = [];
      for (const row of entries) {
        const id = uuidv4();
        await trx.raw(
          "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?,?,?,?,?,?)",
          [id, row.student_id, row.date, row.status, row.notes ?? null, schoolId],
        );
        ids.push(id);
      }
      return ids;
    });

    entries.forEach((entry, index) => {
      const id = ids[index];
      if (!id) return;
      emitAttendanceUpdate(schoolId, {
        id,
        student_id: entry.student_id,
        date: entry.date,
        status: entry.status,
        action: "created",
      });
    });
    res.status(201).json({ status: "success", created: ids.length, data: { ids } });
  }),
);

// PUT /api/teacher/attendance/:id — update a record
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const existing = await getAccessibleAttendanceRecord(req, req.params.id);
    if (!existing) return next(new AppError("Attendance record not found", 404));

    const { status, notes } = req.body as {
      status?: AttendanceStatus;
      notes?: string;
    };
    if (status && !isAttendanceStatus(status)) {
      return next(new AppError("Invalid attendance status", 400));
    }
    await qRun(
      `UPDATE attendance SET
        status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [status ?? null, notes ?? null, req.params.id, schoolId],
    );

    const updated = await qGet<AttendanceRow>(
      `SELECT ${COLS} FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE a.id = ? AND a.school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!updated) {
      throw new AppError("Attendance record could not be loaded", 500);
    }
    emitAttendanceUpdate(schoolId, {
      id: updated.id,
      student_id: updated.student_id,
      date: updated.date,
      status: updated.status,
      action: "updated",
    });
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/attendance/:id
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const existing = await getAccessibleAttendanceRecord(req, req.params.id);
    if (!existing) return next(new AppError("Attendance record not found", 404));

    await qRun("DELETE FROM attendance WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    emitAttendanceUpdate(schoolId, {
      id: existing.id,
      student_id: existing.student_id,
      date: existing.date,
      status: existing.status,
      action: "deleted",
    });
    res.status(204).send();
  }),
);

export default router;
