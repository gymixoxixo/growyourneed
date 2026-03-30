import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitAttendanceUpdate } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { absenceSms, lateSms, sendSms } from "../utils/sms";
import { attendanceSchema } from "../validations";

interface StudentContactRow {
  name: string;
  parent_phone: string | null;
}

const COLS =
  "id, student_id, date, status, notes, school_id, created_at, updated_at";
const JOIN_COLS =
  "a.id, a.student_id, a.date, a.status, a.notes, a.school_id, a.created_at, a.updated_at, s.name as student_name";

const router = Router();
router.use(protect);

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
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const date =
      typeof req.query.date === "string" ? req.query.date : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    const params: (string | number)[] = [req.user.school_id];
    let whereClause = "WHERE a.school_id = ?";
    if (student_id) {
      whereClause += " AND a.student_id = ?";
      params.push(student_id);
    }
    if (date) {
      whereClause += " AND a.date = ?";
      params.push(date);
    }
    if (status) {
      whereClause += " AND a.status = ?";
      params.push(status);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM attendance a ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll(
      `SELECT ${JOIN_COLS} FROM attendance a LEFT JOIN students s ON a.student_id = s.id ${whereClause} ORDER BY a.date DESC LIMIT ? OFFSET ?`,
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
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${JOIN_COLS} FROM attendance a LEFT JOIN students s ON a.student_id = s.id WHERE a.id = ? AND a.school_id = ?`,
      [req.params.id, req.user.school_id],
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
    const { student_id, date, status, notes } = req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO attendance (id, student_id, date, status, notes, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      [id, student_id, date, status, notes || null, req.user.school_id],
    );
    const record = await qGet(
      `SELECT ${COLS} FROM attendance WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    emitAttendanceUpdate(req.user.school_id, {
      id,
      student_id,
      date,
      status,
      action: "created",
    });

    // Notify guardian by SMS when student is absent or late
    if (status === "absent" || status === "late") {
      const student = await qGet<StudentContactRow>(
        "SELECT name, parent_phone FROM students WHERE id = ?",
        [student_id],
      );
      if (student?.parent_phone) {
        const msg =
          status === "absent"
            ? absenceSms(student.name, date)
            : lateSms(student.name, date);
        sendSms(student.parent_phone, msg).catch(() => undefined);
      }
    }

    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(attendanceSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM attendance WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing)
      return next(new AppError("Attendance record not found", 404));
    const { student_id, date, status, notes } = req.body;
    await qRun(
      "UPDATE attendance SET student_id = ?, date = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        student_id,
        date,
        status,
        notes || null,
        req.params.id,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM attendance WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    emitAttendanceUpdate(req.user.school_id, {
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
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM attendance WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing)
      return next(new AppError("Attendance record not found", 404));
    await qRun("DELETE FROM attendance WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    emitAttendanceUpdate(req.user.school_id, {
      id: req.params.id,
      student_id: "",
      date: "",
      status: "",
      action: "deleted",
    });
    res.json({ status: "success", message: "Attendance record deleted" });
  }),
);

export default router;
