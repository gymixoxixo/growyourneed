import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

interface AbsenceReportRow {
  id: string;
  student_id: string;
  student_name: string | null;
  parent_id: string;
  absence_date: string;
  reason: string;
  notes: string | null;
  status: "pending" | "confirmed" | "rejected";
  confirmed_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const createAbsenceSchema = z.object({
  student_id: z.string().min(1),
  absence_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.enum([
    "sick",
    "family",
    "appointment",
    "emergency",
    "travel",
    "other",
  ]),
  notes: z.string().optional(),
});

// GET /api/parent/absences
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT ar.*, s.name as student_name
         FROM parent_absence_reports ar
         LEFT JOIN students s ON ar.student_id = s.id
         WHERE ar.parent_id = ? AND ar.school_id = ?
         ORDER BY ar.absence_date DESC`,
      )
      .all(req.user.id, req.user.school_id) as AbsenceReportRow[];
    res.json({ status: "success", data: rows });
  }),
);

// POST /api/parent/absences
router.post(
  "/",
  validate(createAbsenceSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { student_id, absence_date, reason, notes } = req.body as z.infer<
      typeof createAbsenceSchema
    >;

    // Verify the student belongs to this parent
    const child = db
      .prepare(
        `SELECT id FROM students WHERE id = ? AND parent_email = ? AND school_id = ?`,
      )
      .get(student_id, req.user.email, req.user.school_id);
    if (!child)
      return next(new AppError("Student not found or not your child", 403));

    // Prevent duplicate for same date
    const existing = db
      .prepare(
        `SELECT id FROM parent_absence_reports WHERE student_id = ? AND absence_date = ? AND school_id = ?`,
      )
      .get(student_id, absence_date, req.user.school_id);
    if (existing)
      return next(new AppError("Absence already reported for this date", 409));

    const id = uuidv4();
    db.prepare(
      `INSERT INTO parent_absence_reports (id, student_id, parent_id, absence_date, reason, notes, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
    ).run(
      id,
      student_id,
      req.user.id,
      absence_date,
      reason,
      notes ?? null,
      req.user.school_id,
    );

    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/parent/absences/:id — cancel pending report
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const report = db
      .prepare(
        `SELECT id, student_id, parent_id, absence_date, reason, notes, status, confirmed_by, school_id, created_at, updated_at FROM parent_absence_reports WHERE id = ? AND parent_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | AbsenceReportRow
      | undefined;
    if (!report) return next(new AppError("Report not found", 404));
    if (report.status !== "pending")
      return next(new AppError("Only pending reports can be cancelled", 400));
    db.prepare(
      `DELETE FROM parent_absence_reports WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
