import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitAttendanceUpdate } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { attendanceSchema } from "../../validations";

interface AttendanceRow {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface BulkAttendanceEntry {
  student_id: string;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  notes?: string;
}

const COLS = `a.id, a.student_id, s.name AS student_name,
  a.date, a.status, a.notes, a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);

// GET /api/teacher/attendance — attendance records for teacher's students
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const date =
      typeof req.query.date === "string" ? req.query.date : undefined;
    const date_from =
      typeof req.query.date_from === "string" ? req.query.date_from : undefined;
    const date_to =
      typeof req.query.date_to === "string" ? req.query.date_to : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;

    let query = `SELECT ${COLS}
      FROM attendance a
      LEFT JOIN students s ON a.student_id = s.id
      WHERE a.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];

    if (student_id) {
      query += " AND a.student_id = ?";
      params.push(student_id);
    }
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
    query += " ORDER BY a.date DESC";

    const data = db.prepare(query).all(...params) as AttendanceRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/attendance/my-classes — attendance for students in teacher's classes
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
      typeof req.query.status === "string" ? req.query.status : undefined;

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
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM attendance a
         LEFT JOIN students s ON a.student_id = s.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AttendanceRow | undefined;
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
    const { student_id, date, status, notes } = req.body as {
      student_id: string;
      date: string;
      status: "present" | "absent" | "late" | "excused";
      notes?: string;
    };
    const id = uuidv4();
    db.prepare(
      "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?,?,?,?,?,?)",
    ).run(id, student_id, date, status, notes ?? null, req.user.school_id);

    const record = db
      .prepare(
        `SELECT ${COLS} FROM attendance a
         LEFT JOIN students s ON a.student_id = s.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(id, req.user.school_id) as AttendanceRow;
    emitAttendanceUpdate(req.user.school_id, {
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
    const { entries } = req.body as { entries: BulkAttendanceEntry[] };

    if (!Array.isArray(entries) || entries.length === 0) {
      throw new AppError("entries array is required", 400);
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
          req.user.school_id,
        );
        ids.push(id);
      }
      return ids;
    });

    const ids = insertMany(entries);
    entries.forEach((entry, index) => {
      const id = ids[index];
      if (!id) return;
      emitAttendanceUpdate(req.user.school_id, {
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
    const existing = db
      .prepare("SELECT id FROM attendance WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing)
      return next(new AppError("Attendance record not found", 404));

    const { status, notes } = req.body as {
      status?: "present" | "absent" | "late" | "excused";
      notes?: string;
    };
    db.prepare(
      `UPDATE attendance SET
        status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(status ?? null, notes ?? null, req.params.id, req.user.school_id);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM attendance a
         LEFT JOIN students s ON a.student_id = s.id
         WHERE a.id = ? AND a.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AttendanceRow;
    emitAttendanceUpdate(req.user.school_id, {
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
    const existing = db
      .prepare("SELECT id, student_id, date, status FROM attendance WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as
      | Pick<AttendanceRow, "id" | "student_id" | "date" | "status">
      | undefined;
    if (!existing)
      return next(new AppError("Attendance record not found", 404));

    db.prepare("DELETE FROM attendance WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitAttendanceUpdate(req.user.school_id, {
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
