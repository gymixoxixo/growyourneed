import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { bulkNotificationSchema } from "../validations";

const COLS =
  "id, title, message, channel, target_audience, scheduled_at, sent_at, recipient_count, delivered_count, failed_count, status, created_by, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all bulk notifications
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const channel =
      typeof req.query.channel === "string" ? req.query.channel : undefined;
    let sql = `SELECT ${COLS} FROM bulk_notifications WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    if (channel) {
      sql += " AND channel = ?";
      params.push(channel);
    }
    sql += " ORDER BY created_at DESC";
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

// GET single
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS} FROM bulk_notifications WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!row)
      return res
        .status(404)
        .json({ status: "error", message: "Notification not found" });
    res.json({ status: "success", data: row });
  }),
);

// POST create
router.post(
  "/",
  restrictTo("admin"),
  validate(bulkNotificationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, message, channel, target_audience, scheduled_at } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO bulk_notifications (id, title, message, channel, target_audience, scheduled_at, created_by, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      message,
      channel || "email",
      target_audience || "all",
      scheduled_at || null,
      req.user.id,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT update
router.put(
  "/:id",
  restrictTo("admin"),
  validate(bulkNotificationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, message, channel, target_audience, scheduled_at, status } =
      req.body;
    const existing = db
      .prepare(
        "SELECT id FROM bulk_notifications WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id);
    if (!existing)
      return res.status(404).json({ status: "error", message: "Not found" });
    db.prepare(
      `UPDATE bulk_notifications SET title=COALESCE(?,title), message=COALESCE(?,message), channel=COALESCE(?,channel), target_audience=COALESCE(?,target_audience), scheduled_at=COALESCE(?,scheduled_at), status=COALESCE(?,status), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      title,
      message,
      channel,
      target_audience,
      scheduled_at,
      status,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// POST send — simulate sending
router.post(
  "/:id/send",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const notif = db
      .prepare(
        `SELECT ${COLS} FROM bulk_notifications WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | { target_audience: string }
      | undefined;
    if (!notif)
      return res.status(404).json({ status: "error", message: "Not found" });
    // Simulate sending: count recipients
    let recipientCount = 0;
    if (notif.target_audience === "all") {
      const r = db
        .prepare("SELECT COUNT(*) as cnt FROM users WHERE school_id = ?")
        .get(req.user.school_id) as { cnt: number };
      recipientCount = r.cnt;
    } else if (notif.target_audience === "students") {
      const r = db
        .prepare("SELECT COUNT(*) as cnt FROM students WHERE school_id = ?")
        .get(req.user.school_id) as { cnt: number };
      recipientCount = r.cnt;
    } else {
      const r = db
        .prepare(
          "SELECT COUNT(*) as cnt FROM users WHERE school_id = ? AND role = ?",
        )
        .get(
          req.user.school_id,
          notif.target_audience === "teachers" ? "teacher" : "staff",
        ) as { cnt: number };
      recipientCount = r.cnt;
    }
    const delivered = Math.max(
      0,
      recipientCount - Math.floor(Math.random() * 5),
    );
    db.prepare(
      `UPDATE bulk_notifications SET status='sent', recipient_count=?, delivered_count=?, failed_count=?, sent_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      recipientCount,
      delivered,
      recipientCount - delivered,
      req.params.id,
      req.user.school_id,
    );
    res.json({
      status: "success",
      data: { recipient_count: recipientCount, delivered_count: delivered },
    });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        "SELECT id FROM bulk_notifications WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing)
      return res
        .status(404)
        .json({ status: "error", message: "Notification not found" });
    db.prepare(
      "DELETE FROM bulk_notifications WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
