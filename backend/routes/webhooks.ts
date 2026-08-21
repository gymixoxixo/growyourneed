import crypto from "node:crypto";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  Webhook,
  WebhookDeleteResult,
  WebhookDelivery,
  WebhookEvent,
  WebhookPayloadValue,
  WebhookSubscriptionEvent,
} from "../../shared/webhooks";
import { isWebhookSubscriptionEvent, webhookDeliveryPageSize } from "../../shared/webhooks";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { IdRow, TotalRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { pingWebhook } from "../utils/webhook-delivery";
import {
  webhookCreateSchema,
  webhookDeliveriesQuerySchema,
  webhookListSchema,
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

type WebhookCreateBody = {
  name: string;
  url: string;
  events: WebhookSubscriptionEvent[];
  is_active?: boolean;
};

type WebhookUpdateBody = Partial<WebhookCreateBody>;

interface DeliveryRow {
  id: string;
  webhook_id: string;
  event: WebhookEvent;
  status: "success" | "failed" | "pending";
  response_status: number | null;
  error_message: string | null;
  attempt: number;
  delivered_at: string | null;
  created_at: string;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function getDeleteResult(id: string): WebhookDeleteResult {
  return { id };
}

function parseWebhookEvents(row: WebhookRow): WebhookSubscriptionEvent[] {
  let parsedEvents: WebhookPayloadValue;
  try {
    parsedEvents = JSON.parse(row.events) as WebhookPayloadValue;
  } catch (error) {
    throw new AppError(
      `Webhook ${row.id} has invalid event configuration: ${
        error instanceof Error ? error.message : String(error)
      }`,
      500,
    );
  }

  if (!Array.isArray(parsedEvents)) {
    throw new AppError(`Webhook ${row.id} has invalid event configuration`, 500);
  }

  const events = parsedEvents.filter(
    (event): event is WebhookSubscriptionEvent =>
      typeof event === "string" && isWebhookSubscriptionEvent(event),
  );

  if (events.length !== parsedEvents.length) {
    throw new AppError(`Webhook ${row.id} has unsupported events`, 500);
  }

  return events;
}

function parseWebhook(row: WebhookRow): Webhook {
  return {
    ...row,
    is_active: row.is_active === 1,
    events: parseWebhookEvents(row),
  };
}

function webhookSelectSql(whereClause: string): string {
  return `SELECT ${WEBHOOK_COLUMNS} FROM webhooks WHERE ${whereClause}`;
}

function readWebhook(id: string, schoolId: string): Promise<WebhookRow | undefined> {
  return qGet<WebhookRow>(webhookSelectSql("id = ? AND school_id = ?"), [id, schoolId]);
}

router.get(
  "/",
  validate(webhookListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<WebhookRow>(
      `${webhookSelectSql("school_id = ?")} ORDER BY created_at DESC`,
      [schoolId],
    );

    res.json({
      status: "success",
      data: rows.map(parseWebhook),
    });
  }),
);

router.post(
  "/",
  validate(webhookCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, url, events, is_active } = req.body as WebhookCreateBody;
    const isActive = is_active ?? true;

    const existing = await qGet<IdRow>("SELECT id FROM webhooks WHERE url = ? AND school_id = ?", [
      url,
      schoolId,
    ]);
    if (existing) {
      throw new AppError("A webhook with this URL already exists", 409);
    }

    const id = uuidv4();
    const secret = crypto.randomBytes(32).toString("hex");

    await qRun(
      `INSERT INTO webhooks (id, name, url, secret, events, is_active, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, name, url, secret, JSON.stringify(events), isActive ? 1 : 0, schoolId],
    );

    const row = await readWebhook(id, schoolId);
    if (!row) throw new AppError("Webhook could not be loaded", 500);

    res.status(201).json({ status: "success", data: parseWebhook(row) });
  }),
);

router.get(
  "/:id",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await readWebhook(req.params.id, schoolId);

    if (!row) throw new AppError("Webhook not found", 404);
    res.json({ status: "success", data: parseWebhook(row) });
  }),
);

router.put(
  "/:id",
  validate(webhookUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await readWebhook(req.params.id, schoolId);

    if (!existing) throw new AppError("Webhook not found", 404);

    const {
      name = existing.name,
      url = existing.url,
      events,
      is_active,
    } = req.body as WebhookUpdateBody;

    if (url !== existing.url) {
      const conflict = await qGet<IdRow>(
        "SELECT id FROM webhooks WHERE url = ? AND school_id = ? AND id != ?",
        [url, schoolId, req.params.id],
      );
      if (conflict) {
        throw new AppError("Another webhook already uses this URL", 409);
      }
    }

    await qRun(
      `UPDATE webhooks
       SET name = ?, url = ?, events = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        name,
        url,
        JSON.stringify(events ?? parseWebhookEvents(existing)),
        is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
        req.params.id,
        schoolId,
      ],
    );

    const updated = await readWebhook(req.params.id, schoolId);
    if (!updated) throw new AppError("Webhook not found", 404);

    res.json({ status: "success", data: parseWebhook(updated) });
  }),
);

router.delete(
  "/:id",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<IdRow>("SELECT id FROM webhooks WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    if (!existing) throw new AppError("Webhook not found", 404);

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM webhook_deliveries WHERE webhook_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      await trx.raw("DELETE FROM webhooks WHERE id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
    });

    res.json({ status: "success", data: getDeleteResult(req.params.id) });
  }),
);

router.post(
  "/:id/ping",
  validate(webhookParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await readWebhook(req.params.id, schoolId);

    if (!row) throw new AppError("Webhook not found", 404);
    if (!row.is_active) throw new AppError("Webhook is disabled", 400);

    const result = await pingWebhook(row, {
      userId: req.user.id,
      schoolId,
    });

    res.json({ status: "success", data: result });
  }),
);

router.get(
  "/:id/deliveries",
  validate(webhookDeliveriesQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const exists = await qGet<IdRow>("SELECT id FROM webhooks WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    if (!exists) throw new AppError("Webhook not found", 404);

    const page = Number(req.query.page ?? "1");
    const pageSize = webhookDeliveryPageSize;
    const offset = (page - 1) * pageSize;

    const rows = await qAll<DeliveryRow>(
      `SELECT id, webhook_id, event, status, response_status, error_message, attempt, delivered_at, created_at
         FROM webhook_deliveries
         WHERE webhook_id = ? AND school_id = ?
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
      [req.params.id, schoolId, pageSize, offset],
    );

    const totalRow = await qGet<TotalRow>(
      "SELECT COUNT(*) as total FROM webhook_deliveries WHERE webhook_id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    const total = Number(totalRow?.total ?? 0);

    const deliveries: WebhookDelivery[] = rows;

    res.json({
      status: "success",
      data: deliveries,
      meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  }),
);

export default router;
