import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it, vi } from "vitest";
import config from "../backend/config";
import db from "../backend/db";
import billingWebhooksRouter from "../backend/routes/billing/webhooks";
import { buildApp } from "./helpers";

const originalFetch = global.fetch;
const originalPaymentConfig = {
  paypalClientId: config.paypalClientId,
  paypalClientSecret: config.paypalClientSecret,
  paypalWebhookId: config.paypalWebhookId,
  paypalEnvironment: config.paypalEnvironment,
};

const createdSchoolIds = new Set<string>();

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

interface BillingWebhookEventRow {
  processed: number;
  error_message: string | null;
}

interface PaymentRow {
  status: string;
  provider_payment_id: string | null;
  gateway_ref: string | null;
  processed_at: string | null;
}

interface InvoiceRow {
  status: string;
}

function configurePayPalWebhook() {
  config.paypalClientId = "paypal-webhook-guard-client";
  config.paypalClientSecret = "paypal-webhook-guard-secret";
  config.paypalWebhookId = "paypal-webhook-guard-id";
  config.paypalEnvironment = "sandbox";
}

function restorePayPalWebhookConfig() {
  config.paypalClientId = originalPaymentConfig.paypalClientId;
  config.paypalClientSecret = originalPaymentConfig.paypalClientSecret;
  config.paypalWebhookId = originalPaymentConfig.paypalWebhookId;
  config.paypalEnvironment = originalPaymentConfig.paypalEnvironment;
}

function jsonResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function installPayPalVerificationFetch() {
  const verificationBodies: Array<Record<string, unknown>> = [];
  const fetchMock = vi.fn(async (input: FetchInput, init: FetchInit) => {
    const url = String(input);
    if (url.endsWith("/v1/oauth2/token")) {
      return jsonResponse({ access_token: "paypal-webhook-guard-token" });
    }

    if (typeof init?.body !== "string") {
      throw new Error("Expected PayPal verification body");
    }
    verificationBodies.push(JSON.parse(init.body) as Record<string, unknown>);
    return jsonResponse({ verification_status: "SUCCESS" });
  });
  global.fetch = fetchMock as typeof fetch;
  return { fetchMock, verificationBodies };
}

function readWebhookEvent(providerEventId: string) {
  return db
    .prepare(
      `SELECT processed, error_message
       FROM billing_webhook_events
       WHERE provider = 'paypal' AND provider_event_id = ?`,
    )
    .get(providerEventId) as BillingWebhookEventRow | undefined;
}

function readPayment(paymentId: string) {
  return db
    .prepare(
      `SELECT status, provider_payment_id, gateway_ref, processed_at
       FROM payment_transactions
       WHERE id = ?`,
    )
    .get(paymentId) as PaymentRow | undefined;
}

function readInvoice(invoiceId: string) {
  return db
    .prepare(
      `SELECT status
       FROM invoices
       WHERE id = ?`,
    )
    .get(invoiceId) as InvoiceRow | undefined;
}

function insertSchool(schoolId: string, label: string) {
  db.prepare(
    `INSERT INTO schools (
       id, name, slug, tenant_type, plan, status,
       max_students, max_teachers, admin_email, timezone, country
     ) VALUES (?, ?, ?, 'school', 'enterprise', 'active', 1000, 100, ?, 'UTC', 'US')`,
  ).run(
    schoolId,
    `PayPal Webhook Guard ${label}`,
    schoolId,
    `${schoolId}@paypal-webhook-guard.test`,
  );
}

function createPayPalPaymentFixture(label: string) {
  const suffix = uuidv4().slice(0, 8);
  const schoolId = `paypal-webhook-guard-${label}-${suffix}`;
  const studentId = uuidv4();
  const invoiceId = uuidv4();
  const paymentId = uuidv4();
  const orderId = `PAYPAL-ORDER-${label.toUpperCase()}-${suffix}`;

  createdSchoolIds.add(schoolId);
  insertSchool(schoolId, label);

  db.prepare(
    `INSERT INTO students (id, name, email, grade, status, school_id)
     VALUES (?, ?, ?, 'Grade 1', 'active', ?)`,
  ).run(studentId, `PayPal Student ${label}`, `${studentId}@paypal-webhook-guard.test`, schoolId);

  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id
     ) VALUES (?, ?, 'sent', ?, 100, 'pending', '2027-06-01', ?)`,
  ).run(invoiceId, `PAYPAL-${suffix}`, studentId, schoolId);

  db.prepare(
    `INSERT INTO payment_transactions (
       id, invoice_id, student_id, amount, currency, method, status,
       gateway_ref, provider, provider_payment_id, processed_at, is_autopay, school_id
     ) VALUES (?, ?, ?, 100, 'USD', 'card', 'pending', ?, 'paypal', ?, NULL, 0, ?)`,
  ).run(paymentId, invoiceId, studentId, orderId, orderId, schoolId);

  return { invoiceId, orderId, paymentId, schoolId };
}

function buildPayPalOrderApprovedEvent(input: {
  eventId: string;
  paymentId: string;
  orderId: string;
}) {
  return {
    id: input.eventId,
    event_type: "CHECKOUT.ORDER.APPROVED",
    resource: {
      id: input.orderId,
      custom_id: input.paymentId,
    },
  };
}

function buildPayPalCaptureEvent(input: {
  eventId: string;
  paymentId?: string;
  resourceId?: string;
}) {
  return {
    id: input.eventId,
    event_type: "PAYMENT.CAPTURE.COMPLETED",
    resource: {
      id: input.resourceId ?? "PAYPAL-CAPTURE-GUARD",
      ...(input.paymentId ? { custom_id: input.paymentId } : {}),
    },
  };
}

async function postPayPalWebhook(event: Record<string, unknown>) {
  const app = buildApp({ path: "/api/billing/webhooks", router: billingWebhooksRouter });
  return request(app)
    .post("/api/billing/webhooks/paypal")
    .set("PAYPAL-AUTH-ALGO", "SHA256")
    .set("PAYPAL-CERT-URL", "https://api-m.sandbox.paypal.com/cert")
    .set("PAYPAL-TRANSMISSION-ID", uuidv4())
    .set("PAYPAL-TRANSMISSION-SIG", "paypal-webhook-guard-signature")
    .set("PAYPAL-TRANSMISSION-TIME", "2026-06-08T00:00:00Z")
    .send(event);
}

function cleanPayPalWebhookGuardEvents() {
  db.prepare("DELETE FROM billing_webhook_events WHERE provider_event_id LIKE ?").run(
    "evt_paypal_guard_%",
  );
}

function cleanPayPalWebhookGuardFixtures() {
  for (const schoolId of createdSchoolIds) {
    db.prepare("DELETE FROM payment_transactions WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM invoices WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
  }
  createdSchoolIds.clear();
}

function resetPayPalWebhookGuardFixtures() {
  cleanPayPalWebhookGuardEvents();
  cleanPayPalWebhookGuardFixtures();
  restorePayPalWebhookConfig();
  global.fetch = originalFetch;
  vi.restoreAllMocks();
}

async function expectMissingPayPalPaymentReferenceFails() {
  configurePayPalWebhook();
  const { verificationBodies } = installPayPalVerificationFetch();
  const eventId = `evt_paypal_guard_missing_${uuidv4()}`;

  const res = await postPayPalWebhook(buildPayPalCaptureEvent({ eventId }));

  expect(res.status).toBe(400);
  expect(res.body.message).toContain("PayPal payment transaction reference is required");
  expect(verificationBodies).toHaveLength(1);
  expect(readWebhookEvent(eventId)).toEqual({
    processed: 0,
    error_message: "PayPal payment transaction reference is required for payment state webhook.",
  });
}

async function expectUnknownPayPalPaymentReferenceFails() {
  configurePayPalWebhook();
  installPayPalVerificationFetch();
  const eventId = `evt_paypal_guard_unknown_${uuidv4()}`;
  const unknownPaymentId = uuidv4();

  const res = await postPayPalWebhook(
    buildPayPalCaptureEvent({ eventId, paymentId: unknownPaymentId }),
  );

  expect(res.status).toBe(404);
  expect(res.body.message).toContain("Payment transaction not found for PayPal webhook");
  expect(readWebhookEvent(eventId)).toEqual({
    processed: 0,
    error_message: "Payment transaction not found for PayPal webhook.",
  });
}

async function expectNonPaymentPayPalWebhookRecordsWithoutPaymentReference() {
  configurePayPalWebhook();
  installPayPalVerificationFetch();
  const eventId = `evt_paypal_guard_nonpayment_${uuidv4()}`;

  const res = await postPayPalWebhook({
    id: eventId,
    event_type: "BILLING.SUBSCRIPTION.CREATED",
    resource: {
      id: "PAYPAL-SUBSCRIPTION-GUARD",
    },
  });

  expect(res.status).toBe(200);
  expect(res.body.data).toEqual(
    expect.objectContaining({
      provider: "paypal",
      provider_event_id: eventId,
      processed: true,
    }),
  );
  expect(readWebhookEvent(eventId)).toEqual({ processed: 1, error_message: null });
}

async function expectPayPalOrderApprovalDoesNotCompletePayment() {
  configurePayPalWebhook();
  installPayPalVerificationFetch();
  const fixture = createPayPalPaymentFixture("approved");
  const eventId = `evt_paypal_guard_approved_${uuidv4()}`;

  const res = await postPayPalWebhook(
    buildPayPalOrderApprovedEvent({
      eventId,
      paymentId: fixture.paymentId,
      orderId: fixture.orderId,
    }),
  );

  expect(res.status).toBe(200);
  expect(readWebhookEvent(eventId)).toEqual({ processed: 1, error_message: null });
  expect(readPayment(fixture.paymentId)).toEqual({
    status: "pending",
    provider_payment_id: fixture.orderId,
    gateway_ref: fixture.orderId,
    processed_at: null,
  });
  expect(readInvoice(fixture.invoiceId)).toEqual({ status: "pending" });
}

async function expectPayPalCaptureCompletesPaymentAndInvoice() {
  configurePayPalWebhook();
  installPayPalVerificationFetch();
  const fixture = createPayPalPaymentFixture("captured");
  const eventId = `evt_paypal_guard_captured_${uuidv4()}`;
  const captureId = `PAYPAL-CAPTURE-${uuidv4()}`;

  const res = await postPayPalWebhook(
    buildPayPalCaptureEvent({
      eventId,
      paymentId: fixture.paymentId,
      resourceId: captureId,
    }),
  );

  expect(res.status).toBe(200);
  expect(readWebhookEvent(eventId)).toEqual({ processed: 1, error_message: null });
  expect(readPayment(fixture.paymentId)).toMatchObject({
    status: "completed",
    provider_payment_id: captureId,
    gateway_ref: captureId,
  });
  expect(readPayment(fixture.paymentId)?.processed_at).not.toBeNull();
  expect(readInvoice(fixture.invoiceId)).toEqual({ status: "paid" });
}

describe("PayPal payment webhook guards", () => {
  afterEach(resetPayPalWebhookGuardFixtures);

  it(
    "fails payment state events that do not include a local payment reference",
    expectMissingPayPalPaymentReferenceFails,
  );

  it(
    "fails payment state events that reference an unknown local payment",
    expectUnknownPayPalPaymentReferenceFails,
  );

  it(
    "records non-payment PayPal events without requiring a local payment reference",
    expectNonPaymentPayPalWebhookRecordsWithoutPaymentReference,
  );

  it(
    "records PayPal order approval without completing the local payment",
    expectPayPalOrderApprovalDoesNotCompletePayment,
  );

  it(
    "completes PayPal payments only when the capture webhook arrives",
    expectPayPalCaptureCompletesPaymentAndInvoice,
  );
});
