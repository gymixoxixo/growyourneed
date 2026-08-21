import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  BULK_NOTIFICATION_COLUMNS,
  type BulkNotificationRow,
  sendBulkNotificationById,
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

type BulkNotificationFilters = NonNullable<z.infer<typeof bulkNotificationFilterSchema>["query"]>;
type CreateBulkNotificationBody = z.infer<typeof bulkNotificationSchema>["body"];
type UpdateBulkNotificationBody = z.infer<typeof bulkNotificationUpdateSchema>["body"];

interface BulkNotificationIdentityRow {
  id: string;
}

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

function parseFilters(req: AuthRequest): BulkNotificationFilters {
  return (
    bulkNotificationFilterSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseCreateBody(req: AuthRequest): CreateBulkNotificationBody {
  return bulkNotificationSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseUpdateBody(req: AuthRequest): UpdateBulkNotificationBody {
  return bulkNotificationUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

async function getBulkNotification(
  id: string,
  schoolId: string,
): Promise<BulkNotificationRow | undefined> {
  return qGet<BulkNotificationRow>(
    `SELECT ${BULK_NOTIFICATION_COLUMNS}
     FROM bulk_notifications
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(bulkNotificationFilterSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseFilters(req);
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
    const data = await qAll<BulkNotificationRow>(sql, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(bulkNotificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await getBulkNotification(req.params.id, schoolId);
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
    const { title, message, channel, target_audience, scheduled_at } = parseCreateBody(req);
    const id = uuidv4();
    await qRun(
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
      [
        id,
        title.trim(),
        message.trim(),
        channel ?? "email",
        target_audience ?? "all",
        normalizeScheduledAt(scheduled_at),
        "draft",
        req.user.id,
        schoolId,
      ],
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

router.put(
  "/:id",
  validate(bulkNotificationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { title, message, channel, target_audience, scheduled_at, status } = parseUpdateBody(req);
    const existing = await getBulkNotification(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Notification not found", 404);
    }
    if (existing.status === "sent" || existing.status === "sending") {
      throw new AppError("Notifications already sent or sending cannot be edited.", 409);
    }

    const hasScheduledAt = Object.hasOwn(req.body, "scheduled_at");

    await qRun(
      `UPDATE bulk_notifications
       SET title = COALESCE(?, title),
           message = COALESCE(?, message),
           channel = COALESCE(?, channel),
           target_audience = COALESCE(?, target_audience),
           scheduled_at = CASE WHEN ? = 1 THEN ? ELSE scheduled_at END,
           status = COALESCE(?, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        title?.trim() ?? null,
        message?.trim() ?? null,
        channel ?? null,
        target_audience ?? null,
        hasScheduledAt ? 1 : 0,
        normalizeScheduledAt(scheduled_at),
        status ?? null,
        req.params.id,
        schoolId,
      ],
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.post(
  "/:id/send",
  validate(bulkNotificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const result = await sendBulkNotificationById({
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
    const existing = await qGet<BulkNotificationIdentityRow>(
      "SELECT id FROM bulk_notifications WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) {
      throw new AppError("Notification not found", 404);
    }
    await qRun("DELETE FROM bulk_notifications WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
