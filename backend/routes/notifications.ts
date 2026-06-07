import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  NotificationItem,
  NotificationRealtimePayload,
  NotificationType,
} from "../../shared/notifications";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import {
  getOwnershipScope,
  isIndividualRole,
  type OwnershipScope,
} from "../utils/ownership";
import {
  createNotificationSchema,
  notificationCreateBodySchema,
  notificationIdParamSchema,
  notificationListSchema,
  notificationReadAllSchema,
} from "../validations";

type NotificationScopeColumn = "individual_account_id" | "school_id";

interface NotificationRow {
  id: string;
  user_id: string | null;
  title: string;
  message: string;
  type: NotificationType;
  read: number | boolean;
  link: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
}

interface NotificationIdentityRow {
  id: string;
}

interface NotificationScope {
  ownership: OwnershipScope;
  scopeColumn: NotificationScopeColumn;
  scopeId: string;
  broadcastRoom: string;
}

const COLS =
  "id, user_id, title, message, type, read, link, school_id, individual_account_id, created_at";

const router = Router();
router.use(protect);

const mapNotificationRow = (row: NotificationRow): NotificationItem => ({
  ...row,
  read: row.read === true || row.read === 1,
});

const getNotificationScope = (req: AuthRequest): NotificationScope => {
  const ownership = getOwnershipScope(req.user);
  const isIndividual = isIndividualRole(req.user.role);
  const scopeId = ownership.scopeId;

  if (!scopeId) {
    throw new AppError("Tenant-scoped notification access required.", 403);
  }

  return {
    ownership,
    scopeColumn: isIndividual ? "individual_account_id" : "school_id",
    scopeId,
    broadcastRoom: isIndividual ? `individual:${scopeId}` : `school:${scopeId}`,
  };
};

const getVisibleNotification = async (
  scope: NotificationScope,
  userId: string,
  notificationId: string,
) =>
  qGet<NotificationIdentityRow>(
    `SELECT id
     FROM notifications
     WHERE id = ?
       AND ${scope.scopeColumn} = ?
       AND (user_id = ? OR user_id IS NULL)`,
    [notificationId, scope.scopeId, userId],
  );

const getScopedNotificationRecipient = async (
  scope: NotificationScope,
  userId: string,
) =>
  qGet<NotificationIdentityRow>(
    `SELECT id
     FROM users
     WHERE id = ? AND ${scope.scopeColumn} = ?`,
    [userId, scope.scopeId],
  );

router.get(
  "/",
  validate(notificationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getNotificationScope(req);
    const rows = await qAll<NotificationRow>(
      `SELECT ${COLS}
       FROM notifications
       WHERE ${scope.scopeColumn} = ? AND (user_id = ? OR user_id IS NULL)
       ORDER BY created_at DESC
       LIMIT 50`,
      [scope.scopeId, req.user.id],
    );

    res.json({ status: "success", data: rows.map(mapNotificationRow) });
  }),
);

router.patch(
  "/:id/read",
  validate(notificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getNotificationScope(req);
    const notification = await getVisibleNotification(
      scope,
      req.user.id,
      req.params.id,
    );

    if (!notification) {
      throw new AppError("Notification not found.", 404);
    }

    await qRun(
      `UPDATE notifications
       SET read = 1
       WHERE id = ?
         AND ${scope.scopeColumn} = ?
         AND (user_id = ? OR user_id IS NULL)`,
      [req.params.id, scope.scopeId, req.user.id],
    );

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.patch(
  "/read-all",
  validate(notificationReadAllSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getNotificationScope(req);
    await qRun(
      `UPDATE notifications
       SET read = 1
       WHERE ${scope.scopeColumn} = ?
         AND (user_id = ? OR user_id IS NULL)`,
      [scope.scopeId, req.user.id],
    );

    res.json({ status: "success", data: { updated: true } });
  }),
);

router.post(
  "/",
  restrictTo("admin", "staff"),
  validate(createNotificationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getNotificationScope(req);
    const { ownership } = scope;
    const {
      title,
      message,
      type = "info",
      user_id: userId,
      link,
    } = notificationCreateBodySchema.parse(req.body);
    const id = uuidv4();

    if (userId) {
      const recipient = await getScopedNotificationRecipient(scope, userId);
      if (!recipient) {
        throw new AppError("Notification recipient not found.", 404);
      }
    }

    await qRun(
      `INSERT INTO notifications (
         id,
         user_id,
         title,
         message,
         type,
         link,
         school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId ?? null,
        title,
        message,
        type,
        link ?? null,
        ownership.schoolId,
        ownership.individualAccountId,
      ],
    );

    const created = await qGet<NotificationRow>(
      `SELECT ${COLS}
       FROM notifications
       WHERE id = ? AND ${scope.scopeColumn} = ?`,
      [id, scope.scopeId],
    );
    if (!created) {
      throw new AppError("Notification could not be loaded.", 500);
    }

    try {
      const { getIO } = await import("../socket");
      const io = getIO();
      const payload: NotificationRealtimePayload = {
        id,
        title,
        message,
        type,
        read: false,
        link: link ?? null,
        created_at: new Date().toISOString(),
      };

      if (userId) {
        io.to(`user:${userId}`).emit("notification", payload);
      } else {
        io.to(scope.broadcastRoom).emit("notification", payload);
      }
    } catch (error) {
      logger.debug("Notification websocket delivery skipped", {
        notificationId: id,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    res.status(201).json({
      status: "success",
      data: mapNotificationRow(created),
    });
  }),
);

router.delete(
  "/:id",
  validate(notificationIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getNotificationScope(req);
    const notification = await getVisibleNotification(
      scope,
      req.user.id,
      req.params.id,
    );

    if (!notification) {
      throw new AppError("Notification not found.", 404);
    }

    await qRun(
      `DELETE FROM notifications
       WHERE id = ?
         AND ${scope.scopeColumn} = ?
         AND (user_id = ? OR user_id IS NULL)`,
      [req.params.id, scope.scopeId, req.user.id],
    );

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
