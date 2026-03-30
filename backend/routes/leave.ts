import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { notifyUser } from "../socket";
import type { LeaveRequestRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { leaveDecisionSms, sendSms } from "../utils/sms";
import { leaveSchema, statusUpdateSchema } from "../validations";

interface UserPhoneRow {
  name: string;
  phone: string | null;
}

const COLS =
  "id, user_id, type, start_date, end_date, reason, status, school_id, created_at, updated_at";
const JOIN_COLS =
  "l.id, l.user_id, l.type, l.start_date, l.end_date, l.reason, l.status, l.school_id, l.created_at, l.updated_at, u.name as user_name";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const type =
      typeof req.query.type === "string" ? req.query.type : undefined;
    const user_id =
      typeof req.query.user_id === "string" ? req.query.user_id : undefined;
    let query = `SELECT ${JOIN_COLS} FROM leave_requests l LEFT JOIN users u ON l.user_id = u.id WHERE l.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND l.status = ?";
      params.push(status);
    }
    if (type) {
      query += " AND l.type = ?";
      params.push(type);
    }
    if (user_id) {
      query += " AND l.user_id = ?";
      params.push(user_id);
    }
    query += " ORDER BY l.created_at DESC";
    const data = await qAll(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${JOIN_COLS} FROM leave_requests l LEFT JOIN users u ON l.user_id = u.id WHERE l.id = ? AND l.school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Leave request not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(leaveSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { type, start_date, end_date, reason } = req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO leave_requests (id, user_id, type, start_date, end_date, reason, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        req.user.id,
        type,
        start_date,
        end_date,
        reason || null,
        "pending",
        req.user.school_id,
      ],
    );
    const record = await qGet(
      `SELECT ${COLS} FROM leave_requests WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  validate(leaveSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet<Pick<LeaveRequestRow, "id" | "user_id">>(
      "SELECT id, user_id FROM leave_requests WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Leave request not found", 404));
    if (existing.user_id !== req.user.id && req.user.role !== "admin")
      return next(new AppError("Not authorized", 403));
    const { type, start_date, end_date, reason } = req.body;
    await qRun(
      "UPDATE leave_requests SET type = ?, start_date = ?, end_date = ?, reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        type,
        start_date,
        end_date,
        reason || null,
        req.params.id,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM leave_requests WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    res.json({ status: "success", data });
  }),
);

// Admin can approve/reject leave requests
router.patch(
  "/:id/status",
  restrictTo("admin"),
  validate(statusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM leave_requests WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Leave request not found", 404));
    const { status } = req.body;
    if (!["approved", "rejected"].includes(status))
      return next(new AppError("Status must be approved or rejected", 400));
    await qRun(
      "UPDATE leave_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [status, req.params.id, req.user.school_id],
    );
    const data = await qGet<LeaveRequestRow>(
      `SELECT ${COLS} FROM leave_requests WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (data) {
      notifyUser(data.user_id, req.user.school_id, {
        title: `Leave request ${status}`,
        message: `Your leave request from ${data.start_date} to ${data.end_date} has been ${status}.`,
        type: status === "approved" ? "success" : "warning",
      });
      // Send SMS to the employee if they have a phone number on file
      const userRecord = await qGet<UserPhoneRow>(
        "SELECT name, phone FROM users WHERE id = ?",
        [data.user_id],
      );
      if (userRecord?.phone) {
        sendSms(
          userRecord.phone,
          leaveDecisionSms(
            userRecord.name,
            status as "approved" | "rejected",
            data.start_date,
            data.end_date,
          ),
        ).catch(() => undefined); // fire-and-forget; errors already logged in sendSms
      }
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet<Pick<LeaveRequestRow, "id" | "user_id">>(
      "SELECT id, user_id FROM leave_requests WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Leave request not found", 404));
    if (existing.user_id !== req.user.id && req.user.role !== "admin")
      return next(new AppError("Not authorized", 403));
    await qRun("DELETE FROM leave_requests WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    res.json({ status: "success", message: "Leave request deleted" });
  }),
);

export default router;
