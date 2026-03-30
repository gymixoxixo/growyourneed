import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { approvalSchema } from "../validations";

const router = Router();
router.use(protect);

// Get all pending approvals (leave requests, applications)
router.get(
  "/",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const leaves = db
      .prepare(
        "SELECT l.id, l.user_id, l.type as leave_type, l.start_date, l.end_date, l.reason, l.status, l.approved_by, l.school_id, l.created_at, l.updated_at, u.name as user_name, 'leave' as approval_type FROM leave_requests l LEFT JOIN users u ON l.user_id = u.id WHERE l.school_id = ? AND l.status = 'pending'",
      )
      .all(sid);
    const applications = db
      .prepare(
        "SELECT id, student_name, parent_name, email, phone, grade_applying_for, status, notes, school_id, created_at, updated_at, 'application' as approval_type FROM applications WHERE school_id = ? AND status = 'pending'",
      )
      .all(sid);
    const data = [...leaves, ...applications].sort(
      (a: { created_at: string }, b: { created_at: string }) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    res.json({ status: "success", results: data.length, data });
  }),
);

// Approve or reject
router.post(
  "/:type/:id",
  restrictTo("admin"),
  validate(approvalSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { type, id } = req.params;
    const { decision, reason } = req.body;

    let table = "";
    if (type === "leave") table = "leave_requests";
    else if (type === "application") table = "applications";
    else return next(new AppError("Invalid approval type", 400));

    const existing = db
      .prepare(`SELECT id FROM ${table} WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    if (!existing) return next(new AppError("Record not found", 404));

    db.prepare(
      `UPDATE ${table} SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
    ).run(decision, id, req.user.school_id);

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "APPROVAL",
      type.toUpperCase(),
      id,
      `${decision}: ${reason || ""}`,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT id, status, updated_at FROM ${table} WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id);
    res.json({ status: "success", data: updated });
  }),
);

export default router;
