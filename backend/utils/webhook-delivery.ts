import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import type {
  WebhookEvent,
  WebhookPayload,
  WebhookPayloadValue,
  WebhookPingResult,
  WebhookSubscriptionEvent,
} from "../../shared/webhooks";
import {
  isWebhookSubscriptionEvent,
  resolveWebhookPingEvent,
} from "../../shared/webhooks";
import logger from "./logger";

export interface WebhookDeliveryTarget {
  id: string;
  url: string;
  secret: string;
  events: string;
  is_active: number;
  school_id: string;
}

interface WebhookDeliveryUpdate {
  status: "success" | "failed";
  responseStatus: number | null;
  responseBody: string | null;
  errorMessage: string | null;
}

function signPayload(secret: string, body: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

function parseSubscriptionEvents(
  rawEvents: string,
  webhookId: string,
): WebhookSubscriptionEvent[] {
  try {
    const parsedEvents = JSON.parse(rawEvents) as WebhookPayloadValue;
    if (!Array.isArray(parsedEvents)) {
      logger.warn("webhook delivery: subscription events are not an array", {
        webhookId,
      });
      return [];
    }

    return parsedEvents.filter(
      (event): event is WebhookSubscriptionEvent =>
        typeof event === "string" && isWebhookSubscriptionEvent(event),
    );
  } catch (error) {
    logger.warn("webhook delivery: failed to parse subscription events", {
      webhookId,
      error: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
}

function buildWebhookBody(
  event: WebhookEvent,
  payload: WebhookPayload,
): string {
  return JSON.stringify({
    event,
    data: payload,
    timestamp: new Date().toISOString(),
  });
}

async function sendWebhookRequest(
  hook: WebhookDeliveryTarget,
  event: WebhookEvent,
  body: string,
): Promise<WebhookDeliveryUpdate> {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 10_000);

    const response = await fetch(hook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-EduFlow-Signature": signPayload(hook.secret, body),
        "X-EduFlow-Event": event,
        "User-Agent": "EduFlow-Webhooks/1.0",
      },
      body,
      signal: controller.signal,
    });

    return {
      status: response.ok ? "success" : "failed",
      responseStatus: response.status,
      responseBody: (await response.text()).slice(0, 2000),
      errorMessage: null,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.warn("webhook delivery failed", {
      hookId: hook.id,
      event,
      error: errorMessage,
    });
    return {
      status: "failed",
      responseStatus: null,
      responseBody: null,
      errorMessage,
    };
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

export async function deliverWebhookToHook(
  hook: WebhookDeliveryTarget,
  event: WebhookEvent,
  payload: WebhookPayload,
): Promise<WebhookPingResult> {
  const deliveryId = uuidv4();
  const body = buildWebhookBody(event, payload);

  db.prepare(
    `INSERT INTO webhook_deliveries (id, webhook_id, event, payload, status, school_id)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
  ).run(deliveryId, hook.id, event, JSON.stringify(payload), hook.school_id);

  const result = await sendWebhookRequest(hook, event, body);

  db.prepare(
    `UPDATE webhook_deliveries
     SET status = ?, response_status = ?, response_body = ?, error_message = ?, delivered_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(
    result.status,
    result.responseStatus,
    result.responseBody,
    result.errorMessage,
    deliveryId,
  );

  return {
    webhook_id: hook.id,
    event,
    delivery_id: deliveryId,
    status: result.status,
    response_status: result.responseStatus,
    error_message: result.errorMessage,
  };
}

export async function dispatchWebhook(
  schoolId: string,
  event: WebhookEvent,
  payload: WebhookPayload,
): Promise<void> {
  let hooks: WebhookDeliveryTarget[];
  try {
    hooks = db
      .prepare(
        "SELECT id, url, secret, events, is_active, school_id FROM webhooks WHERE school_id = ? AND is_active = 1",
      )
      .all(schoolId) as WebhookDeliveryTarget[];
  } catch (error) {
    logger.error("webhook dispatch: failed to query webhooks", { error });
    return;
  }

  const subscribed = hooks.filter((hook) => {
    const events = parseSubscriptionEvents(hook.events, hook.id);
    return events.includes(event) || events.includes("*");
  });

  await Promise.allSettled(
    subscribed.map((hook) => deliverWebhookToHook(hook, event, payload)),
  );
}

export async function pingWebhook(
  hook: WebhookDeliveryTarget,
  actor: { userId: string; schoolId: string },
): Promise<WebhookPingResult> {
  const events = parseSubscriptionEvents(hook.events, hook.id);
  const event = resolveWebhookPingEvent(events);

  return deliverWebhookToHook(hook, event, {
    id: `test-${hook.id}`,
    webhook_id: hook.id,
    ping: true,
    triggered_by: actor.userId,
    school_id: actor.schoolId,
  });
}
