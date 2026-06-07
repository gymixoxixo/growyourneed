import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { knex, qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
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
  parseAttendanceStatusFilter,
  requireAttendanceSchoolId,
} from "../services/attendance-access";
import { emitAttendanceUpdate } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { absenceSms, lateSms, sendSms } from "../utils/sms";
import type {
  AdminAttendanceBulkCreatePayload,
  AdminAttendanceCreatePayload,
  AdminAttendanceRecord,
} from "../../shared/admin-attendance";
import {
  attendanceBulkSchema,
  attendanceDeleteSchema,
  attendanceIdSchema,
  attendanceListSchema,
  attendanceReportSchema,
  attendanceSchema,
  attendanceUpdateSchema,
} from "../validations";

interface StudentContactRow {
  id: string;
  name: string;
  parent_phone: string | null;
}

interface AttendanceRecordRow {
  id: string;
  student_id: string;
  date: string;
  status: AttendanceStatus;
}

const JOIN_COLS =
  "a.id, a.student_id, a.date, a.status, a.notes, a.school_id, a.created_at, a.updated_at, s.name as student_name";

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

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

async function getManageableStudent(
  req: AuthRequest,
  studentId: string,
): Promise<StudentContactRow | undefined> {
  const studentAccess = buildManageableStudentAccessFilter(req.user, "s");
  return qGet<StudentContactRow>(
    `SELECT s.id, s.name, s.parent_phone
     FROM students s
     WHERE s.id = ?
       AND ${studentAccess.sql}`,
    [studentId, ...studentAccess.params],
  );
}

async function requireManageableStudent(
  req: AuthRequest,
  studentId: string,
): Promise<StudentContactRow> {
  const student = await getManageableStudent(req, studentId);
  if (!student) {
    throw new AppError("Student not found or not assigned to you", 403);
  }
  return student;
}

function logAsyncFailure(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`${context}: ${message}`);
}

async function getAccessibleAttendanceRecord(
  req: AuthRequest,
  id: string,
): Promise<AttendanceRecordRow | undefined> {
  const access = buildAttendanceRecordAccessFilter(req.user, "a");
  return qGet<AttendanceRecordRow>(
    `SELECT a.id, a.student_id, a.date, a.status
     FROM attendance a
     WHERE a.id = ?
       AND ${access.sql}`,
    [id, ...access.params],
  );
}

/**
 * @openapi
 * /attendance:
 *   get:
 *     tags: [Attendance]
 *     summary: List attendance records (paginated, filterable)
 *     parameters:
 *       - in: query
 *         name: student_id
 *         schema: { type: string, format: uuid }
 *       - in: query
 *         name: date
 *         schema: { type: string, format: date }
 *         description: Filter by specific date (YYYY-MM-DD)
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [present, absent, late, excused] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 25, maximum: 100 }
 *     responses:
 *       200:
 *         description: Paginated attendance records with student names joined
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status: { type: string, example: success }
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/AttendanceRecord'
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *   post:
 *     tags: [Attendance]
 *     summary: Record an attendance entry (admin or teacher)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [student_id, date, status]
 *             properties:
 *               student_id: { type: string, format: uuid }
 *               date: { type: string, format: date }
 *               status: { type: string, enum: [present, absent, late, excused] }
 *               notes: { type: string }
 *     responses:
 *       201:
 *         description: Attendance record created; socket event emitted to school room
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.get(
  "/",
  validate(attendanceListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;
    requireAttendanceSchoolId(req.user);

    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const filters = buildAttendanceQueryFilter(getAttendanceFilters(req), "a");
    const whereClause = `WHERE ${access.sql}${filters.sql}`;
    const params = [...access.params, ...filters.params];

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM attendance a ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll<AdminAttendanceRecord>(
      `SELECT ${JOIN_COLS}
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       ${whereClause}
       ORDER BY a.date DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

router.get(
  "/report",
  validate(attendanceReportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireAttendanceSchoolId(req.user);
    const rawFilters = getAttendanceFilters(req);
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const filters = buildAttendanceQueryFilter(rawFilters, "a");
    const whereClause = `WHERE ${access.sql}${filters.sql}`;
    const params = [...access.params, ...filters.params];

    const records = await qAll<AttendanceReportRecord>(
      `SELECT a.student_id, s.name AS student_name, a.status
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       ${whereClause}
       ORDER BY s.name ASC, a.date ASC`,
      params,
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

async function createAttendanceRows(
  schoolId: string,
  records: AdminAttendanceCreatePayload[],
): Promise<AdminAttendanceRecord[]> {
  const createdIds: string[] = [];

  await knex.transaction(async (trx) => {
    for (const record of records) {
      const id = uuidv4();
      createdIds.push(id);
      await trx("attendance").insert({
        id,
        student_id: record.student_id,
        date: record.date,
        status: record.status,
        notes: record.notes ?? null,
        school_id: schoolId,
      });
    }
  });

  const created: AdminAttendanceRecord[] = [];
  for (const id of createdIds) {
    const row = await qGet<AdminAttendanceRecord>(
      `SELECT ${JOIN_COLS}
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE a.id = ?
         AND a.school_id = ?`,
      [id, schoolId],
    );
    if (row) {
      created.push(row);
    }
  }

  return created;
}

router.post(
  "/bulk",
  restrictTo("admin", "teacher"),
  validate(attendanceBulkSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const { records } = req.body as AdminAttendanceBulkCreatePayload;
    const studentContacts = new Map<string, StudentContactRow>();

    for (const record of records) {
      if (!studentContacts.has(record.student_id)) {
        studentContacts.set(
          record.student_id,
          await requireManageableStudent(req, record.student_id),
        );
      }
    }

    const data = await createAttendanceRows(schoolId, records);

    for (const record of data) {
      emitAttendanceUpdate(schoolId, {
        id: record.id,
        student_id: record.student_id,
        date: record.date,
        status: record.status,
        action: "created",
      });

      if (record.status === "absent" || record.status === "late") {
        const student = studentContacts.get(record.student_id);
        if (student?.parent_phone) {
          const msg =
            record.status === "absent"
              ? absenceSms(student.name, record.date)
              : lateSms(student.name, record.date);
          sendSms(student.parent_phone, msg).catch((error: unknown) =>
            logAsyncFailure("Attendance bulk SMS delivery failed", error),
          );
        }
      }
    }

    res.status(201).json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(attendanceIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const access = buildAttendanceRecordAccessFilter(req.user, "a");
    const data = await qGet<AdminAttendanceRecord>(
      `SELECT ${JOIN_COLS}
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

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(attendanceSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const { student_id, date, status, notes } = req.body;
    const student = await requireManageableStudent(req, student_id);
    const id = uuidv4();
    await qRun(
      "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      [id, student_id, date, status, notes ?? null, schoolId],
    );
    const record = await qGet<AdminAttendanceRecord>(
      `SELECT ${JOIN_COLS}
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE a.id = ?
         AND a.school_id = ?`,
      [id, schoolId],
    );
    emitAttendanceUpdate(schoolId, {
      id,
      student_id,
      date,
      status,
      action: "created",
    });

    // Notify guardian by SMS when student is absent or late
    if (status === "absent" || status === "late") {
      if (student?.parent_phone) {
        const msg =
          status === "absent"
            ? absenceSms(student.name, date)
            : lateSms(student.name, date);
        sendSms(student.parent_phone, msg).catch((error: unknown) =>
          logAsyncFailure("Attendance SMS delivery failed", error),
        );
      }
    }

    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(attendanceUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const existing = await getAccessibleAttendanceRecord(req, req.params.id);
    if (!existing)
      return next(new AppError("Attendance record not found", 404));
    const { student_id, date, status, notes } = req.body;
    await requireManageableStudent(req, student_id);
    await qRun(
      "UPDATE attendance SET student_id = ?, date = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        student_id,
        date,
        status,
        notes ?? null,
        req.params.id,
        schoolId,
      ],
    );
    const data = await qGet<AdminAttendanceRecord>(
      `SELECT ${JOIN_COLS}
       FROM attendance a
       LEFT JOIN students s
         ON a.student_id = s.id
        AND a.school_id = s.school_id
       WHERE a.id = ?
         AND a.school_id = ?`,
      [req.params.id, schoolId],
    );
    emitAttendanceUpdate(schoolId, {
      id: req.params.id,
      student_id,
      date,
      status,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(attendanceDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAttendanceSchoolId(req.user);
    const existing = await getAccessibleAttendanceRecord(req, req.params.id);
    if (!existing)
      return next(new AppError("Attendance record not found", 404));
    await qRun("DELETE FROM attendance WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    emitAttendanceUpdate(schoolId, {
      id: existing.id,
      student_id: existing.student_id,
      date: existing.date,
      status: existing.status,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
