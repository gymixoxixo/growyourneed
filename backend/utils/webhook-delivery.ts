import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import logger from "./logger";

export type WebhookEvent =
  | "student.created"
  | "student.updated"
  | "student.deleted"
  | "invoice.created"
  | "invoice.paid"
  | "invoice.overdue"
  | "announcement.created"
  | "attendance.marked"
  | "grade.recorded"
  | "enrollment.created"
  | "leave.approved"
  | "leave.rejected"
  | "user.created"
  | "assignment.created";

interface WebhookRow {
  id: string;
  url: string;
  secret: string;
  events: string; // JSON string of WebhookEvent[]
  is_active: number;
  school_id: string;
}

function signPayload(secret: string, body: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

/**
 * Dispatch a webhook event to all active webhooks subscribed for the given
 * school and event type. Each delivery is logged to webhook_deliveries.
 * Errors are caught and logged — callers are never interrupted.
 */
export async function dispatchWebhook(
  schoolId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>,
): Promise<void> {
  let hooks: WebhookRow[];
  try {
    hooks = db
      .prepare(
        "SELECT id, url, secret, events, is_active, school_id FROM webhooks WHERE school_id = ? AND is_active = 1",
      )
      .all(schoolId) as WebhookRow[];
  } catch (err) {
    logger.error("webhook dispatch: failed to query webhooks", { err });
    return;
  }

  const subscribed = hooks.filter((h) => {
    try {
      const evts = JSON.parse(h.events) as string[];
      return evts.includes(event) || evts.includes("*");
    } catch {
      return false;
    }
  });

  if (subscribed.length === 0) return;

  const bodyStr = JSON.stringify({
    event,
    data: payload,
    timestamp: new Date().toISOString(),
  });

  await Promise.allSettled(
    subscribed.map((hook) =>
      deliverOne(hook, event, bodyStr, payload, schoolId),
    ),
  );
}

async function deliverOne(
  hook: WebhookRow,
  event: WebhookEvent,
  bodyStr: string,
  payload: Record<string, unknown>,
  schoolId: string,
): Promise<void> {
  const deliveryId = uuidv4();
  const signature = signPayload(hook.secret, bodyStr);

  // Insert pending delivery record first
  db.prepare(
    `INSERT INTO webhook_deliveries (id, webhook_id, event, payload, status, school_id)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
  ).run(deliveryId, hook.id, event, JSON.stringify(payload), schoolId);

  let responseStatus: number | null = null;
  let responseBody: string | null = null;
  let errorMessage: string | null = null;
  let status: "success" | "failed" = "failed";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    const res = await fetch(hook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-EduFlow-Signature": signature,
        "X-EduFlow-Event": event,
        "User-Agent": "EduFlow-Webhooks/1.0",
      },
      body: bodyStr,
      signal: controller.signal,
    });

    clearTimeout(timeout);
    responseStatus = res.status;
    responseBody = (await res.text()).slice(0, 2000); // cap response body
    status = res.ok ? "success" : "failed";
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : String(err);
    logger.warn("webhook delivery failed", {
      hookId: hook.id,
      event,
      error: errorMessage,
    });
  }

  db.prepare(
    `UPDATE webhook_deliveries
     SET status = ?, response_status = ?, response_body = ?, error_message = ?, delivered_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(status, responseStatus, responseBody, errorMessage, deliveryId);
}
