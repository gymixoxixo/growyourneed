import { type Response, Router } from "express";
import {
  isPaymentProviderId,
  type PaymentProviderId,
  type PaymentWebhookResponse,
} from "../../../shared/payments";
import config from "../../config";
import {
  getBillingWebhookEvent,
  markWebhookFailed,
  markWebhookProcessed,
  recordWebhookReceipt,
} from "../../services/billing/projection";
import { processStripeWebhookEvent, verifyStripeSignature } from "../../services/billing/webhooks";
import { applyProviderPaymentStatus } from "../../services/payments/ledger";
import { getPayPalAccessToken, getPayPalApiBase } from "../../services/payments/providers";
import { AppError, catchAsync } from "../../utils/error-handler";

interface RawBodyRequest {
  rawBody?: Buffer | string;
}

interface ProviderWebhookEvent {
  id: string;
  type: string;
  resource: Record<string, unknown>;
}

type BillingWebhookRequest = RawBodyRequest & {
  body: unknown;
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string | undefined>;
};

const router = Router();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const asString = (value: unknown) => (typeof value === "string" && value.length > 0 ? value : null);

function readRawPayload(req: RawBodyRequest & { body: unknown }) {
  if (typeof req.rawBody === "string") {
    return req.rawBody;
  }

  if (Buffer.isBuffer(req.rawBody)) {
    return req.rawBody.toString("utf8");
  }

  return JSON.stringify(req.body ?? {});
}

function readProvider(req: { params: Record<string, string | undefined> }): PaymentProviderId {
  const provider = req.params.provider;
  if (!(provider && isPaymentProviderId(provider))) {
    throw new AppError("Payment provider not found.", 404);
  }

  return provider;
}

function readStripeEvent(body: unknown) {
  if (typeof body === "string") {
    return JSON.parse(body) as {
      id: string;
      type: string;
      data?: { object?: Record<string, unknown> };
    };
  }

  return body as { id: string; type: string; data?: { object?: Record<string, unknown> } };
}

async function verifyPayPalWebhook(input: {
  headers: Record<string, string | string[] | undefined>;
  body: unknown;
}) {
  if (!(config.paypalClientId && config.paypalClientSecret && config.paypalWebhookId)) {
    throw new AppError("PayPal webhook verification is not configured.", 503);
  }

  const readHeader = (name: string) => {
    const value = input.headers[name] ?? input.headers[name.toLowerCase()];
    return Array.isArray(value) ? value[0] : value;
  };

  const accessToken = await getPayPalAccessToken();
  const response = await fetch(`${getPayPalApiBase()}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      auth_algo: readHeader("PAYPAL-AUTH-ALGO"),
      cert_url: readHeader("PAYPAL-CERT-URL"),
      transmission_id: readHeader("PAYPAL-TRANSMISSION-ID"),
      transmission_sig: readHeader("PAYPAL-TRANSMISSION-SIG"),
      transmission_time: readHeader("PAYPAL-TRANSMISSION-TIME"),
      webhook_id: config.paypalWebhookId,
      webhook_event: input.body,
    }),
  });
  const payload = (await response.json()) as { verification_status?: string };

  return response.ok && payload.verification_status === "SUCCESS";
}

function readPayPalEvent(body: unknown): ProviderWebhookEvent {
  const payload = typeof body === "string" ? (JSON.parse(body) as unknown) : body;
  if (!isRecord(payload)) {
    throw new AppError("Invalid PayPal webhook payload.", 400);
  }

  const id = asString(payload.id);
  const type = asString(payload.event_type);
  const resource = isRecord(payload.resource) ? payload.resource : {};

  if (!(id && type)) {
    throw new AppError("PayPal webhook id and event_type are required.", 400);
  }

  return { id, type, resource };
}

function readPayPalPaymentTransactionId(resource: Record<string, unknown>) {
  const direct = asString(resource.custom_id);
  if (direct) {
    return direct;
  }

  if (Array.isArray(resource.purchase_units)) {
    for (const unit of resource.purchase_units) {
      if (isRecord(unit)) {
        const customId = asString(unit.custom_id);
        if (customId) {
          return customId;
        }
      }
    }
  }

  return null;
}

function mapPayPalStatus(eventType: string) {
  switch (eventType) {
    case "PAYMENT.CAPTURE.COMPLETED":
      return "completed" as const;
    case "PAYMENT.CAPTURE.REFUNDED":
      return "refunded" as const;
    case "PAYMENT.CAPTURE.DENIED":
    case "PAYMENT.CAPTURE.DECLINED":
      return "failed" as const;
    default:
      return null;
  }
}

function readPayPalAmount(resource: Record<string, unknown>) {
  const amount = resource.amount;
  if (!isRecord(amount)) {
    return null;
  }

  const value = asString(amount.value);
  if (!value) {
    return null;
  }

  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}

async function applyPayPalPaymentStatus(input: {
  event: ProviderWebhookEvent;
  rawPayload: string;
  paymentId: string;
  status: NonNullable<ReturnType<typeof mapPayPalStatus>>;
}) {
  const providerEventResourceId = asString(input.event.resource.id);
  const snapshot = await applyProviderPaymentStatus({
    paymentId: input.paymentId,
    provider: "paypal",
    status: input.status,
    providerPaymentId: input.status === "refunded" ? null : providerEventResourceId,
    providerRefundId: input.status === "refunded" ? providerEventResourceId : null,
    refundAmount: input.status === "refunded" ? readPayPalAmount(input.event.resource) : null,
    providerPayload: input.rawPayload,
  });

  if (!snapshot) {
    throw new AppError("Payment transaction not found for PayPal webhook.", 404);
  }
}

async function processPayPalWebhook(input: {
  event: ProviderWebhookEvent;
  rawPayload: string;
  signature: string | null;
}) {
  const existing = await getBillingWebhookEvent(input.event.id, "paypal");
  if (existing?.processed === 1) {
    return existing;
  }

  await recordWebhookReceipt({
    provider: "paypal",
    providerEventId: input.event.id,
    eventType: input.event.type,
    signature: input.signature,
    payload: input.rawPayload,
  });

  try {
    const paymentId = readPayPalPaymentTransactionId(input.event.resource);
    const status = mapPayPalStatus(input.event.type);
    if (status) {
      if (!paymentId) {
        throw new AppError(
          "PayPal payment transaction reference is required for payment state webhook.",
          400,
        );
      }

      await applyPayPalPaymentStatus({
        event: input.event,
        rawPayload: input.rawPayload,
        paymentId,
        status,
      });
    }

    await markWebhookProcessed(input.event.id, null, null, "paypal");
    return getBillingWebhookEvent(input.event.id, "paypal");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown PayPal webhook failure";
    await markWebhookFailed({
      provider: "paypal",
      providerEventId: input.event.id,
      errorMessage: message,
    });
    throw error;
  }
}

async function processStripeProviderWebhook(input: {
  provider: Exclude<PaymentProviderId, "paypal">;
  rawPayload: string;
  body: unknown;
  headers: Record<string, string | string[] | undefined>;
}): Promise<PaymentWebhookResponse["data"]> {
  if (!config.stripeWebhookSecret) {
    throw new AppError("Stripe webhook secret is not configured.", 503);
  }

  const signatureHeader = input.headers["stripe-signature"];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  if (!signature) {
    throw new AppError("Missing Stripe signature header.", 400);
  }

  const verified = verifyStripeSignature({
    payload: input.rawPayload,
    signatureHeader: signature,
    webhookSecret: config.stripeWebhookSecret,
  });
  if (!verified) {
    throw new AppError("Invalid Stripe webhook signature.", 400);
  }

  const event = readStripeEvent(input.body);
  const result = await processStripeWebhookEvent({
    event,
    rawPayload: input.rawPayload,
    signatureHeader: signature,
  });

  return {
    provider: input.provider,
    provider_event_id: event.id,
    event_type: event.type,
    processed: !result.alreadyProcessed,
  };
}

async function processPayPalProviderWebhook(input: {
  rawPayload: string;
  body: unknown;
  headers: Record<string, string | string[] | undefined>;
}): Promise<PaymentWebhookResponse["data"]> {
  const verified = await verifyPayPalWebhook({ headers: input.headers, body: input.body });
  if (!verified) {
    throw new AppError("Invalid PayPal webhook signature.", 400);
  }

  const event = readPayPalEvent(input.body);
  const signatureHeader = input.headers["paypal-transmission-sig"];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const row = await processPayPalWebhook({
    event,
    rawPayload: input.rawPayload,
    signature: signature ?? null,
  });

  return {
    provider: "paypal",
    provider_event_id: event.id,
    event_type: event.type,
    processed: Boolean(row?.processed),
  };
}

router.post(
  "/:provider",
  catchAsync(async (req: BillingWebhookRequest, res: Response<PaymentWebhookResponse>) => {
    const provider = readProvider(req);
    const rawPayload = readRawPayload(req);
    const data =
      provider === "paypal"
        ? await processPayPalProviderWebhook({
            rawPayload,
            body: req.body,
            headers: req.headers,
          })
        : await processStripeProviderWebhook({
            provider,
            rawPayload,
            body: req.body,
            headers: req.headers,
          });

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
