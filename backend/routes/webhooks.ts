import crypto from "crypto";
import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  webhookCreateSchema,
  webhookParamsSchema,
  webhookUpdateSchema,
} from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

const WEBHOOK_COLUMNS =
  "id, name, url, secret, events, is_active, school_id, created_at, updated_at";

interface WebhookRow {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string;
  is_active: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface DeliveryRow {
  id: string;
  webhook_id: string;
  event: string;
  payload: string;
  status: "success" | "failed" | "pending";
  response_status: number | null;
  response_body: string | null;
  error_message: string | null;
  attempt: number;
  delivered_at: string | null;
  school_id: string;
  created_at: string;
}

function parseWebhook(row: WebhookRow) {
  return {
    ...row,
    is_active: row.is_active === 1,
    events: (() => {
      try {
        return JSON.parse(row.events) as string[];
      } catch {
        return [];
      }
    })(),
  };
}

// GET / — list all webhooks for school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE school_id = ? ORDER BY created_at DESC`,
      )
      .all(req.user.school_id) as WebhookRow[];

    res.json({
      status: "success",
      data: rows.map(parseWebhook),
    });
  }),
);

// POST / — create webhook
router.post(
  "/",
  validate(webhookCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, url, events, is_active } = req.body as {
      name: string;
      url: string;
      events: string[];
      is_active: boolean;
    };

    const existing = db
      .prepare("SELECT id FROM webhooks WHERE url = ? AND school_id = ?")
      .get(url, req.user.school_id);
    if (existing) {
      throw new AppError("A webhook with this URL already exists", 409);
    }

    const id = uuidv4();
    const secret = crypto.randomBytes(32).toString("hex");

    db.prepare(
      `INSERT INTO webhooks (id, name, url, secret, events, is_active, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      url,
      secret,
      JSON.stringify(events),
      is_active ? 1 : 0,
      req.user.school_id,
    );

    const row = db
      .prepare(`SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id) as WebhookRow;

    res.status(201).json({ status: "success", data: parseWebhook(row) });
  }),
);

// GET /:id — single webhook
router.get(
  "/:id",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as WebhookRow | undefined;

    if (!row) throw new AppError("Webhook not found", 404);
    res.json({ status: "success", data: parseWebhook(row) });
  }),
);

// PUT /:id — update webhook
router.put(
  "/:id",
  validate(webhookUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as WebhookRow | undefined;

    if (!existing) throw new AppError("Webhook not found", 404);

    const {
      name = existing.name,
      url = existing.url,
      events,
      is_active,
    } = req.body as {
      name?: string;
      url?: string;
      events?: string[];
      is_active?: boolean;
    };

    // Prevent duplicate URL conflict on update
    if (url !== existing.url) {
      const conflict = db
        .prepare(
          "SELECT id FROM webhooks WHERE url = ? AND school_id = ? AND id != ?",
        )
        .get(url, req.user.school_id, req.params.id);
      if (conflict)
        throw new AppError("Another webhook already uses this URL", 409);
    }

    db.prepare(
      `UPDATE webhooks
       SET name = ?, url = ?, events = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      name,
      url,
      JSON.stringify(events ?? JSON.parse(existing.events)),
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      req.params.id,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as WebhookRow;

    res.json({ status: "success", data: parseWebhook(updated) });
  }),
);

// DELETE /:id — delete webhook + all its deliveries (CASCADE)
router.delete(
  "/:id",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare("SELECT id FROM webhooks WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);

    if (!existing) throw new AppError("Webhook not found", 404);

    db.prepare("DELETE FROM webhooks WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );

    res.json({ status: "success", data: null });
  }),
);

// POST /:id/ping — send a test delivery
router.post(
  "/:id/ping",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as WebhookRow | undefined;

    if (!row) throw new AppError("Webhook not found", 404);
    if (!row.is_active) throw new AppError("Webhook is disabled", 400);

    const { dispatchWebhook } = await import("../utils/webhook-delivery");
    await dispatchWebhook(req.user.school_id, "student.created", {
      id: "test-student",
      name: "Test Student",
      _ping: true,
    });

    res.json({
      status: "success",
      data: { message: "Ping dispatched — check deliveries" },
    });
  }),
);

// GET /:id/deliveries — paginated delivery log for a webhook
router.get(
  "/:id/deliveries",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const exists = db
      .prepare("SELECT id FROM webhooks WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);

    if (!exists) throw new AppError("Webhook not found", 404);

    const page = Math.max(1, parseInt(String(req.query.page ?? "1")));
    const pageSize = 20;
    const offset = (page - 1) * pageSize;

    const rows = db
      .prepare(
        `SELECT id, webhook_id, event, status, response_status, error_message, attempt, delivered_at, created_at
         FROM webhook_deliveries
         WHERE webhook_id = ? AND school_id = ?
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(req.params.id, req.user.school_id, pageSize, offset) as Omit<
      DeliveryRow,
      "payload" | "response_body"
    >[];

    const { total } = db
      .prepare(
        "SELECT COUNT(*) as total FROM webhook_deliveries WHERE webhook_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as { total: number };

    res.json({
      status: "success",
      data: rows,
      meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  }),
);

export default router;
