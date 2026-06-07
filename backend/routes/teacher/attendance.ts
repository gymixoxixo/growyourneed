import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  AttendanceQueryFilters,
  AttendanceStatus,
  AttendanceReportRecord,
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
    student_id:
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined,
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

function canManageStudent(req: AuthRequest, studentId: string): boolean {
  const studentAccess = buildManageableStudentAccessFilter(req.user, "s");
  const student = db
    .prepare(
      `SELECT s.id
       FROM students s
       WHERE s.id = ?
         AND ${studentAccess.sql}`,
    )
    .get(studentId, ...studentAccess.params) as StudentAccessRow | undefined;
  return Boolean(student);
}

function assertCanManageStudent(req: AuthRequest, studentId: string) {
  if (!canManageStudent(req, studentId)) {
    throw new AppError("Student not found or not assigned to you", 403);
  }
}

function getAccessibleAttendanceRecord(
  req: AuthRequest,
  attendanceId: string,
): Pick<AttendanceRow, "id" | "student_id" | "date" | "status"> | undefined {
  const access = buildAttendanceRecordAccessFilter(req.user, "a");
  return db
    .prepare(
      `SELECT a.id, a.student_id, a.date, a.status
       FROM attendance a
       WHERE a.id = ?
         AND ${access.sql}`,
    )
    .get(attendanceId, ...access.params) as
    | Pick<AttendanceRow, "id" | "student_id" | "date" | "status">
    | undefined;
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

    const data = db.prepare(query).all(...params) as AttendanceRow[];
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
    const records = db
      .prepare(
        `SELECT a.student_id, s.name AS student_name, a.status
         FROM attendance a
         LEFT JOIN students s
           ON a.student_id = s.id
          AND a.school_id = s.school_id
         WHERE ${access.sql}${filters.sql}
         ORDER BY s.name ASC, a.date ASC`,
      )
      .all(...access.params, ...filters.params) as AttendanceReportRecord[];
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
    const date =
      typeof req.query.date === "string" ? req.query.date : undefined;
    const date_from =
      typeof req.query.date_from === "string" ? req.query.date_from : undefined;
    const date_to =
      typeof req.query.date_to === "string" ? req.query.date_to : undefined;
    const status =
      parseAttendanceStatusFilter(
        typeof req.query.status === "string" ? req.query.status : undefined,
      );

    let query = `SELECT ${COLS}
      FROM attendance a
      LEFT JOIN students s ON a.student_id = s.id
      JOIN enrollments e ON e.student_id = a.student_id
      JOIN courses c ON e.course_id = c.id
      WHERE a.school_id = ? AND c.teacher_id = ?`;
    const params: (string | number)[] = [req.user.school_id, req.user.id];

    if (date) {
      query += " AND a.date = ?";
      params.push(date);
    }
    if (date_from) {
      query += " AND a.date >= ?";
      params.push(date_from);
    }
    if (date_to) {
      query += " AND a.date <= ?";
      params.push(date_to);
    }
    if (status) {
      query += " AND a.status = ?";
      params.push(status);
    }
    query += " GROUP BY a.id ORDER BY a.date DESC";

    const data = db.prepare(query).all(...params) as AttendanceRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/attendance/:id — single attendance record
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM attendance a
         LEFT JOIN students s
           ON a.student_id = s.id
          AND a.school_id = s.school_id
         WHERE a.id = ?
           AND ${access.sql}`,
      )
      .get(req.params.id, ...access.params) as AttendanceRow | undefined;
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
    assertCanManageStudent(req, student_id);
    const id = uuidv4();
    db.prepare(
      "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?,?,?,?,?,?)",
    ).run(id, student_id, date, status, notes ?? null, schoolId);

    const record = db
      .prepare(
        `SELECT ${COLS} FROM attendance a
         LEFT JOIN students s
           ON a.student_id = s.id
          AND a.school_id = s.school_id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(id, schoolId) as AttendanceRow;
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
        !entry.student_id ||
        !entry.date ||
        Number.isNaN(Date.parse(entry.date)) ||
        !isAttendanceStatus(entry.status)
      ) {
        throw new AppError("Invalid attendance entry", 400);
      }
      assertCanManageStudent(req, entry.student_id);
    }

    const insert = db.prepare(
      "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?,?,?,?,?,?)",
    );
    const insertMany = db.transaction((rows: BulkAttendanceEntry[]) => {
      const ids: string[] = [];
      for (const row of rows) {
        const id = uuidv4();
        insert.run(
          id,
          row.student_id,
          row.date,
          row.status,
          row.notes ?? null,
          schoolId,
        );
        ids.push(id);
      }
      return ids;
    });

    const ids = insertMany(entries);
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
    res
      .status(201)
      .json({ status: "success", created: ids.length, data: { ids } });
  }),
);

// PUT /api/teacher/attendance/:id — update a record
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const existing = getAccessibleAttendanceRecord(req, req.params.id);
    if (!existing)
      return next(new AppError("Attendance record not found", 404));

    const { status, notes } = req.body as {
      status?: AttendanceStatus;
      notes?: string;
    };
    if (status && !isAttendanceStatus(status)) {
      return next(new AppError("Invalid attendance status", 400));
    }
    db.prepare(
      `UPDATE attendance SET
        status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(status ?? null, notes ?? null, req.params.id, schoolId);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM attendance a
         LEFT JOIN students s
           ON a.student_id = s.id
          AND a.school_id = s.school_id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, schoolId) as AttendanceRow;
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
    const existing = getAccessibleAttendanceRecord(req, req.params.id);
    if (!existing)
      return next(new AppError("Attendance record not found", 404));

    db.prepare("DELETE FROM attendance WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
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
