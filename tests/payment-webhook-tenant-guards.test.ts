import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import { processStripeWebhookEvent } from "../backend/services/billing/webhooks";

const createdSchoolIds = new Set<string>();
const createdWebhookEventIds = new Set<string>();

interface PaymentRow {
  status: string;
  provider_payment_id: string | null;
  gateway_ref: string | null;
}

interface WebhookEventRow {
  processed: number;
  error_message: string | null;
}

function createStripePaymentFixture(label: string) {
  const suffix = uuidv4().slice(0, 8);
  const schoolId = `payment-webhook-tenant-${label}-${suffix}`;
  const studentId = uuidv4();
  const invoiceId = uuidv4();
  const paymentId = uuidv4();

  createdSchoolIds.add(schoolId);
  insertSchool(schoolId, `Webhook School ${label}`);

  db.prepare(
    `INSERT INTO students (id, name, email, grade, status, school_id)
     VALUES (?, ?, ?, 'Grade 1', 'active', ?)`,
  ).run(studentId, `Webhook Student ${label}`, `${studentId}@payment-webhook.test`, schoolId);

  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id
     ) VALUES (?, ?, 'sent', ?, 75, 'pending', '2027-06-01', ?)`,
  ).run(invoiceId, `WEBHOOK-${suffix}`, studentId, schoolId);

  db.prepare(
    `INSERT INTO payment_transactions (
       id, invoice_id, student_id, amount, currency, method, status,
       provider, processed_at, is_autopay, school_id
     ) VALUES (?, ?, ?, 75, 'USD', 'card', 'pending', 'stripe', NULL, 0, ?)`,
  ).run(paymentId, invoiceId, studentId, schoolId);

  return { schoolId, studentId, invoiceId, paymentId };
}

function insertSchool(schoolId: string, name: string) {
  db.prepare(
    `INSERT INTO schools (
       id, name, slug, tenant_type, plan, status,
       max_students, max_teachers, admin_email, timezone, country
     ) VALUES (?, ?, ?, 'school', 'enterprise', 'active', 1000, 100, ?, 'UTC', 'US')`,
  ).run(schoolId, name, schoolId, `${schoolId}@payment-webhook.test`);
}

function readPayment(paymentId: string) {
  return db
    .prepare(
      `SELECT status, provider_payment_id, gateway_ref
       FROM payment_transactions
       WHERE id = ?`,
    )
    .get(paymentId) as PaymentRow | undefined;
}

function readWebhookEvent(providerEventId: string) {
  return db
    .prepare(
      `SELECT processed, error_message
       FROM billing_webhook_events
       WHERE provider = 'stripe' AND provider_event_id = ?`,
    )
    .get(providerEventId) as WebhookEventRow | undefined;
}

function buildPaymentIntentSucceededEvent(input: {
  eventId: string;
  paymentId: string;
  providerPaymentId: string;
  schoolId: string;
  studentId: string;
}) {
  createdWebhookEventIds.add(input.eventId);
  return {
    id: input.eventId,
    type: "payment_intent.succeeded",
    data: {
      object: {
        id: input.providerPaymentId,
        metadata: {
          payment_transaction_id: input.paymentId,
          payment_provider: "stripe",
          school_id: input.schoolId,
          student_id: input.studentId,
        },
      },
    },
  };
}

function cleanPaymentWebhookTenantGuardFixtures() {
  for (const providerEventId of createdWebhookEventIds) {
    db.prepare("DELETE FROM billing_webhook_events WHERE provider_event_id = ?").run(
      providerEventId,
    );
  }
  createdWebhookEventIds.clear();

  for (const schoolId of createdSchoolIds) {
    db.prepare("DELETE FROM payment_transactions WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM invoices WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
  }
  createdSchoolIds.clear();
}

async function expectStripeWebhookAppliesWithMatchingTenantMetadata() {
  const fixture = createStripePaymentFixture("match");
  const eventId = `evt_payment_tenant_match_${uuidv4()}`;
  const providerPaymentId = "pi_payment_tenant_match";
  const event = buildPaymentIntentSucceededEvent({ eventId, providerPaymentId, ...fixture });

  const result = await processStripeWebhookEvent({
    event,
    rawPayload: JSON.stringify(event),
    signatureHeader: "test-signature",
  });

  expect(result.alreadyProcessed).toBe(false);
  expect(readPayment(fixture.paymentId)).toEqual({
    status: "completed",
    provider_payment_id: providerPaymentId,
    gateway_ref: providerPaymentId,
  });
  expect(readWebhookEvent(eventId)).toEqual({ processed: 1, error_message: null });
}

async function expectStripeWebhookRejectsMismatchedTenantMetadata() {
  const fixture = createStripePaymentFixture("mismatch");
  const eventId = `evt_payment_tenant_mismatch_${uuidv4()}`;
  const claimedSchoolId = `other-${fixture.schoolId}`;
  createdSchoolIds.add(claimedSchoolId);
  insertSchool(claimedSchoolId, "Other Webhook School");
  const event = buildPaymentIntentSucceededEvent({
    eventId,
    paymentId: fixture.paymentId,
    providerPaymentId: "pi_payment_tenant_mismatch",
    schoolId: claimedSchoolId,
    studentId: fixture.studentId,
  });

  await expect(
    processStripeWebhookEvent({
      event,
      rawPayload: JSON.stringify(event),
      signatureHeader: "test-signature",
    }),
  ).rejects.toThrow("Payment transaction not found for provider webhook.");

  expect(readPayment(fixture.paymentId)).toEqual({
    status: "pending",
    provider_payment_id: null,
    gateway_ref: null,
  });
  expect(readWebhookEvent(eventId)).toEqual({
    processed: 0,
    error_message: "Payment transaction not found for provider webhook.",
  });
}

describe("payment webhook tenant guards", () => {
  afterEach(cleanPaymentWebhookTenantGuardFixtures);

  it(
    "applies Stripe payment status only when signed metadata matches the local tenant scope",
    expectStripeWebhookAppliesWithMatchingTenantMetadata,
  );

  it(
    "fails Stripe payment webhooks with mismatched tenant metadata without mutating the payment",
    expectStripeWebhookRejectsMismatchedTenantMetadata,
  );
});
