import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it, vi } from "vitest";
import config from "../backend/config";
import db from "../backend/db";
import adminPaymentsRouter from "../backend/routes/admin/payments";
import billingWebhooksRouter from "../backend/routes/billing/webhooks";
import providerBillingRouter from "../backend/routes/provider/billing";
import { processStripeWebhookEvent } from "../backend/services/billing/webhooks";
import { refundProviderPayment } from "../backend/services/payments/providers";
import type { PaymentProviderId } from "../shared/payments";
import { buildApp, cleanTable, cleanupUser, createTestUser } from "./helpers";

const originalFetch = global.fetch;
const originalPaymentConfig = {
  stripeSecretKey: config.stripeSecretKey,
  stripePublishableKey: config.stripePublishableKey,
  stripeAchEnabled: config.stripeAchEnabled,
  paypalClientId: config.paypalClientId,
  paypalClientSecret: config.paypalClientSecret,
  paypalWebhookId: config.paypalWebhookId,
  paypalEnvironment: config.paypalEnvironment,
};

const createdSchoolIds = new Set<string>();
const createdUserIds = new Set<string>();

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function readFetchBody(init: FetchInit) {
  if (typeof init?.body !== "string") {
    throw new Error("Expected a string fetch body");
  }
  return init.body;
}

function restorePaymentConfig() {
  config.stripeSecretKey = originalPaymentConfig.stripeSecretKey;
  config.stripePublishableKey = originalPaymentConfig.stripePublishableKey;
  config.stripeAchEnabled = originalPaymentConfig.stripeAchEnabled;
  config.paypalClientId = originalPaymentConfig.paypalClientId;
  config.paypalClientSecret = originalPaymentConfig.paypalClientSecret;
  config.paypalWebhookId = originalPaymentConfig.paypalWebhookId;
  config.paypalEnvironment = originalPaymentConfig.paypalEnvironment;
}

function configureAllProviders() {
  config.stripeSecretKey = "sk_test_payment_refunds";
  config.stripePublishableKey = "pk_test_payment_refunds";
  config.stripeAchEnabled = true;
  config.paypalClientId = "paypal-refund-client";
  config.paypalClientSecret = "paypal-refund-secret";
  config.paypalEnvironment = "sandbox";
}

function createSchoolFixture(label: string) {
  const suffix = uuidv4().slice(0, 8);
  const schoolId = `payment-refunds-${label}-${suffix}`;
  const studentId = uuidv4();
  const invoiceId = uuidv4();
  const admin = createTestUser({
    role: "admin",
    school_id: schoolId,
    email: `admin-${label}-${suffix}@payment-refunds.test`,
  });

  createdSchoolIds.add(schoolId);
  createdUserIds.add(admin.id);

  db.prepare(
    `INSERT INTO students (id, name, email, grade, status, school_id)
     VALUES (?, ?, ?, 'Grade 1', 'active', ?)`,
  ).run(studentId, `Refund Student ${label}`, `${studentId}@payment-refunds.test`, schoolId);

  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id
     ) VALUES (?, ?, 'sent', ?, 100, 'paid', '2027-06-01', ?)`,
  ).run(invoiceId, `INV-${suffix}`, studentId, schoolId);

  return {
    schoolId,
    studentId,
    invoiceId,
    adminToken: admin.token,
  };
}

function createProviderUser(label: string) {
  const provider = createTestUser({
    role: "provider",
    school_id: null,
    is_super_admin: 1,
    email: `provider-${label}-${uuidv4().slice(0, 8)}@payment-refunds.test`,
  });
  createdUserIds.add(provider.id);
  return provider;
}

function insertCompletedPayment(input: {
  invoiceId: string;
  studentId: string;
  schoolId: string;
  provider: PaymentProviderId | null;
  providerPaymentId: string | null;
  method?: "card" | "ach" | "cash";
}) {
  const paymentId = uuidv4();
  db.prepare(
    `INSERT INTO payment_transactions (
       id, invoice_id, student_id, amount, currency, method, status,
       gateway_ref, provider, provider_payment_id, processed_at, is_autopay, school_id
     ) VALUES (?, ?, ?, 100, 'USD', ?, 'completed', ?, ?, ?, CURRENT_TIMESTAMP, 0, ?)`,
  ).run(
    paymentId,
    input.invoiceId,
    input.studentId,
    input.method ?? "card",
    input.providerPaymentId,
    input.provider,
    input.providerPaymentId,
    input.schoolId,
  );
  return paymentId;
}

function installStripeRefundFetch(refundId: string) {
  const bodies: URLSearchParams[] = [];
  const fetchMock = vi.fn(async (_input: FetchInput, init: FetchInit) => {
    bodies.push(new URLSearchParams(readFetchBody(init)));
    return jsonResponse({ id: refundId, status: "succeeded" });
  });
  global.fetch = fetchMock as typeof fetch;
  return { fetchMock, bodies };
}

function getPaymentRefundRow(paymentId: string) {
  return db
    .prepare(
      `SELECT status, refund_amount, refund_reason, refund_provider_id, refund_payload, refunded_at
       , provider_payment_id
       FROM payment_transactions
       WHERE id = ?`,
    )
    .get(paymentId) as
    | {
        status: string;
        refund_amount: number;
        refund_reason: string | null;
        refund_provider_id: string | null;
        refund_payload: string | null;
        refunded_at: string | null;
        provider_payment_id: string | null;
      }
    | undefined;
}

function getWebhookReceiptCount(provider: PaymentProviderId, providerEventId: string) {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM billing_webhook_events
       WHERE provider = ? AND provider_event_id = ?`,
    )
    .get(provider, providerEventId) as { count: number } | undefined;
  return row?.count ?? 0;
}

describe("payment refunds", () => {
  afterEach(() => {
    for (const schoolId of createdSchoolIds) {
      cleanTable("payment_transactions", schoolId);
      cleanTable("invoices", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    createdSchoolIds.clear();

    for (const userId of createdUserIds) {
      cleanupUser(userId);
    }
    createdUserIds.clear();

    db.prepare("DELETE FROM billing_webhook_events WHERE provider_event_id LIKE ?").run(
      "evt_payment_refunds_%",
    );

    restorePaymentConfig();
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("refunds Stripe ACH payments through the Stripe refund adapter with provider metadata", async () => {
    configureAllProviders();
    const { fetchMock, bodies } = installStripeRefundFetch("re_ach_refund");

    const receipt = await refundProviderPayment({
      provider: "stripe_ach",
      paymentId: "payment-ach-1",
      providerPaymentId: "pi_ach_1",
      amount: 42.5,
      currency: "usd",
      reason: "Duplicate ACH debit",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("https://api.stripe.com/v1/refunds");
    expect(bodies[0]?.get("payment_intent")).toBe("pi_ach_1");
    expect(bodies[0]?.get("amount")).toBe("4250");
    expect(bodies[0]?.get("metadata[payment_transaction_id]")).toBe("payment-ach-1");
    expect(bodies[0]?.get("metadata[payment_provider]")).toBe("stripe_ach");
    expect(bodies[0]?.get("metadata[refund_reason]")).toBe("Duplicate ACH debit");
    expect(receipt).toEqual(
      expect.objectContaining({
        provider: "stripe_ach",
        payment_id: "payment-ach-1",
        provider_payment_id: "pi_ach_1",
        provider_refund_id: "re_ach_refund",
        amount: 42.5,
        currency: "USD",
        status: "refunded",
      }),
    );
  });

  it("refunds PayPal captures through OAuth and the capture refund API", async () => {
    configureAllProviders();
    const refundBodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn(async (input: FetchInput, init: FetchInit) => {
      const url = String(input);
      if (url.endsWith("/v1/oauth2/token")) {
        expect(readFetchBody(init)).toBe("grant_type=client_credentials");
        return jsonResponse({ access_token: "paypal-access-token" });
      }

      expect(url).toBe("https://api-m.sandbox.paypal.com/v2/payments/captures/CAPTURE-123/refund");
      refundBodies.push(JSON.parse(readFetchBody(init)) as Record<string, unknown>);
      return jsonResponse({ id: "PAYPAL-REFUND-123", status: "COMPLETED" });
    });
    global.fetch = fetchMock as typeof fetch;

    const receipt = await refundProviderPayment({
      provider: "paypal",
      paymentId: "payment-paypal-1",
      providerPaymentId: "CAPTURE-123",
      amount: 88.25,
      currency: "usd",
      reason: "Family requested refund",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(refundBodies[0]).toEqual({
      amount: {
        currency_code: "USD",
        value: "88.25",
      },
      note_to_payer: "Family requested refund",
    });
    expect(receipt).toEqual(
      expect.objectContaining({
        provider: "paypal",
        payment_id: "payment-paypal-1",
        provider_payment_id: "CAPTURE-123",
        provider_refund_id: "PAYPAL-REFUND-123",
        amount: 88.25,
        currency: "USD",
        status: "refunded",
      }),
    );
  });

  it("refunds a provider-backed admin payment and stores the provider refund reference", async () => {
    configureAllProviders();
    const fixture = createSchoolFixture("admin");
    const paymentId = insertCompletedPayment({
      ...fixture,
      provider: "stripe",
      providerPaymentId: "pi_admin_refund",
    });
    const app = buildApp({ path: "/api/admin/payments", router: adminPaymentsRouter });
    const { fetchMock, bodies } = installStripeRefundFetch("re_admin_refund");

    const res = await request(app)
      .patch(`/api/admin/payments/${paymentId}/refund`)
      .set("Authorization", `Bearer ${fixture.adminToken}`)
      .send({ reason: "Duplicate card charge" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: paymentId,
        status: "refunded",
        refund_amount: 100,
        refund_reason: "Duplicate card charge",
        refund_provider_id: "re_admin_refund",
        refunded_at: expect.any(String),
      }),
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(bodies[0]?.get("payment_intent")).toBe("pi_admin_refund");
    expect(bodies[0]?.get("amount")).toBe("10000");
    expect(bodies[0]?.get("metadata[payment_provider]")).toBe("stripe");

    const row = getPaymentRefundRow(paymentId);
    expect(row).toEqual(
      expect.objectContaining({
        status: "refunded",
        refund_amount: 100,
        refund_reason: "Duplicate card charge",
        refund_provider_id: "re_admin_refund",
      }),
    );
    expect(row?.refund_payload).toContain("re_admin_refund");
  });

  it("refunds provider-backed payments from provider billing for super admins", async () => {
    configureAllProviders();
    const provider = createProviderUser("billing");
    const fixture = createSchoolFixture("provider");
    const paymentId = insertCompletedPayment({
      ...fixture,
      provider: "stripe",
      providerPaymentId: "pi_provider_refund",
    });
    const app = buildApp({ path: "/api/provider/billing", router: providerBillingRouter });
    const { fetchMock } = installStripeRefundFetch("re_provider_refund");

    const res = await request(app)
      .patch(`/api/provider/billing/payments/${paymentId}/refund`)
      .set("Authorization", `Bearer ${provider.token}`)
      .send({ reason: "Provider reconciliation adjustment" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: paymentId,
        provider: "stripe",
        status: "refunded",
        refund_amount: 100,
        refund_reason: "Provider reconciliation adjustment",
        refund_provider_id: "re_provider_refund",
      }),
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects provider billing refunds for offline payments before calling a provider", async () => {
    configureAllProviders();
    const provider = createProviderUser("offline");
    const fixture = createSchoolFixture("offline");
    const paymentId = insertCompletedPayment({
      ...fixture,
      provider: null,
      providerPaymentId: null,
      method: "cash",
    });
    const app = buildApp({ path: "/api/provider/billing", router: providerBillingRouter });
    const fetchMock = vi.fn(async () => jsonResponse({ id: "unused" }));
    global.fetch = fetchMock as typeof fetch;

    const res = await request(app)
      .patch(`/api/provider/billing/payments/${paymentId}/refund`)
      .set("Authorization", `Bearer ${provider.token}`)
      .send({ reason: "Offline refund must stay with school admin" });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain("Only provider-backed payments");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("marks Stripe refund webhooks idempotently for payment transactions", async () => {
    configureAllProviders();
    const fixture = createSchoolFixture("stripe-webhook");
    const paymentId = insertCompletedPayment({
      ...fixture,
      provider: "stripe",
      providerPaymentId: "pi_stripe_webhook_refund",
    });
    const eventId = `evt_payment_refunds_stripe_${uuidv4()}`;
    const event = {
      id: eventId,
      type: "charge.refunded",
      data: {
        object: {
          id: "ch_stripe_webhook_refund",
          payment_intent: "pi_stripe_webhook_refund",
          amount_refunded: 10000,
          metadata: {
            payment_transaction_id: paymentId,
            payment_provider: "stripe",
          },
          refunds: {
            data: [{ id: "re_stripe_webhook_refund" }],
          },
        },
      },
    };
    const rawPayload = JSON.stringify(event);

    const first = await processStripeWebhookEvent({
      event,
      rawPayload,
      signatureHeader: "test-signature",
    });
    const second = await processStripeWebhookEvent({
      event,
      rawPayload,
      signatureHeader: "test-signature",
    });

    expect(first.alreadyProcessed).toBe(false);
    expect(second.alreadyProcessed).toBe(true);
    expect(getWebhookReceiptCount("stripe", eventId)).toBe(1);
    expect(getPaymentRefundRow(paymentId)).toEqual(
      expect.objectContaining({
        status: "refunded",
        refund_amount: 100,
        refund_provider_id: "re_stripe_webhook_refund",
        provider_payment_id: "pi_stripe_webhook_refund",
      }),
    );
  });

  it("marks PayPal refund webhooks idempotently through the provider webhook route", async () => {
    configureAllProviders();
    config.paypalWebhookId = "paypal-webhook-id";
    const fixture = createSchoolFixture("paypal-webhook");
    const paymentId = insertCompletedPayment({
      ...fixture,
      provider: "paypal",
      providerPaymentId: "CAPTURE-WEBHOOK-1",
    });
    const app = buildApp({ path: "/api/billing/webhooks", router: billingWebhooksRouter });
    const verificationBodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn(async (input: FetchInput, init: FetchInit) => {
      const url = String(input);
      if (url.endsWith("/v1/oauth2/token")) {
        return jsonResponse({ access_token: "paypal-webhook-token" });
      }

      expect(url).toBe(
        "https://api-m.sandbox.paypal.com/v1/notifications/verify-webhook-signature",
      );
      verificationBodies.push(JSON.parse(readFetchBody(init)) as Record<string, unknown>);
      return jsonResponse({ verification_status: "SUCCESS" });
    });
    global.fetch = fetchMock as typeof fetch;
    const eventId = `evt_payment_refunds_paypal_${uuidv4()}`;
    const event = {
      id: eventId,
      event_type: "PAYMENT.CAPTURE.REFUNDED",
      resource: {
        id: "PAYPAL-WEBHOOK-REFUND-1",
        custom_id: paymentId,
        amount: {
          currency_code: "USD",
          value: "100.00",
        },
      },
    };

    const first = await request(app)
      .post("/api/billing/webhooks/paypal")
      .set("PAYPAL-AUTH-ALGO", "SHA256")
      .set("PAYPAL-CERT-URL", "https://api-m.sandbox.paypal.com/cert")
      .set("PAYPAL-TRANSMISSION-ID", "paypal-transmission-1")
      .set("PAYPAL-TRANSMISSION-SIG", "paypal-signature-1")
      .set("PAYPAL-TRANSMISSION-TIME", "2026-06-08T00:00:00Z")
      .send(event);

    const second = await request(app)
      .post("/api/billing/webhooks/paypal")
      .set("PAYPAL-AUTH-ALGO", "SHA256")
      .set("PAYPAL-CERT-URL", "https://api-m.sandbox.paypal.com/cert")
      .set("PAYPAL-TRANSMISSION-ID", "paypal-transmission-2")
      .set("PAYPAL-TRANSMISSION-SIG", "paypal-signature-2")
      .set("PAYPAL-TRANSMISSION-TIME", "2026-06-08T00:00:01Z")
      .send(event);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.data).toEqual(
      expect.objectContaining({
        provider: "paypal",
        provider_event_id: eventId,
        event_type: "PAYMENT.CAPTURE.REFUNDED",
        processed: true,
      }),
    );
    expect(getWebhookReceiptCount("paypal", eventId)).toBe(1);
    expect(verificationBodies).toHaveLength(2);
    expect(getPaymentRefundRow(paymentId)).toEqual(
      expect.objectContaining({
        status: "refunded",
        refund_amount: 100,
        refund_provider_id: "PAYPAL-WEBHOOK-REFUND-1",
        provider_payment_id: "CAPTURE-WEBHOOK-1",
      }),
    );
  });
});
