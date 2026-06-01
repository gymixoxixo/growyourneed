import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { qAll, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { getOwnershipScope, isIndividualRole } from "../utils/ownership";

const COLS =
  "id, user_id, title, message, type, read, link, school_id, created_at";

const createNotificationSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200),
    message: z.string().min(1).max(2000),
    type: z.enum(["info", "warning", "success", "error"]).default("info"),
    user_id: z.string().uuid().optional(),
    link: z.string().max(500).optional(),
  }),
});

const router = Router();
router.use(protect);

const getNotificationScope = (req: AuthRequest) => {
  const ownership = getOwnershipScope(req.user);
  const isIndividual = isIndividualRole(req.user.role);
  return {
    ownership,
    scopeColumn: isIndividual ? "individual_account_id" : "school_id",
  };
};

// Get notifications for the current user (personal + school-wide)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getNotificationScope(req);
    const data = await qAll(
      `SELECT ${COLS} FROM notifications 
     WHERE ${scopeColumn} = ? AND (user_id = ? OR user_id IS NULL) 
     ORDER BY created_at DESC LIMIT 50`,
      [ownership.scopeId, req.user.id],
    );
    res.json({ status: "success", data });
  }),
);

// Mark a single notification as read
router.patch(
  "/:id/read",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getNotificationScope(req);
    await qRun(
      `UPDATE notifications SET read = 1 WHERE id = ? AND ${scopeColumn} = ?`,
      [req.params.id, ownership.scopeId],
    );
    res.json({ status: "success" });
  }),
);

// Mark all notifications as read for current user
router.patch(
  "/read-all",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getNotificationScope(req);
    await qRun(
      `UPDATE notifications SET read = 1 WHERE ${scopeColumn} = ? AND (user_id = ? OR user_id IS NULL)`,
      [ownership.scopeId, req.user.id],
    );
    res.json({ status: "success" });
  }),
);

// Create a notification (admin/staff only)
router.post(
  "/",
  restrictTo("admin", "staff"),
  validate(createNotificationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership } = getNotificationScope(req);
    const { title, message, type, user_id, link } = req.body;
    const id = uuidv4();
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
        user_id || null,
        title,
        message,
        type || "info",
        link || null,
        ownership.schoolId,
        ownership.individualAccountId,
      ],
    );
    // Broadcast via Socket.IO — school-wide if no user_id, else targeted
    try {
      const { getIO } = await import("../socket");
      const io = getIO();
      const payload = {
        id,
        title,
        message,
        type: type || "info",
        read: false,
        link: link || null,
        created_at: new Date().toISOString(),
      };
      if (user_id) {
        io.to(`user:${user_id}`).emit("notification", payload);
      } else {
        io.to(`school:${ownership.scopeId}`).emit("notification", payload);
      }
    } catch {
      // Socket.IO may not be initialized in tests — silently skip
    }
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// Delete a notification
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getNotificationScope(req);
    await qRun(`DELETE FROM notifications WHERE id = ? AND ${scopeColumn} = ?`, [
      req.params.id,
      ownership.scopeId,
    ]);
    res.json({ status: "success" });
  }),
);

export default router;
