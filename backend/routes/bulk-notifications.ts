import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  BulkNotificationFilters,
  CreateBulkNotificationPayload,
  UpdateBulkNotificationPayload,
} from "../../shared/bulk-notifications";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  BULK_NOTIFICATION_COLUMNS,
  sendBulkNotificationById,
  type BulkNotificationRow,
} from "../services/bulk-notifications";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  bulkNotificationFilterSchema,
  bulkNotificationIdParamSchema,
  bulkNotificationSchema,
  bulkNotificationUpdateSchema,
} from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeScheduledAt(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

router.get(
  "/",
  validate(bulkNotificationFilterSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = req.query as BulkNotificationFilters;
    let sql = `SELECT ${BULK_NOTIFICATION_COLUMNS} FROM bulk_notifications WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      sql += " AND status = ?";
      params.push(filters.status);
    }
    if (filters.channel) {
      sql += " AND channel = ?";
      params.push(filters.channel);
    }

    sql += " ORDER BY created_at DESC";
    const data = db.prepare(sql).all(...params) as BulkNotificationRow[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(bulkNotificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = db
      .prepare(
        `SELECT ${BULK_NOTIFICATION_COLUMNS}
         FROM bulk_notifications
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as BulkNotificationRow | undefined;
    if (!row) {
      throw new AppError("Notification not found", 404);
    }
    res.json({ status: "success", data: row });
  }),
);

router.post(
  "/",
  validate(bulkNotificationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { title, message, channel, target_audience, scheduled_at } =
      req.body as CreateBulkNotificationPayload;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO bulk_notifications (
         id,
         title,
         message,
         channel,
         target_audience,
         scheduled_at,
         status,
         created_by,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title.trim(),
      message.trim(),
      channel ?? "email",
      target_audience ?? "all",
      normalizeScheduledAt(scheduled_at),
      "draft",
      req.user.id,
      schoolId,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

router.put(
  "/:id",
  validate(bulkNotificationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      title,
      message,
      channel,
      target_audience,
      scheduled_at,
      status,
    } = req.body as UpdateBulkNotificationPayload;
    const existing = db
      .prepare(
        `SELECT ${BULK_NOTIFICATION_COLUMNS}
         FROM bulk_notifications
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as BulkNotificationRow | undefined;
    if (!existing) {
      throw new AppError("Notification not found", 404);
    }
    if (existing.status === "sent" || existing.status === "sending") {
      throw new AppError("Notifications already sent or sending cannot be edited.", 409);
    }

    const hasScheduledAt = Object.prototype.hasOwnProperty.call(
      req.body,
      "scheduled_at",
    );

    db.prepare(
      `UPDATE bulk_notifications
       SET title = COALESCE(?, title),
           message = COALESCE(?, message),
           channel = COALESCE(?, channel),
           target_audience = COALESCE(?, target_audience),
           scheduled_at = CASE WHEN ? THEN ? ELSE scheduled_at END,
           status = COALESCE(?, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      title?.trim() ?? null,
      message?.trim() ?? null,
      channel ?? null,
      target_audience ?? null,
      hasScheduledAt ? 1 : 0,
      normalizeScheduledAt(scheduled_at),
      status ?? null,
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.post(
  "/:id/send",
  validate(bulkNotificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const result = sendBulkNotificationById({
      id: req.params.id,
      schoolId: requireSchoolId(req),
      source: "manual",
    });
    res.json({ status: "success", data: result });
  }),
);

router.delete(
  "/:id",
  validate(bulkNotificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        "SELECT id FROM bulk_notifications WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, schoolId) as { id: string } | undefined;
    if (!existing) {
      throw new AppError("Notification not found", 404);
    }
    db.prepare(
      "DELETE FROM bulk_notifications WHERE id = ? AND school_id = ?",
    ).run(req.params.id, schoolId);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
