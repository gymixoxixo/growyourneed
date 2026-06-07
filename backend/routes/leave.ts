import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import type { AdminLeaveRequest } from "../../shared/admin-leave";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { notifyUser } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { leaveDecisionSms, sendSms } from "../utils/sms";
import {
  leaveIdSchema,
  leaveListSchema,
  leaveSchema,
  leaveStatusUpdateSchema,
  leaveUpdateSchema,
} from "../validations";

type LeaveListQuery = NonNullable<z.infer<typeof leaveListSchema>["query"]>;
type LeaveBody = z.infer<typeof leaveSchema>["body"];
type LeaveStatusBody = z.infer<typeof leaveStatusUpdateSchema>["body"];

interface UserPhoneRow {
  name: string;
  phone: string | null;
}

const LEAVE_COLUMNS =
  "l.id, l.user_id, COALESCE(u.name, NULL) as user_name, l.type, l.start_date, l.end_date, l.reason, l.status, l.school_id, l.created_at, l.updated_at";

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function parseListQuery(req: AuthRequest): LeaveListQuery {
  return (
    leaveListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseLeaveBody(req: AuthRequest): LeaveBody {
  return leaveSchema.parse({
    params: {},
    query: req.query,
    body: req.body,
  }).body;
}

function parseLeaveStatusBody(req: AuthRequest): LeaveStatusBody {
  return leaveStatusUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function logAsyncFailure(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`${context}: ${message}`);
}

function canManageLeaveRequest(req: AuthRequest, row: AdminLeaveRequest): boolean {
  return req.user.role === "admin" || row.user_id === req.user.id;
}

async function getLeaveRequest(
  id: string,
  schoolId: string,
): Promise<AdminLeaveRequest | undefined> {
  return qGet<AdminLeaveRequest>(
    `SELECT ${LEAVE_COLUMNS}
     FROM leave_requests l
     LEFT JOIN users u ON l.user_id = u.id AND u.school_id = l.school_id
     WHERE l.id = ? AND l.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(leaveListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);

    let query = `SELECT ${LEAVE_COLUMNS}
                 FROM leave_requests l
                 LEFT JOIN users u ON l.user_id = u.id AND u.school_id = l.school_id
                 WHERE l.school_id = ?`;
    const params: string[] = [schoolId];

    if (req.user.role !== "admin") {
      if (filters.user_id && filters.user_id !== req.user.id) {
        throw new AppError("Not authorized to view this user's leave", 403);
      }
      query += " AND l.user_id = ?";
      params.push(req.user.id);
    } else if (filters.user_id) {
      query += " AND l.user_id = ?";
      params.push(filters.user_id);
    }

    if (filters.status) {
      query += " AND l.status = ?";
      params.push(filters.status);
    }

    if (filters.type) {
      query += " AND l.type = ?";
      params.push(filters.type);
    }

    if (filters.search) {
      query +=
        " AND (LOWER(l.type) LIKE LOWER(?) OR LOWER(COALESCE(l.reason, '')) LIKE LOWER(?) OR LOWER(l.user_id) LIKE LOWER(?) OR LOWER(COALESCE(u.name, '')) LIKE LOWER(?))";
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += " ORDER BY l.created_at DESC";
    const data = await qAll<AdminLeaveRequest>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(leaveIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getLeaveRequest(req.params.id, schoolId);
    if (!data) throw new AppError("Leave request not found", 404);
    if (!canManageLeaveRequest(req, data)) {
      throw new AppError("Not authorized", 403);
    }
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(leaveSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseLeaveBody(req);
    const id = uuidv4();

    await qRun(
      `INSERT INTO leave_requests (
         id, user_id, type, start_date, end_date, reason, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        body.type,
        body.start_date,
        body.end_date,
        normalizeOptionalText(body.reason),
        "pending",
        schoolId,
      ],
    );

    const data = await getLeaveRequest(id, schoolId);
    if (!data) throw new AppError("Created leave request could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(leaveUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getLeaveRequest(req.params.id, schoolId);
    if (!existing) throw new AppError("Leave request not found", 404);
    if (!canManageLeaveRequest(req, existing)) {
      throw new AppError("Not authorized", 403);
    }

    const body = parseLeaveBody(req);
    await qRun(
      `UPDATE leave_requests
       SET type = ?,
           start_date = ?,
           end_date = ?,
           reason = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        body.type,
        body.start_date,
        body.end_date,
        normalizeOptionalText(body.reason),
        req.params.id,
        schoolId,
      ],
    );

    const data = await getLeaveRequest(req.params.id, schoolId);
    if (!data) throw new AppError("Updated leave request could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/status",
  restrictTo("admin"),
  validate(leaveStatusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getLeaveRequest(req.params.id, schoolId);
    if (!existing) throw new AppError("Leave request not found", 404);

    const { status } = parseLeaveStatusBody(req);
    await qRun(
      `UPDATE leave_requests
       SET status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [status, req.params.id, schoolId],
    );

    const data = await getLeaveRequest(req.params.id, schoolId);
    if (!data) throw new AppError("Updated leave status could not be loaded", 500);

    notifyUser(data.user_id, schoolId, {
      title: `Leave request ${status}`,
      message: `Your leave request from ${data.start_date} to ${data.end_date} has been ${status}.`,
      type: status === "approved" ? "success" : "warning",
    });

    const userRecord = await qGet<UserPhoneRow>(
      "SELECT name, phone FROM users WHERE id = ? AND school_id = ?",
      [data.user_id, schoolId],
    );
    if (userRecord?.phone) {
      sendSms(
        userRecord.phone,
        leaveDecisionSms(
          userRecord.name,
          status,
          data.start_date,
          data.end_date,
        ),
      ).catch((error: unknown) =>
        logAsyncFailure("Leave decision SMS delivery failed", error),
      );
    }

    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(leaveIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getLeaveRequest(req.params.id, schoolId);
    if (!existing) throw new AppError("Leave request not found", 404);
    if (!canManageLeaveRequest(req, existing)) {
      throw new AppError("Not authorized", 403);
    }

    await qRun("DELETE FROM leave_requests WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
