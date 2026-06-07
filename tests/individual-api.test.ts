import request from "supertest";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { v4 as uuidv4 } from "uuid";
import { spawn } from "node:child_process";
import db from "../backend/db";
import * as conciergeProvider from "../backend/services/concierge-provider";
import authRouter from "../backend/routes/auth";
import conciergeRouter from "../backend/routes/concierge";
import documentsRouter from "../backend/routes/documents";
import individualRouter from "../backend/routes/individual";
import analyticsRouter from "../backend/routes/analytics";
import notificationsRouter from "../backend/routes/notifications";
import searchRouter from "../backend/routes/search";
import securityRouter from "../backend/routes/security";
import supportRouter from "../backend/routes/support";
import trainingRouter from "../backend/routes/training";
import { AppError } from "../backend/utils/error-handler";
import { runTrainingJob } from "../backend/utils/vector-engine";
import {
  individualHelpArticleCategoryMaxLength,
  individualHelpArticleQueryMaxLength,
} from "../shared/individual";
import type { IndividualDigitalTwinData } from "../shared/individual-digital-twin";
import {
  buildApp,
  cleanupSchoolWorkspace,
  createIndividualTestWorkspace,
  createTestUser,
} from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdAccountIds = new Set<string>();

const spawnShortLivedProcess = () =>
  spawn(process.execPath, ["-e", "setTimeout(() => {}, 250)"], {
    stdio: "ignore",
    windowsHide: true,
  });

const spawnFailingProcess = () =>
  spawn("growyourneed-missing-ollama-test-binary", [], {
    stdio: "ignore",
    windowsHide: true,
  });

describe("Individual API", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/auth", router: authRouter },
      { path: "/api/analytics", router: analyticsRouter },
      { path: "/api/individual", router: individualRouter },
      { path: "/api/documents", router: documentsRouter },
      { path: "/api/support", router: supportRouter },
      { path: "/api/concierge", router: conciergeRouter },
      { path: "/api/training", router: trainingRouter },
      { path: "/api/notifications", router: notificationsRouter },
      { path: "/api/search", router: searchRouter },
      { path: "/api/settings/security", router: securityRouter },
    );
  });

  afterEach(() => {
    for (const accountId of createdAccountIds) {
      cleanupSchoolWorkspace(accountId);
    }
    createdAccountIds.clear();
    conciergeProvider.invalidateConciergeProviderProbe();
    vi.restoreAllMocks();
  });

  it("returns overview metrics for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `overview-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `overview-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Checklist",
      "First note",
      "note",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Plan",
      "Second note",
      "plan",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Need help', 'general', 'Medium', 'Please assist', 'open', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Unread alert', 'You have an unread alert', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, NULL, 'Workspace unread alert', 'Shared workspace alert', 'warning', 0, ?, ?)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Read alert', 'This one is already read', 'info', 1, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Other unread alert', 'This belongs to another account', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      otherWorkspace.id,
      null,
      otherWorkspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      "First chat",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, embedded
       ) VALUES (?, ?, ?, 'text', 'Knowledge source', 'Source body', 1)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO audit_logs (
         id, user_id, action, entity_type, entity_id, details, school_id, individual_account_id
       ) VALUES (?, ?, 'document_created', 'document', ?, 'Created checklist', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      uuidv4(),
      null,
      workspace.individual_account_id,
    );

    const res = await request(app)
      .get("/api/individual/overview")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.account.id).toBe(workspace.individual_account_id);
    expect(res.body.data.account.plan).toBe("starter");
    expect(res.body.data.counts.documents).toBe(2);
    expect(res.body.data.counts.open_tickets).toBe(1);
    expect(res.body.data.counts.unread_notifications).toBe(2);
    expect(res.body.data.counts.ai_conversations).toBe(1);
    expect(res.body.data.counts.training_sources).toBe(1);
    expect(res.body.data.member_since.days).toBeGreaterThanOrEqual(0);
    expect(res.body.data.recent_activity.length).toBeGreaterThanOrEqual(1);
  });

  it("returns digital twin scores, predictions, and recommendations from real individual signals", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `digital-twin-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const documentId = uuidv4();
    const conversationId = uuidv4();

    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      documentId,
      "Digital twin source",
      "Workspace goals, learning notes, and weekly focus signals",
      "knowledge",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Twin support', 'general', 'Medium', 'Need help', 'open', ?, ?)`,
    ).run(uuidv4(), workspace.id, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Resolved twin support', 'general', 'Medium', 'Handled', 'resolved', ?, ?)`,
    ).run(uuidv4(), workspace.id, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Twin alert', 'Review your workspace', 'info', 0, ?, ?)`,
    ).run(uuidv4(), workspace.id, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      conversationId,
      workspace.id,
      "Digital twin chat",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO chat_messages (
         id, conversation_id, role, content, school_id, individual_account_id
       ) VALUES (?, ?, 'user', 'Summarize my focus signals', ?, ?)`,
    ).run(uuidv4(), conversationId, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, status, embedded
       ) VALUES (?, ?, ?, 'text', 'Twin source', 'Daily focus guidance', 'active', 1)`,
    ).run(uuidv4(), null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO training_jobs (
         id, school_id, individual_account_id, started_by, status, total_docs, processed_docs, total_chunks, embedded_chunks
       ) VALUES (?, ?, ?, ?, 'completed', 1, 1, 2, 2)`,
    ).run(uuidv4(), null, workspace.individual_account_id, workspace.id);
    const sentInvoiceId = uuidv4();
    db.prepare(
      `INSERT INTO finance_invoices (
         id, invoice_number, client_id, individual_account_id, status, total_amount, currency
       ) VALUES (?, 'INV-TWIN-SENT', NULL, ?, 'sent', 240.5, 'USD')`,
    ).run(sentInvoiceId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO finance_invoice_payments (
         id, invoice_id, individual_account_id, entry_type, amount, currency, payment_date, reference, note
       ) VALUES (?, ?, ?, 'payment', 100, 'USD', ?, 'partial-twin-payment', 'Partial settlement used by digital twin signal test')`,
    ).run(
      uuidv4(),
      sentInvoiceId,
      workspace.individual_account_id,
      new Date().toISOString(),
    );
    db.prepare(
      `INSERT INTO finance_invoices (
         id, invoice_number, client_id, individual_account_id, status, total_amount, currency
       ) VALUES (?, 'INV-TWIN-PAID', NULL, ?, 'paid', 120, 'USD')`,
    ).run(uuidv4(), workspace.individual_account_id);
    db.prepare(
      `INSERT INTO analytics_events (
         id, event_name, event_source, user_id, school_id, individual_account_id, route, metadata_json
       ) VALUES (?, 'individual.home.view', 'web', ?, ?, ?, '/i/home/overview', '{}')`,
    ).run(uuidv4(), workspace.id, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO analytics_events (
         id, event_name, event_source, user_id, school_id, individual_account_id, route, metadata_json
       ) VALUES (?, 'individual.assistant.open', 'web', ?, ?, ?, '/i/assistant/chat', '{}')`,
    ).run(uuidv4(), workspace.id, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO audit_logs (
         id, user_id, action, entity_type, entity_id, details, school_id, individual_account_id
       ) VALUES (?, ?, 'document_created', 'document', ?, 'Created digital twin source', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      documentId,
      null,
      workspace.individual_account_id,
    );

    const res = await request(app)
      .get("/api/individual/digital-twin")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");

    const data = res.body.data as IndividualDigitalTwinData;
    expect(data.window_days).toBe(30);
    expect(data.signals.documents_total).toBe(1);
    expect(data.signals.open_support_tickets).toBe(1);
    expect(data.signals.unread_notifications).toBe(1);
    expect(data.signals.training_jobs_completed).toBe(1);
    expect(data.signals.finance_invoices_paid_30d).toBe(1);
    expect(data.signals.finance_outstanding_total).toBe(140.5);
    expect(data.scores).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "focus" }),
        expect.objectContaining({ id: "growth" }),
        expect.objectContaining({ id: "achievement" }),
      ]),
    );
    expect(
      data.scores.every((score) => score.value >= 0 && score.value <= 100),
    ).toBe(true);
    expect(data.predictions.map((prediction) => prediction.id)).toEqual(
      expect.arrayContaining([
        "dropout_risk",
        "goal_completion_probability",
        "best_learning_time",
      ]),
    );
    expect(data.recommendations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "resolve-open-support",
          route: "/i/support/tickets",
        }),
        expect.objectContaining({
          id: "clear-notifications",
          route: "/i/home/notifications",
        }),
      ]),
    );
    expect(data.today.length).toBeGreaterThanOrEqual(1);
    expect(data.timeline[0]).toEqual(
      expect.objectContaining({
        action: "document_created",
      }),
    );
  });

  it("records individual analytics events for digital twin activity signals", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `analytics-event-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `analytics-event-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const eventRes = await request(app)
      .post("/api/analytics/events")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        event_name: "page_view",
        route: "/i/home/overview",
        entity_type: "individual_route",
        entity_id: "home-overview",
        metadata: {
          tab: "overview",
          elapsedMs: 42,
          visible: true,
          note: null,
        },
      });

    expect(eventRes.status).toBe(201);
    expect(eventRes.body.status).toBe("success");
    expect(eventRes.body.data).toEqual(
      expect.objectContaining({
        event_name: "page_view",
        event_source: "web",
        user_id: workspace.id,
        school_id: null,
        individual_account_id: workspace.individual_account_id,
        session_id: null,
        route: "/i/home/overview",
        entity_type: "individual_route",
        entity_id: "home-overview",
        metadata: {
          tab: "overview",
          elapsedMs: 42,
          visible: true,
          note: null,
        },
      }),
    );

    const storedEvent = db
      .prepare(
        `SELECT
           event_name,
           event_source,
           user_id,
           school_id,
           individual_account_id,
           route,
           entity_type,
           entity_id,
           metadata_json
         FROM analytics_events
         WHERE id = ?`,
      )
      .get(eventRes.body.data.id) as
      | {
          event_name: string;
          event_source: string;
          user_id: string | null;
          school_id: string | null;
          individual_account_id: string | null;
          route: string | null;
          entity_type: string | null;
          entity_id: string | null;
          metadata_json: string;
        }
      | undefined;

    expect(storedEvent).toEqual(
      expect.objectContaining({
        event_name: "page_view",
        event_source: "web",
        user_id: workspace.id,
        school_id: null,
        individual_account_id: workspace.individual_account_id,
        route: "/i/home/overview",
        entity_type: "individual_route",
        entity_id: "home-overview",
      }),
    );
    expect(JSON.parse(storedEvent?.metadata_json ?? "{}")).toEqual({
      tab: "overview",
      elapsedMs: 42,
      visible: true,
      note: null,
    });

    const invalidEventRes = await request(app)
      .post("/api/analytics/events")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        event_name: "page_view",
        route: "/i/home/overview",
        metadata: {
          nested: { unsupported: true },
        },
      });
    expect(invalidEventRes.status).toBe(400);

    const twinRes = await request(app)
      .get("/api/individual/digital-twin")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(twinRes.status).toBe(200);
    expect(twinRes.body.data.signals.analytics_events_30d).toBe(1);

    const otherTwinRes = await request(app)
      .get("/api/individual/digital-twin")
      .set("Authorization", `Bearer ${otherWorkspace.token}`);
    expect(otherTwinRes.status).toBe(200);
    expect(otherTwinRes.body.data.signals.analytics_events_30d).toBe(0);
  });

  it("returns billing usage and event history for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `billing-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `billing-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Billing note",
      "Track usage",
      "note",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      "Billing chat",
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing help', 'billing', 'Medium', 'Need invoice help', 'open', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing follow-up', 'billing', 'Medium', 'Support is working on it', 'in-progress', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Resolved billing help', 'billing', 'Medium', 'Handled', 'resolved', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Other billing help', 'billing', 'Medium', 'Other account help', 'open', ?, ?)`,
    ).run(
      uuidv4(),
      otherWorkspace.id,
      null,
      otherWorkspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, embedded
       ) VALUES (?, ?, ?, 'text', 'Billing source', 'Source body', 1)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing alert', 'Plan changed', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing reminder', 'Card expiring', 'warning', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, NULL, 'Billing workspace notice', 'Shared billing notification', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Other billing notice', 'Other account notification', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      otherWorkspace.id,
      null,
      otherWorkspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO account_billing_events
        (id, school_id, individual_account_id, event_type, old_value, new_value, amount, currency, notes, created_by)
       VALUES (?, NULL, ?, 'note', NULL, NULL, NULL, 'USD', 'Account created', ?)`,
    ).run(
      uuidv4(),
      workspace.individual_account_id,
      workspace.id,
    );
    db.prepare(
      `INSERT INTO account_billing_events
        (id, school_id, individual_account_id, event_type, old_value, new_value, amount, currency, notes, created_by)
       VALUES (?, NULL, ?, 'plan_change', 'starter', 'starter', 0, 'USD', 'Plan reviewed', ?)`,
    ).run(
      uuidv4(),
      workspace.individual_account_id,
      workspace.id,
    );

    const res = await request(app)
      .get("/api/individual/billing")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.account.id).toBe(workspace.individual_account_id);
    expect(res.body.data.account.plan).toBe("starter");
    expect(res.body.data.usage.documents).toBe(1);
    expect(res.body.data.usage.conversations).toBe(1);
    expect(res.body.data.usage.tickets).toBe(2);
    expect(res.body.data.usage.training_sources).toBe(1);
    expect(res.body.data.usage.notifications).toBe(3);
    expect(res.body.data.history).toHaveLength(2);
  });

  it("returns the billing catalog and current plan for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `plans-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const res = await request(app)
      .get("/api/individual/billing/plans")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.current_plan).toBe("starter");
    expect(Array.isArray(res.body.data.plans)).toBe(true);
    expect(res.body.data.plans.some((plan: { id: string }) => plan.id === "starter")).toBe(
      true,
    );
    expect(
      res.body.data.plans
        .find((plan: { id: string }) => plan.id === "starter")
        ?.prices.find((price: { id: string }) => price.id === "starter-monthly")
        ?.amount,
    ).toBe(19);
    expect(
      res.body.data.plans.every(
        (plan: { prices: Array<{ id: string; interval: string }> }) =>
          Array.isArray(plan.prices) && plan.prices.length >= 1,
      ),
    ).toBe(true);
  });

  it("returns the subscription snapshot, payment method, and invoices for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `subscription-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const customerId = uuidv4();
    const subscriptionId = uuidv4();
    const paymentMethodId = uuidv4();
    const invoiceId = uuidv4();

    db.prepare(
      `INSERT INTO billing_customers
        (id, school_id, individual_account_id, provider, provider_customer_id, email, name, default_payment_method_id)
       VALUES (?, NULL, ?, 'stripe', ?, ?, ?, ?)`,
    ).run(
      customerId,
      workspace.individual_account_id,
      "cus_test_individual",
      workspace.email,
      workspace.name,
      "pm_test_default",
    );

    db.prepare(
      `INSERT INTO billing_subscriptions
        (id, school_id, individual_account_id, customer_id, provider, provider_subscription_id, provider_customer_id, plan_id, price_id, status, billing_interval, currency, unit_amount, cancel_at_period_end, current_period_start, current_period_end)
       VALUES (?, NULL, ?, ?, 'stripe', ?, ?, 'starter', 'starter-monthly', 'active', 'monthly', 'USD', 29, 0, ?, ?)`,
    ).run(
      subscriptionId,
      workspace.individual_account_id,
      customerId,
      "sub_test_individual",
      "cus_test_individual",
      new Date("2026-03-01T00:00:00.000Z").toISOString(),
      new Date("2026-04-01T00:00:00.000Z").toISOString(),
    );

    db.prepare(
      `INSERT INTO billing_payment_methods
        (id, school_id, individual_account_id, customer_id, provider_payment_method_id, provider_customer_id, type, brand, last4, exp_month, exp_year, funding, country, is_default)
       VALUES (?, NULL, ?, ?, ?, ?, 'card', 'visa', '4242', 12, 2030, 'credit', 'US', 1)`,
    ).run(
      paymentMethodId,
      workspace.individual_account_id,
      customerId,
      "pm_test_default",
      "cus_test_individual",
    );

    db.prepare(
      `INSERT INTO billing_invoices
        (id, school_id, individual_account_id, customer_id, subscription_id, provider_invoice_id, provider_customer_id, provider_subscription_id, status, currency, amount_due, amount_paid, amount_remaining, hosted_invoice_url, invoice_pdf, billing_reason, period_start, period_end, due_date, paid_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'paid', 'USD', 29, 29, 0, ?, ?, 'subscription_cycle', ?, ?, ?, ?)`,
    ).run(
      invoiceId,
      workspace.individual_account_id,
      customerId,
      subscriptionId,
      "in_test_individual",
      "cus_test_individual",
      "sub_test_individual",
      "https://example.com/invoice",
      "https://example.com/invoice.pdf",
      new Date("2026-03-01T00:00:00.000Z").toISOString(),
      new Date("2026-04-01T00:00:00.000Z").toISOString(),
      new Date("2026-04-02T00:00:00.000Z").toISOString(),
      new Date("2026-03-01T12:00:00.000Z").toISOString(),
    );

    const res = await request(app)
      .get("/api/individual/billing/subscription")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.account.id).toBe(workspace.individual_account_id);
    expect(res.body.data.customer.provider_customer_id).toBe("cus_test_individual");
    expect(res.body.data.subscription.provider_subscription_id).toBe(
      "sub_test_individual",
    );
    expect(res.body.data.payment_method.last4).toBe("4242");
    expect(res.body.data.invoices).toHaveLength(1);
    expect(res.body.data.subscription.unit_amount).toBe(29);
    expect(res.body.data.invoices[0].amount_paid).toBe(29);
    expect(res.body.data.portal_available).toBe(false);
    expect(res.body.data.configuration_ready).toBe(false);
  });

  it("returns searchable help center articles for individual workspaces", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `help-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const res = await request(app)
      .get("/api/individual/help/articles")
      .query({ q: "subscription", category: "billing" })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(
      res.body.data.some(
        (article: { category: string; title: string }) =>
          article.category === "billing" &&
          article.title.toLowerCase().includes("subscription"),
      ),
    ).toBe(true);

    expect(
      res.body.data.every(
        (article: { category: string }) => article.category === "billing",
      ),
    ).toBe(true);

    const emptyRes = await request(app)
      .get("/api/individual/help/articles")
      .query({ q: "no-match-for-individual-help-article" })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.status).toBe("success");
    expect(emptyRes.body.data).toEqual([]);
  });

  it("validates help center article search query limits", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `help-limits-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const exactLimitRes = await request(app)
      .get("/api/individual/help/articles")
      .query({
        q: "s".repeat(individualHelpArticleQueryMaxLength),
        category: "b".repeat(individualHelpArticleCategoryMaxLength),
      })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(exactLimitRes.status).toBe(200);
    expect(exactLimitRes.body.status).toBe("success");
    expect(Array.isArray(exactLimitRes.body.data)).toBe(true);

    const longQueryRes = await request(app)
      .get("/api/individual/help/articles")
      .query({ q: "s".repeat(individualHelpArticleQueryMaxLength + 1) })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(longQueryRes.status).toBe(400);
    expect(longQueryRes.body.message).toContain(
      `Help search query must be ${individualHelpArticleQueryMaxLength} characters or fewer`,
    );

    const longCategoryRes = await request(app)
      .get("/api/individual/help/articles")
      .query({
        category: "b".repeat(individualHelpArticleCategoryMaxLength + 1),
      })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(longCategoryRes.status).toBe(400);
    expect(longCategoryRes.body.message).toContain(
      `Help category must be ${individualHelpArticleCategoryMaxLength} characters or fewer`,
    );
  });

  it("returns lightweight route-backed help center categories", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `help-categories-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const res = await request(app)
      .get("/api/individual/help/categories")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(Array.isArray(res.body.data)).toBe(true);

    const billingCategory = res.body.data.find(
      (category: { category: string }) => category.category === "billing",
    ) as
      | { category: string; article_count: number; body_markdown?: string }
      | undefined;

    expect(billingCategory).toBeTruthy();
    expect(billingCategory?.article_count).toBeGreaterThanOrEqual(1);
    expect(billingCategory).not.toHaveProperty("body_markdown");
  });

  it("registers and logs in direct individuals without writing school ownership", async () => {
    const email = `direct-${Date.now()}@example.com`;
    const password = "PersonalPass123!";

    const registerRes = await request(app).post("/api/auth/register").send({
      name: "Direct Customer",
      email,
      password,
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.data.school_id).toBeNull();

    const userId = registerRes.body.data.user_id as string;
    const accountId = registerRes.body.data.individual_account_id as string;
    createdAccountIds.add(accountId);

    const loginRes = await request(app).post("/api/auth/login").send({
      email,
      password,
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.school_id).toBeNull();
    expect(loginRes.body.user.individual_account_id).toBe(accountId);

    const userRow = db
      .prepare(
        `SELECT role, school_id, individual_account_id
         FROM users
         WHERE id = ?`,
      )
      .get(userId) as
      | {
          role: string;
          school_id: string | null;
          individual_account_id: string | null;
        }
      | undefined;
    expect(userRow).toEqual({
      role: "individual",
      school_id: null,
      individual_account_id: accountId,
    });

    const auditRows = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM audit_logs
         WHERE user_id = ?
           AND individual_account_id = ?`,
      )
      .all(userId, accountId) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
    }>;
    expect(auditRows.length).toBeGreaterThanOrEqual(3);
    expect(
      auditRows.every(
        (row) =>
          row.school_id === null &&
          row.individual_account_id === accountId,
      ),
    ).toBe(true);

    const notificationRows = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM notifications
         WHERE user_id = ?`,
      )
      .all(userId) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
    }>;
    expect(notificationRows.length).toBeGreaterThanOrEqual(1);
    expect(
      notificationRows.every(
        (row) =>
          row.school_id === null &&
          row.individual_account_id === accountId,
      ),
    ).toBe(true);

    const sessionRows = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM session_registry
         WHERE user_id = ?`,
      )
      .all(userId) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
    }>;
    expect(sessionRows.length).toBeGreaterThanOrEqual(1);
    expect(
      sessionRows.every(
        (row) =>
          row.school_id === null &&
          row.individual_account_id === accountId,
      ),
    ).toBe(true);

    const billingEventRows = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM account_billing_events
         WHERE individual_account_id = ?`,
      )
      .all(accountId) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
    }>;
    expect(billingEventRows.length).toBeGreaterThanOrEqual(1);
    expect(
      billingEventRows.every(
        (row) =>
          row.school_id === null &&
          row.individual_account_id === accountId,
      ),
    ).toBe(true);
  });

  it("revokes other individual sessions after a password change", async () => {
    const email = `password-session-${Date.now()}@example.com`;
    const currentPassword = "PersonalPass123!";
    const nextPassword = "PersonalPass456!";

    const registerRes = await request(app).post("/api/auth/register").send({
      name: "Password Session Customer",
      email,
      password: currentPassword,
    });

    expect(registerRes.status).toBe(201);

    const userId = registerRes.body.data.user_id as string;
    const accountId = registerRes.body.data.individual_account_id as string;
    createdAccountIds.add(accountId);

    const currentLoginRes = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "Current Password Browser")
      .send({ email, password: currentPassword });
    const otherLoginRes = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "Other Password Browser")
      .send({ email, password: currentPassword });

    expect(currentLoginRes.status).toBe(200);
    expect(otherLoginRes.status).toBe(200);

    const changePasswordRes = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${currentLoginRes.body.token}`)
      .send({
        currentPassword,
        newPassword: nextPassword,
      });

    expect(changePasswordRes.status).toBe(200);
    expect(changePasswordRes.body.status).toBe("success");

    const sessionRows = db
      .prepare(
        `SELECT user_agent, revoked_at
         FROM session_registry
         WHERE user_id = ?
         ORDER BY user_agent`,
      )
      .all(userId) as Array<{
      user_agent: string | null;
      revoked_at: string | null;
    }>;
    const currentSession = sessionRows.find(
      (session) => session.user_agent === "Current Password Browser",
    );
    const otherSession = sessionRows.find(
      (session) => session.user_agent === "Other Password Browser",
    );

    expect(currentSession?.revoked_at).toBeNull();
    expect(otherSession?.revoked_at).toBeTruthy();

    const otherTokenRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${otherLoginRes.body.token}`);
    expect(otherTokenRes.status).toBe(401);
    expect(otherTokenRes.body.message).toContain(
      "Session has expired or was revoked",
    );

    const otherRefreshRes = await request(app)
      .post("/api/auth/refresh-token")
      .send({ refreshToken: otherLoginRes.body.refreshToken });
    expect(otherRefreshRes.status).toBe(401);

    const sessionsRes = await request(app)
      .get("/api/settings/security/sessions")
      .set("Authorization", `Bearer ${currentLoginRes.body.token}`);
    expect(sessionsRes.status).toBe(200);
    const currentListedSession = sessionsRes.body.data.find(
      (session: { user_agent: string | null }) =>
        session.user_agent === "Current Password Browser",
    ) as { status: string; is_current_session: boolean } | undefined;
    const otherListedSession = sessionsRes.body.data.find(
      (session: { user_agent: string | null }) =>
        session.user_agent === "Other Password Browser",
    ) as { status: string; is_current_session: boolean } | undefined;

    expect(currentListedSession).toEqual(
      expect.objectContaining({
        status: "active",
        is_current_session: true,
      }),
    );
    expect(otherListedSession).toEqual(
      expect.objectContaining({
        status: "revoked",
        is_current_session: false,
      }),
    );

    const oldPasswordLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password: currentPassword });
    expect(oldPasswordLoginRes.status).toBe(401);

    const newPasswordLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password: nextPassword });
    expect(newPasswordLoginRes.status).toBe(200);
  });

  it("supports document CRUD for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `documents-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const createRes = await request(app)
      .post("/api/documents")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        title: "Passport checklist",
        content: "Bring your ID and supporting note.",
        type: "note",
        file_url: "/uploads/documents/passport-checklist.md",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.school_id).toBeNull();
    expect(createRes.body.data.individual_account_id).toBe(
      workspace.individual_account_id,
    );

    const documentId = createRes.body.data.id as string;
    const trainingReadySpy = vi
      .spyOn(conciergeProvider, "assertConciergeTrainingReady")
      .mockResolvedValue(undefined);

    interface OllamaRequestBody {
      input?: string | string[];
    }

    const parseOllamaBody = (
      body: BodyInit | null | undefined,
    ): OllamaRequestBody => {
      if (typeof body !== "string") {
        return {};
      }

      try {
        return JSON.parse(body) as OllamaRequestBody;
      } catch {
        return {};
      }
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      const requestBody = parseOllamaBody(init?.body);
      if (requestBody.input !== undefined) {
        const embeddingCount = Array.isArray(requestBody.input)
          ? requestBody.input.length
          : 1;
        return new Response(
          JSON.stringify({
            embeddings: Array.from({ length: embeddingCount }, () => [
              0.2, 0.3, 0.4,
            ]),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      return new Response(
        JSON.stringify({
          response: "SUMMARY: Updated document\nTOPICS: document, cleanup",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const invalidIngestRes = await request(app)
      .post("/api/documents/not-a-uuid/ingest")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(invalidIngestRes.status).toBe(400);
    expect(invalidIngestRes.body.message).toContain("Invalid document ID");

    const ingestRes = await request(app)
      .post(`/api/documents/${documentId}/ingest`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(ingestRes.status).toBe(200);
    expect(ingestRes.body.status).toBe("success");
    expect(ingestRes.body.data).toEqual(
      expect.objectContaining({
        id: documentId,
        title: "Passport checklist",
      }),
    );
    expect(ingestRes.body.data.chunkCount).toBeGreaterThan(0);
    expect(ingestRes.body.data.embeddedCount).toBeGreaterThan(0);
    expect(ingestRes.body.data.document.id).toBe(documentId);
    expect(ingestRes.body.data.document.chunk_count).toBeGreaterThan(0);
    expect(ingestRes.body.data.document.embedded).toBe(1);

    const initiallyIndexedChunks = db
      .prepare(
        `SELECT content, individual_account_id
         FROM document_chunks
         WHERE document_id = ? AND individual_account_id = ?`,
      )
      .all(documentId, workspace.individual_account_id) as Array<{
      content: string;
      individual_account_id: string | null;
    }>;

    expect(initiallyIndexedChunks.length).toBeGreaterThan(0);
    expect(
      initiallyIndexedChunks.some((chunk) =>
        chunk.content.includes("Bring your ID"),
      ),
    ).toBe(true);
    expect(
      initiallyIndexedChunks.every(
        (chunk) =>
          chunk.individual_account_id === workspace.individual_account_id,
      ),
    ).toBe(true);

    db.prepare(
      `INSERT INTO document_chunks (
         id,
         document_id,
         chunk_index,
         content,
         embedding,
         token_count,
         chunk_type,
         metadata,
         school_id,
         individual_account_id
       ) VALUES (?, ?, 0, 'Old indexed content', '[0.1,0.2,0.3]', 3, 'text', ?, ?, ?)`,
    ).run(
      uuidv4(),
      documentId,
      JSON.stringify({
        title: "Passport checklist",
        docType: "note",
        chunkType: "text",
        position: 0,
        totalChunks: 1,
      }),
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO document_summaries (
         id,
         document_id,
         school_id,
         individual_account_id,
         summary,
         key_topics
       ) VALUES (?, ?, ?, ?, 'Old summary', 'old')
       ON CONFLICT(document_id) DO UPDATE SET
         summary = excluded.summary,
         key_topics = excluded.key_topics,
         individual_account_id = excluded.individual_account_id`,
    ).run(uuidv4(), documentId, null, workspace.individual_account_id);
    db.prepare(
      `UPDATE documents
       SET chunk_count = 1,
           embedded = 1
       WHERE id = ? AND individual_account_id = ?`,
    ).run(documentId, workspace.individual_account_id);

    const emptyUpdateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({});

    expect(emptyUpdateRes.status).toBe(400);

    const invalidUpdateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ title: " " });

    expect(invalidUpdateRes.status).toBe(400);

    const updateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        title: "Updated passport checklist",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.title).toBe("Updated passport checklist");
    expect(updateRes.body.data.content).toBe("Bring your ID and supporting note.");
    expect(updateRes.body.data.type).toBe("note");
    expect(updateRes.body.data.file_url).toBe(
      "/uploads/documents/passport-checklist.md",
    );
    expect(updateRes.body.data.chunk_count).toBeGreaterThan(0);
    expect(updateRes.body.data.embedded).toBe(1);

    const reindexedChunks = db
      .prepare(
        `SELECT content, metadata, individual_account_id
         FROM document_chunks
         WHERE document_id = ? AND individual_account_id = ?
         ORDER BY chunk_index`,
      )
      .all(documentId, workspace.individual_account_id) as Array<{
      content: string;
      metadata: string | null;
      individual_account_id: string | null;
    }>;

    expect(reindexedChunks.length).toBeGreaterThan(0);
    expect(
      reindexedChunks.some((chunk) =>
        chunk.content.includes("supporting note"),
      ),
    ).toBe(true);
    expect(reindexedChunks[0]?.metadata).toContain(
      '"title":"Updated passport checklist"',
    );

    trainingReadySpy.mockRejectedValueOnce(
      new AppError("Document embedding provider unavailable", 503),
    );
    const providerErrorUpdateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ content: "This content should not be persisted." });

    expect(providerErrorUpdateRes.status).toBe(503);
    expect(providerErrorUpdateRes.body.message).toContain(
      "Document embedding provider unavailable",
    );

    const documentAfterProviderError = db
      .prepare(
        `SELECT content
         FROM documents
         WHERE id = ? AND individual_account_id = ?`,
      )
      .get(documentId, workspace.individual_account_id) as
      | { content: string | null }
      | undefined;

    expect(documentAfterProviderError?.content).toBe(
      "Bring your ID and supporting note.",
    );

    const invalidDeleteRes = await request(app)
      .delete("/api/documents/not-a-uuid")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(invalidDeleteRes.status).toBe(400);

    const otherWorkspace = createIndividualTestWorkspace({
      email: `documents-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const crossAccountGetRes = await request(app)
      .get(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`);

    expect(crossAccountGetRes.status).toBe(404);

    const crossAccountUpdateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`)
      .send({ title: "Cross account rename" });

    expect(crossAccountUpdateRes.status).toBe(404);

    const crossAccountIngestRes = await request(app)
      .post(`/api/documents/${documentId}/ingest`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`);

    expect(crossAccountIngestRes.status).toBe(404);

    const crossAccountDeleteRes = await request(app)
      .delete(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`);

    expect(crossAccountDeleteRes.status).toBe(404);

    const listRes = await request(app)
      .get("/api/documents")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].title).toBe("Updated passport checklist");

    const deleteRes = await request(app)
      .delete(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(deleteRes.status).toBe(200);
    expect(
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM document_chunks
           WHERE document_id = ? AND individual_account_id = ?`,
        )
        .get(documentId, workspace.individual_account_id),
    ).toEqual({ count: 0 });
    expect(
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM document_summaries
           WHERE document_id = ? AND individual_account_id = ?`,
        )
        .get(documentId, workspace.individual_account_id),
    ).toEqual({ count: 0 });

    const emptyListRes = await request(app)
      .get("/api/documents")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(emptyListRes.body.data).toHaveLength(0);
  });

  it("preserves individual support categories and priorities across ticket lifecycle updates", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `support-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `support-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const createRes = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        subject: "Need invoice copy",
        category: "billing",
        priority: "urgent",
        message: "Please send my latest invoice PDF.",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.category).toBe("billing");
    expect(createRes.body.data.priority).toBe("urgent");
    expect(createRes.body.data.school_id).toBeNull();

    const ticketId = createRes.body.data.id as string;

    const detailRes = await request(app)
      .get(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).toEqual(
      expect.objectContaining({
        id: ticketId,
        subject: "Need invoice copy",
        individual_account_id: workspace.individual_account_id,
        school_id: null,
      }),
    );

    const crossAccountDetailRes = await request(app)
      .get(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`);

    expect(crossAccountDetailRes.status).toBe(404);

    const emptyUpdateRes = await request(app)
      .patch(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({});

    expect(emptyUpdateRes.status).toBe(400);
    expect(emptyUpdateRes.body.message).toContain(
      "At least one support ticket field is required",
    );

    const detailUpdateRes = await request(app)
      .patch(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        subject: "Updated invoice request",
        category: "account",
        priority: "high",
        message: "Please update this ticket with the latest account details.",
        status: "in-progress",
      });

    expect(detailUpdateRes.status).toBe(200);
    expect(detailUpdateRes.body.data.subject).toBe("Updated invoice request");
    expect(detailUpdateRes.body.data.category).toBe("account");
    expect(detailUpdateRes.body.data.priority).toBe("high");
    expect(detailUpdateRes.body.data.message).toBe(
      "Please update this ticket with the latest account details.",
    );
    expect(detailUpdateRes.body.data.status).toBe("in-progress");

    const updateRes = await request(app)
      .patch(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ status: "resolved" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.status).toBe("resolved");

    const listRes = await request(app)
      .get("/api/support/tickets")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].subject).toBe("Updated invoice request");
    expect(listRes.body.data[0].category).toBe("account");
    expect(listRes.body.data[0].priority).toBe("high");
    expect(listRes.body.data[0].message).toBe(
      "Please update this ticket with the latest account details.",
    );

    const deleteRes = await request(app)
      .delete(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(deleteRes.status).toBe(200);

    const emptyListRes = await request(app)
      .get("/api/support/tickets")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(emptyListRes.body.data).toHaveLength(0);
  });

  it("validates and paginates individual support ticket filters", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `support-filters-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const ticketIds: string[] = [];

    for (let index = 0; index < 12; index += 1) {
      const createRes = await request(app)
        .post("/api/support/tickets")
        .set("Authorization", `Bearer ${workspace.token}`)
        .send({
          subject: `Support ticket ${index + 1}`,
          category: "general",
          priority: index % 2 === 0 ? "normal" : "high",
          message: `Detailed support request ${index + 1} for pagination coverage.`,
        });

      expect(createRes.status).toBe(201);
      ticketIds.push(createRes.body.data.id as string);
    }

    const resolvedRes = await request(app)
      .patch(`/api/support/tickets/${ticketIds[0]}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ status: "resolved" });

    expect(resolvedRes.status).toBe(200);

    const invalidPageRes = await request(app)
      .get("/api/support/tickets?page=0")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(invalidPageRes.status).toBe(400);
    expect(invalidPageRes.body.message).toContain(
      "greater than or equal to 1",
    );

    const invalidStatusRes = await request(app)
      .get("/api/support/tickets?status=waiting")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(invalidStatusRes.status).toBe(400);
    expect(invalidStatusRes.body.message).toContain("Invalid enum value");

    const invalidLimitRes = await request(app)
      .get("/api/support/tickets?limit=101")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(invalidLimitRes.status).toBe(400);
    expect(invalidLimitRes.body.message).toContain(
      "Number must be less than or equal to 100",
    );

    const pageRes = await request(app)
      .get("/api/support/tickets?limit=5&page=2")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data).toHaveLength(5);
    expect(pageRes.body.pagination).toEqual({
      page: 2,
      limit: 5,
      total: 12,
      totalPages: 3,
    });

    const filteredRes = await request(app)
      .get("/api/support/tickets?status=resolved&limit=5")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toHaveLength(1);
    expect(filteredRes.body.data[0].status).toBe("resolved");
    expect(filteredRes.body.pagination.total).toBe(1);
  });

  it("returns assistant conversation metadata, feedback, and knowledge analytics for individual workspaces", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `assistant-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `assistant-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const conversationId = uuidv4();
    const userMessageId = uuidv4();
    const assistantMessageId = uuidv4();
    const entityA = uuidv4();
    const entityB = uuidv4();

    db.prepare(
      `INSERT INTO conversations (id, user_id, title, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      conversationId,
      workspace.id,
      "Workspace chat",
      null,
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO chat_messages
        (id, conversation_id, role, content, school_id, individual_account_id, attachment_json)
       VALUES (?, ?, 'user', 'Please review my uploaded note', ?, ?, ?)`,
    ).run(
      userMessageId,
      conversationId,
      null,
      workspace.individual_account_id,
      JSON.stringify({
        name: "workspace-note.md",
        type: "text/markdown",
        size: 512,
        url: "/uploads/documents/workspace-note.md",
        extractedPreview: "Personal note preview",
      }),
    );

    db.prepare(
      `INSERT INTO chat_messages
        (id, conversation_id, role, content, school_id, individual_account_id, confidence_json, citations_json, search_method)
       VALUES (?, ?, 'assistant', 'Here is a grounded answer.', ?, ?, ?, ?, 'hybrid')`,
    ).run(
      assistantMessageId,
      conversationId,
      null,
      workspace.individual_account_id,
      JSON.stringify({
        level: "high",
        score: 0.89,
        reason: "Strong match from 1 source",
        sourcesUsed: 1,
        averageRelevance: 92,
      }),
      JSON.stringify([
        {
          index: 1,
          documentId: "doc_1",
          title: "Workspace note",
          snippet: "Important reminder text",
          relevance: 0.92,
          docType: "note",
        },
      ]),
    );

    db.prepare(
      `INSERT INTO knowledge_entities
        (id, name, entity_type, description, mentions, school_id, individual_account_id)
       VALUES (?, 'Workspace note', 'document', 'A saved knowledge note', 4, ?, ?)`,
    ).run(entityA, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO knowledge_entities
        (id, name, entity_type, description, mentions, school_id, individual_account_id)
       VALUES (?, 'Invoice help', 'topic', 'Billing assistance topic', 2, ?, ?)`,
    ).run(entityB, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO entity_relations
        (id, source_entity_id, target_entity_id, relation_type, confidence, school_id, individual_account_id)
       VALUES (?, ?, ?, 'references', 0.76, ?, ?)`,
    ).run(
      uuidv4(),
      entityA,
      entityB,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO search_analytics
        (id, school_id, individual_account_id, query, results_count, top_score, search_method, response_time_ms)
       VALUES (?, ?, ?, 'workspace note', 2, 0.91, 'hybrid', 143)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );

    const listRes = await request(app)
      .get("/api/concierge/conversations")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const messagesRes = await request(app)
      .get(`/api/concierge/conversations/${conversationId}/messages`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(messagesRes.status).toBe(200);
    expect(messagesRes.body.data[0].attachment_json).toContain("workspace-note.md");
    expect(messagesRes.body.data[1].citations_json).toContain("Workspace note");

    const renameRes = await request(app)
      .put(`/api/concierge/conversations/${conversationId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ title: "Renamed workspace chat" });
    expect(renameRes.status).toBe(200);
    expect(renameRes.body.data.title).toBe("Renamed workspace chat");

    const exportRes = await request(app)
      .get(`/api/concierge/conversations/${conversationId}/export`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.messages).toHaveLength(2);

    const feedbackRes = await request(app)
      .post("/api/concierge/feedback")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        messageId: assistantMessageId,
        conversationId,
        rating: "up",
      });
    expect(feedbackRes.status).toBe(201);

    const feedbackStatsRes = await request(app)
      .get("/api/concierge/feedback/stats")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(feedbackStatsRes.status).toBe(200);
    expect(feedbackStatsRes.body.data.total).toBe(1);
    expect(feedbackStatsRes.body.data.satisfaction).toBe(100);

    const entitiesRes = await request(app)
      .get("/api/concierge/knowledge/entities")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(entitiesRes.status).toBe(200);
    expect(entitiesRes.body.data.length).toBeGreaterThanOrEqual(2);

    const graphRes = await request(app)
      .get("/api/concierge/knowledge/graph")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(graphRes.status).toBe(200);
    expect(graphRes.body.data.relations).toHaveLength(1);
    expect(graphRes.body.data.relations[0].weight).toBe(0.76);

    const analyticsRes = await request(app)
      .get("/api/concierge/knowledge/analytics")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.summary.totalSearches).toBe(1);
    expect(analyticsRes.body.data.recent[0].result_count).toBe(2);

    const invalidDeleteRes = await request(app)
      .delete("/api/concierge/conversations/not-a-conversation")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(invalidDeleteRes.status).toBe(400);
    expect(invalidDeleteRes.body.message).toContain("Invalid conversation ID");

    const crossAccountDeleteRes = await request(app)
      .delete(`/api/concierge/conversations/${conversationId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`);
    expect(crossAccountDeleteRes.status).toBe(404);
    expect(crossAccountDeleteRes.body.message).toContain("Conversation not found");

    const deleteRes = await request(app)
      .delete(`/api/concierge/conversations/${conversationId}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.status).toBe("success");

    const remainingMessages = db
      .prepare("SELECT COUNT(*) AS count FROM chat_messages WHERE conversation_id = ?")
      .get(conversationId) as { count: number };
    expect(remainingMessages.count).toBe(0);

    const remainingConversations = db
      .prepare("SELECT COUNT(*) AS count FROM conversations WHERE id = ?")
      .get(conversationId) as { count: number };
    expect(remainingConversations.count).toBe(0);

    const missingDeleteRes = await request(app)
      .delete(`/api/concierge/conversations/${conversationId}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(missingDeleteRes.status).toBe(404);
    expect(missingDeleteRes.body.message).toContain("Conversation not found");
  });

  it("returns the normalized concierge provider payload", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `provider-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    vi.spyOn(conciergeProvider, "probeConciergeProvider").mockResolvedValue({
      provider: "ollama",
      model: "qwen2.5-coder:1.5b",
      providerStatus: "connected",
      ready: true,
      statusMessage: "Connected to Ollama. Chat and training are ready.",
      autoStartSupported: true,
      capabilities: {
        chat: true,
        training: true,
      },
    });

    const res = await request(app)
      .get("/api/concierge/provider")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.ready).toBe(true);
    expect(res.body.data.providerStatus).toBe("connected");
    expect(res.body.data.capabilities).toEqual({
      chat: true,
      training: true,
    });
  });

  it("starts the local concierge provider through the start endpoint", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `provider-start-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    vi.spyOn(conciergeProvider, "startConciergeProvider").mockResolvedValue({
      provider: "ollama",
      model: "qwen2.5-coder:1.5b",
      providerStatus: "connected",
      ready: true,
      statusMessage: "Connected to Ollama. Chat and training are ready.",
      autoStartSupported: true,
      capabilities: {
        chat: true,
        training: true,
      },
    });

    const res = await request(app)
      .post("/api/concierge/provider/start")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.ready).toBe(true);
    expect(res.body.data.providerStatus).toBe("connected");
  });

  it("rejects chat requests for conversations outside the individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `chat-scope-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `chat-scope-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    vi.spyOn(conciergeProvider, "assertConciergeChatReady").mockResolvedValue(
      undefined,
    );

    const conversationId = uuidv4();
    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, 'Scoped chat', NULL, ?)`,
    ).run(conversationId, workspace.id, workspace.individual_account_id);

    const crossAccountRes = await request(app)
      .post("/api/concierge/chat")
      .set("Authorization", `Bearer ${otherWorkspace.token}`)
      .send({
        message: "Please append this to someone else's thread.",
        conversationId,
      });

    expect(crossAccountRes.status).toBe(404);
    expect(crossAccountRes.body.message).toContain("Conversation not found");

    const missingConversationRes = await request(app)
      .post("/api/concierge/chat")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        message: "Use a missing thread id.",
        conversationId: uuidv4(),
      });

    expect(missingConversationRes.status).toBe(404);
    expect(missingConversationRes.body.message).toContain(
      "Conversation not found",
    );

    expect(
      db
        .prepare(
          `SELECT COUNT(*) as c
           FROM chat_messages
           WHERE conversation_id = ?`,
        )
        .get(conversationId),
    ).toEqual({ c: 0 });
  });

  it("fails chat preflight with a structured provider error when Ollama is offline", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `provider-chat-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    vi.spyOn(conciergeProvider, "assertConciergeChatReady").mockRejectedValue(
      new AppError("Ollama is offline. Start it to enable chat.", 503),
    );

    const res = await request(app)
      .post("/api/concierge/chat")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ message: "Hello there" });

    expect(res.status).toBe(503);
    expect(res.body.message).toBe("Ollama is offline. Start it to enable chat.");
    expect(
      db
        .prepare(
          "SELECT COUNT(*) as c FROM conversations WHERE individual_account_id = ?",
        )
        .get(workspace.individual_account_id),
    ).toEqual({ c: 0 });
  });

  it("fails training job preflight with a structured provider error when embeddings are unavailable", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `provider-training-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    vi.spyOn(conciergeProvider, "assertConciergeTrainingReady").mockRejectedValue(
      new AppError(
        "Connected to Ollama. Chat is ready, but embeddings and training are unavailable for qwen2.5-coder:1.5b.",
        503,
      ),
    );

    const res = await request(app)
      .post("/api/training/jobs")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(503);
    expect(res.body.message).toContain("embeddings and training are unavailable");
  });

  it("returns individual training sources and jobs with tenant fields", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `training-contract-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const sourceId = uuidv4();
    const jobId = uuidv4();

    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, status, chunk_count, embedded
       ) VALUES (?, ?, ?, 'text', 'Individual source', 'Individual source body', 'active', 2, 1)`,
    ).run(sourceId, null, workspace.individual_account_id);

    db.prepare(
      `INSERT INTO training_jobs (
         id, school_id, individual_account_id, started_by, status, error_message,
         total_docs, processed_docs, total_chunks, embedded_chunks, model_name
       ) VALUES (?, ?, ?, ?, 'completed', NULL, 1, 1, 2, 2, 'nomic-embed-text')`,
    ).run(jobId, null, workspace.individual_account_id, workspace.id);

    const sourcesRes = await request(app)
      .get("/api/training/sources")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(sourcesRes.status).toBe(200);
    expect(sourcesRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: sourceId,
          school_id: null,
          individual_account_id: workspace.individual_account_id,
          status: "active",
          embedded: 1,
        }),
      ]),
    );

    const jobsRes = await request(app)
      .get("/api/training/jobs")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(jobsRes.status).toBe(200);
    expect(jobsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: jobId,
          school_id: null,
          individual_account_id: workspace.individual_account_id,
          started_by: workspace.id,
          status: "completed",
          error_message: null,
        }),
      ]),
    );

    const jobStatusRes = await request(app)
      .get(`/api/training/jobs/${jobId}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(jobStatusRes.status).toBe(200);
    expect(jobStatusRes.body.data).toEqual(
      expect.objectContaining({
        id: jobId,
        school_id: null,
        individual_account_id: workspace.individual_account_id,
        started_by: workspace.id,
        status: "completed",
        error_message: null,
      }),
    );

    const otherWorkspace = createIndividualTestWorkspace({
      email: `training-contract-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const crossAccountJobStatusRes = await request(app)
      .get(`/api/training/jobs/${jobId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`);

    expect(crossAccountJobStatusRes.status).toBe(404);
    expect(crossAccountJobStatusRes.body.message).toBe(
      "Training job not found",
    );

    const statsRes = await request(app)
      .get("/api/training/stats")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.trainingSources).toBe(1);
    expect(statsRes.body.data.lastTrainingJob).toEqual(
      expect.objectContaining({
        id: jobId,
        individual_account_id: workspace.individual_account_id,
        started_by: workspace.id,
        status: "completed",
        error_message: null,
      }),
    );
  });

  it("limits training read endpoints to school admins and individual users", async () => {
    const schoolId = `training-read-auth-${Date.now()}`;
    const admin = createTestUser({
      role: "admin",
      school_id: schoolId,
      email: `training-admin-${Date.now()}@example.com`,
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: schoolId,
      email: `training-teacher-${Date.now()}@example.com`,
    });
    const student = createTestUser({
      role: "student",
      school_id: schoolId,
      email: `training-student-${Date.now()}@example.com`,
    });
    const parent = createTestUser({
      role: "parent",
      school_id: schoolId,
      email: `training-parent-${Date.now()}@example.com`,
    });

    try {
      const adminSourcesRes = await request(app)
        .get("/api/training/sources")
        .set("Authorization", `Bearer ${admin.token}`);
      expect(adminSourcesRes.status).toBe(200);

      const blockedEndpoints = [
        "/api/training/sources",
        "/api/training/jobs",
        `/api/training/jobs/${uuidv4()}`,
        "/api/training/stats",
      ];

      for (const user of [teacher, student, parent]) {
        for (const endpoint of blockedEndpoints) {
          const res = await request(app)
            .get(endpoint)
            .set("Authorization", `Bearer ${user.token}`);

          expect(res.status).toBe(403);
        }
      }
    } finally {
      cleanUpSchoolUser(schoolId);
    }
  });

  it("creates individual URL training sources without embedding preflight", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `training-url-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const trainingReadySpy = vi
      .spyOn(conciergeProvider, "assertConciergeTrainingReady")
      .mockRejectedValue(new AppError("Embedding provider unavailable", 503));

    const invalidUrlRes = await request(app)
      .post("/api/training/sources")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        source_type: "url",
        title: "Bad URL reference",
        url: "not-a-url",
      });
    expect(invalidUrlRes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/training/sources")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        source_type: "url",
        title: "External reference",
        url: "https://example.com/reference",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        school_id: null,
        individual_account_id: workspace.individual_account_id,
        source_type: "url",
        title: "External reference",
        url: "https://example.com/reference",
        content: null,
        question: null,
        answer: null,
        status: "active",
        chunk_count: 0,
        embedded: 0,
      }),
    );
    expect(trainingReadySpy).not.toHaveBeenCalled();

    const sourceId = createRes.body.data.id as string;
    expect(
      db.prepare("SELECT id FROM documents WHERE id = ?").get(`src_${sourceId}`),
    ).toBeUndefined();
    expect(
      db.prepare("SELECT id FROM documents WHERE id = ?").get(`qa_${sourceId}`),
    ).toBeUndefined();
  });

  it("updates individual training sources and re-syncs generated knowledge rows", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `training-update-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `training-update-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const trainingReadySpy = vi
      .spyOn(conciergeProvider, "assertConciergeTrainingReady")
      .mockResolvedValue(undefined);

    interface OllamaRequestBody {
      input?: string | string[];
    }

    const parseOllamaBody = (
      body: BodyInit | null | undefined,
    ): OllamaRequestBody => {
      if (typeof body !== "string") {
        return {};
      }

      try {
        return JSON.parse(body) as OllamaRequestBody;
      } catch {
        return {};
      }
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      const requestBody = parseOllamaBody(init?.body);
      if (requestBody.input !== undefined) {
        const embeddingCount = Array.isArray(requestBody.input)
          ? requestBody.input.length
          : 1;
        return new Response(
          JSON.stringify({
            embeddings: Array.from({ length: embeddingCount }, () => [
              0.1, 0.2, 0.3,
            ]),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      return new Response(
        JSON.stringify({
          response: "SUMMARY: Updated source\nTOPICS: training, source",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const textSourceId = uuidv4();
    const textDocId = `src_${textSourceId}`;

    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, status, chunk_count, embedded
       ) VALUES (?, ?, ?, 'text', 'Old source title', 'Old training body', 'active', 1, 1)`,
    ).run(textSourceId, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, 'Old source title', 'Old training body', 'training_text', ?, ?)`,
    ).run(textDocId, null, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO document_chunks (
         id, document_id, chunk_index, content, school_id, individual_account_id
       ) VALUES (?, ?, 0, 'Old training body', ?, ?)`,
    ).run(uuidv4(), textDocId, null, workspace.individual_account_id);

    const textUpdateRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        title: "Updated source title",
        content: "Updated training body with searchable production guidance.",
      });

    expect(textUpdateRes.status).toBe(200);
    expect(textUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: textSourceId,
        title: "Updated source title",
        content: "Updated training body with searchable production guidance.",
        status: "active",
        embedded: 1,
      }),
    );
    expect(textUpdateRes.body.data.chunk_count).toBeGreaterThan(0);

    const updatedTextDocument = db
      .prepare(
        `SELECT title, content, type, individual_account_id
         FROM documents
         WHERE id = ?`,
      )
      .get(textDocId) as
      | {
          title: string;
          content: string;
          type: string;
          individual_account_id: string | null;
        }
      | undefined;
    expect(updatedTextDocument).toEqual({
      title: "Updated source title",
      content: "Updated training body with searchable production guidance.",
      type: "training_text",
      individual_account_id: workspace.individual_account_id,
    });

    const updatedTextChunks = db
      .prepare(
        `SELECT content, individual_account_id
         FROM document_chunks
         WHERE document_id = ? AND individual_account_id = ?
         ORDER BY chunk_index`,
      )
      .all(textDocId, workspace.individual_account_id) as Array<{
      content: string;
      individual_account_id: string | null;
    }>;
    expect(updatedTextChunks.length).toBeGreaterThan(0);
    expect(
      updatedTextChunks.some((chunk) =>
        chunk.content.includes("searchable production guidance"),
      ),
    ).toBe(true);

    const emptyPatchRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({});
    expect(emptyPatchRes.status).toBe(400);
    expect(emptyPatchRes.body.message).toContain(
      "At least one training source field is required",
    );

    const invalidIdRes = await request(app)
      .patch("/api/training/sources/not-a-source-id")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ title: "Invalid source id" });
    expect(invalidIdRes.status).toBe(400);
    expect(invalidIdRes.body.message).toContain("Invalid training source ID");

    const immutableSourceTypeRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ source_type: "url" });
    expect(immutableSourceTypeRes.status).toBe(400);
    expect(immutableSourceTypeRes.body.message).toContain("source_type");

    const mismatchedPayloadRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ question: "Can this text source become a Q&A source?" });
    expect(mismatchedPayloadRes.status).toBe(400);
    expect(mismatchedPayloadRes.body.message).toContain(
      "Payload contains fields for a different source type",
    );

    const crossAccountRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${otherWorkspace.token}`)
      .send({ title: "Cross account update" });
    expect(crossAccountRes.status).toBe(404);

    const missingSourceRes = await request(app)
      .patch(`/api/training/sources/${uuidv4()}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ title: "Missing source update" });
    expect(missingSourceRes.status).toBe(404);

    trainingReadySpy.mockRejectedValueOnce(
      new AppError("Embedding provider unavailable", 503),
    );
    const providerErrorRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ content: "This content should not be persisted." });
    expect(providerErrorRes.status).toBe(503);
    expect(providerErrorRes.body.message).toContain(
      "Embedding provider unavailable",
    );

    const textSourceAfterProviderError = db
      .prepare("SELECT content, source_type FROM training_sources WHERE id = ?")
      .get(textSourceId) as
      | {
          content: string | null;
          source_type: string;
        }
      | undefined;
    expect(textSourceAfterProviderError).toEqual({
      content: "Updated training body with searchable production guidance.",
      source_type: "text",
    });

    const urlSourceId = uuidv4();
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, url, status
       ) VALUES (?, ?, ?, 'url', 'Reference URL', 'https://example.com/reference', 'active')`,
    ).run(urlSourceId, null, workspace.individual_account_id);

    const invalidUrlRes = await request(app)
      .patch(`/api/training/sources/${urlSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ url: "not-a-url" });
    expect(invalidUrlRes.status).toBe(400);
    expect(invalidUrlRes.body.message).toContain("URL must be valid");

    const urlUpdateRes = await request(app)
      .patch(`/api/training/sources/${urlSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        title: "Updated Reference URL",
        url: "https://example.com/updated-reference",
      });
    expect(urlUpdateRes.status).toBe(200);
    expect(urlUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: urlSourceId,
        title: "Updated Reference URL",
        url: "https://example.com/updated-reference",
        source_type: "url",
        chunk_count: 0,
        embedded: 0,
      }),
    );
    expect(
      db.prepare("SELECT id FROM documents WHERE id = ?").get(`src_${urlSourceId}`),
    ).toBeUndefined();
    expect(
      db.prepare("SELECT id FROM documents WHERE id = ?").get(`qa_${urlSourceId}`),
    ).toBeUndefined();

    const qaSourceId = uuidv4();
    const qaDocId = `qa_${qaSourceId}`;
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, question, answer, status
       ) VALUES (?, ?, ?, 'qa_pair', 'Old Q&A', 'Old question?', 'Old answer.', 'active')`,
    ).run(qaSourceId, null, workspace.individual_account_id);

    const qaUpdateRes = await request(app)
      .patch(`/api/training/sources/${qaSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        title: "Updated Q&A",
        question: "How should the assistant answer policy questions?",
        answer: "It should use the edited Q&A source.",
      });

    expect(qaUpdateRes.status).toBe(200);
    expect(qaUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: qaSourceId,
        title: "Updated Q&A",
        question: "How should the assistant answer policy questions?",
        answer: "It should use the edited Q&A source.",
        embedded: 1,
      }),
    );

    const updatedQaDocument = db
      .prepare(
        `SELECT title, content, type, individual_account_id
         FROM documents
         WHERE id = ?`,
      )
      .get(qaDocId) as
      | {
          title: string;
          content: string;
          type: string;
          individual_account_id: string | null;
        }
      | undefined;
    expect(updatedQaDocument).toEqual({
      title: "Q&A: How should the assistant answer policy questions?",
      content:
        "Question: How should the assistant answer policy questions?\nAnswer: It should use the edited Q&A source.",
      type: "qa_pair",
      individual_account_id: workspace.individual_account_id,
    });

    const archiveRes = await request(app)
      .patch(`/api/training/sources/${textSourceId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ status: "archived" });

    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data).toEqual(
      expect.objectContaining({
        id: textSourceId,
        status: "archived",
        chunk_count: 0,
        embedded: 0,
      }),
    );
    expect(
      db.prepare("SELECT id FROM documents WHERE id = ?").get(textDocId),
    ).toBeUndefined();
    expect(
      db
        .prepare(
          "SELECT COUNT(*) as c FROM document_chunks WHERE document_id = ?",
        )
        .get(textDocId),
    ).toEqual({ c: 0 });
  });

  it("refreshes generated individual training documents during full retraining", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `training-refresh-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    interface OllamaRequestBody {
      input?: string | string[];
    }

    const parseOllamaBody = (
      body: BodyInit | null | undefined,
    ): OllamaRequestBody => {
      if (typeof body !== "string") {
        return {};
      }

      try {
        return JSON.parse(body) as OllamaRequestBody;
      } catch {
        return {};
      }
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      const requestBody = parseOllamaBody(init?.body);
      if (requestBody.input !== undefined) {
        const embeddingCount = Array.isArray(requestBody.input)
          ? requestBody.input.length
          : 1;
        return new Response(
          JSON.stringify({
            embeddings: Array.from({ length: embeddingCount }, () => [
              0.4, 0.5, 0.6,
            ]),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      return new Response(
        JSON.stringify({
          response: "SUMMARY: Refreshed training document\nTOPICS: training, refresh",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const textSourceId = uuidv4();
    const qaSourceId = uuidv4();
    const textDocId = `src_${textSourceId}`;
    const qaDocId = `qa_${qaSourceId}`;
    const jobId = uuidv4();
    const qaQuestion = "How should retraining refresh generated Q&A documents?";
    const qaAnswer = "It should refresh the generated document and source metadata.";

    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, status, chunk_count, embedded
       ) VALUES (?, NULL, ?, 'text', 'Fresh operating guide', ?, 'active', 0, 0)`,
    ).run(
      textSourceId,
      workspace.individual_account_id,
      "Use scoped retraining metadata for individual sources.",
    );
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, question, answer, status, chunk_count, embedded
       ) VALUES (?, NULL, ?, 'qa_pair', 'Fresh Q&A', ?, ?, 'active', 0, 0)`,
    ).run(qaSourceId, workspace.individual_account_id, qaQuestion, qaAnswer);
    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id, chunk_count, embedded
       ) VALUES (?, 'Stale text title', 'Stale text content', 'training_text', 'archived', NULL, ?, 0, 0)`,
    ).run(textDocId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id, chunk_count, embedded
       ) VALUES (?, 'Stale Q&A title', 'Stale Q&A content', 'qa_pair', 'archived', NULL, ?, 0, 0)`,
    ).run(qaDocId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO training_jobs (
         id, school_id, individual_account_id, started_by, status
       ) VALUES (?, NULL, ?, ?, 'pending')`,
    ).run(jobId, workspace.individual_account_id, workspace.id);

    const result = await runTrainingJob(
      jobId,
      workspace.individual_account_id,
      workspace.id,
    );

    expect(result.totalDocs).toBe(2);
    expect(result.totalChunks).toBeGreaterThanOrEqual(2);
    expect(result.embeddedChunks).toBeGreaterThanOrEqual(2);

    const refreshedTextDocument = db
      .prepare(
        `SELECT title, content, type, status, chunk_count, embedded, individual_account_id
         FROM documents
         WHERE id = ?`,
      )
      .get(textDocId) as
      | {
          title: string;
          content: string | null;
          type: string | null;
          status: string;
          chunk_count: number;
          embedded: number;
          individual_account_id: string | null;
        }
      | undefined;
    expect(refreshedTextDocument).toEqual(
      expect.objectContaining({
        title: "Fresh operating guide",
        content: "Use scoped retraining metadata for individual sources.",
        type: "training_text",
        status: "active",
        embedded: 1,
        individual_account_id: workspace.individual_account_id,
      }),
    );
    expect(refreshedTextDocument?.chunk_count).toBeGreaterThan(0);

    const refreshedQaDocument = db
      .prepare(
        `SELECT title, content, type, status, chunk_count, embedded, individual_account_id
         FROM documents
         WHERE id = ?`,
      )
      .get(qaDocId) as
      | {
          title: string;
          content: string | null;
          type: string | null;
          status: string;
          chunk_count: number;
          embedded: number;
          individual_account_id: string | null;
        }
      | undefined;
    expect(refreshedQaDocument).toEqual(
      expect.objectContaining({
        title: `Q&A: ${qaQuestion.substring(0, 50)}`,
        content: `Question: ${qaQuestion}\nAnswer: ${qaAnswer}`,
        type: "qa_pair",
        status: "active",
        embedded: 1,
        individual_account_id: workspace.individual_account_id,
      }),
    );
    expect(refreshedQaDocument?.chunk_count).toBeGreaterThan(0);

    const refreshedSources = db
      .prepare(
        `SELECT id, chunk_count, embedded
         FROM training_sources
         WHERE id IN (?, ?)
         ORDER BY id`,
      )
      .all(textSourceId, qaSourceId) as Array<{
      id: string;
      chunk_count: number;
      embedded: number;
    }>;
    expect(refreshedSources).toHaveLength(2);
    expect(refreshedSources.every((source) => source.chunk_count > 0)).toBe(true);
    expect(refreshedSources.every((source) => source.embedded === 1)).toBe(true);

    const refreshedChunk = db
      .prepare(
        `SELECT metadata, individual_account_id
         FROM document_chunks
         WHERE document_id = ?
         ORDER BY chunk_index
         LIMIT 1`,
      )
      .get(textDocId) as
      | { metadata: string | null; individual_account_id: string | null }
      | undefined;
    expect(refreshedChunk?.metadata).toContain('"title":"Fresh operating guide"');
    expect(refreshedChunk?.individual_account_id).toBe(
      workspace.individual_account_id,
    );

    const refreshedJob = db
      .prepare(
        `SELECT status, total_docs, total_chunks, embedded_chunks, individual_account_id
         FROM training_jobs
         WHERE id = ?`,
      )
      .get(jobId) as
      | {
          status: string;
          total_docs: number;
          total_chunks: number;
          embedded_chunks: number;
          individual_account_id: string | null;
        }
      | undefined;
    expect(refreshedJob).toEqual(
      expect.objectContaining({
        status: "completed",
        total_docs: 2,
        individual_account_id: workspace.individual_account_id,
      }),
    );
    expect(refreshedJob?.total_chunks).toBe(result.totalChunks);
    expect(refreshedJob?.embedded_chunks).toBe(result.embeddedChunks);
  });

  it("reports missing-model status after auto-start if Ollama comes up without the configured model", async () => {
    const spawnMock = vi
      .spyOn(conciergeProvider.conciergeProviderRuntime, "spawnOllama")
      .mockImplementation(spawnShortLivedProcess);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementationOnce(async () => {
        throw new Error("offline");
      })
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ models: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const result = await conciergeProvider.startConciergeProvider();

    expect(spawnMock).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalled();
    expect(result.providerStatus).toBe("missing_model");
    expect(result.manualCommand).toBe("ollama pull qwen2.5-coder:1.5b");
  });

  it("reports offline status if local Ollama auto-start fails", async () => {
    vi.spyOn(
      conciergeProvider.conciergeProviderRuntime,
      "spawnOllama",
    ).mockImplementation(spawnFailingProcess);
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      throw new Error("offline");
    });

    const result = await conciergeProvider.startConciergeProvider();

    expect(result.providerStatus).toBe("offline");
    expect(result.ready).toBe(false);
    expect(result.manualCommand).toBe("ollama serve");
  });

  it("reports connected status after auto-start when Ollama and the configured model become available", async () => {
    vi.spyOn(
      conciergeProvider.conciergeProviderRuntime,
      "spawnOllama",
    ).mockImplementation(spawnShortLivedProcess);
    vi.spyOn(globalThis, "fetch")
      .mockImplementationOnce(async () => {
        throw new Error("offline");
      })
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            models: [{ name: "qwen2.5-coder:1.5b" }],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ embeddings: [[0.1, 0.2]] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const result = await conciergeProvider.startConciergeProvider();

    expect(result.providerStatus).toBe("connected");
    expect(result.ready).toBe(true);
    expect(result.capabilities).toEqual({
      chat: true,
      training: true,
    });
  });

  it("returns individual notifications, search results, security sessions, and a non-binary completion score", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `signals-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `other-signals-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    db.prepare(
      `UPDATE users
       SET phone = ?
       WHERE id = ?`,
    ).run("+1 555 0100", workspace.id);

    const documentId = uuidv4();
    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, 'Workspace guide', 'Helpful personal workspace guide', 'note', ?, ?)`,
    ).run(
      documentId,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, school_id, individual_account_id)
       VALUES (?, ?, 'Guide discussion', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO training_sources
        (id, school_id, individual_account_id, source_type, title, content, embedded)
       VALUES (?, ?, ?, 'text', 'Guide source', 'Guide source body', 1)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );
    const privateNotificationId = uuidv4();
    const workspaceNotificationId = uuidv4();
    const otherNotificationId = uuidv4();
    const workspaceSessionId = uuidv4();
    const otherSessionId = uuidv4();

    db.prepare(
      `INSERT INTO notifications
        (id, user_id, title, message, type, read, link, school_id, individual_account_id)
       VALUES (?, ?, 'Private alert', 'Personal notification', 'info', 0, '/i/billing/plan', ?, ?)`,
    ).run(
      privateNotificationId,
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications
        (id, user_id, title, message, type, read, school_id, individual_account_id)
       VALUES (?, NULL, 'Workspace alert', 'Shared notification', 'warning', 0, ?, ?)`,
    ).run(
      workspaceNotificationId,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications
        (id, user_id, title, message, type, read, school_id, individual_account_id)
       VALUES (?, ?, 'Other alert', 'Other workspace notification', 'info', 0, ?, ?)`,
    ).run(
      otherNotificationId,
      otherWorkspace.id,
      null,
      otherWorkspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO session_registry
        (id, user_id, school_id, individual_account_id, refresh_token_hash, ip_address, user_agent, created_at, last_seen_at, expires_at)
       VALUES (?, ?, NULL, ?, ?, '127.0.0.1', 'Vitest Browser', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, datetime('now', '+30 days'))`,
    ).run(
      workspaceSessionId,
      workspace.id,
      workspace.individual_account_id,
      `hash-${workspaceSessionId}`,
    );
    db.prepare(
      `INSERT INTO session_registry
        (id, user_id, school_id, individual_account_id, refresh_token_hash, ip_address, user_agent, created_at, last_seen_at, expires_at)
       VALUES (?, ?, NULL, ?, ?, '127.0.0.2', 'Other Browser', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, datetime('now', '+30 days'))`,
    ).run(
      otherSessionId,
      otherWorkspace.id,
      otherWorkspace.individual_account_id,
      `hash-${otherSessionId}`,
    );

    const notificationsRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(notificationsRes.status).toBe(200);
    expect(notificationsRes.body.data).toHaveLength(2);
    expect(notificationsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: privateNotificationId,
          read: false,
          link: "/i/billing/plan",
          school_id: null,
          individual_account_id: workspace.individual_account_id,
        }),
        expect.objectContaining({
          id: workspaceNotificationId,
          user_id: null,
          read: false,
          school_id: null,
          individual_account_id: workspace.individual_account_id,
        }),
      ]),
    );

    const markOneReadRes = await request(app)
      .patch(`/api/notifications/${privateNotificationId}/read`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(markOneReadRes.status).toBe(200);

    const missingNotificationRes = await request(app)
      .patch(`/api/notifications/${uuidv4()}/read`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(missingNotificationRes.status).toBe(404);

    const markReadRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(markReadRes.status).toBe(200);

    const crossAccountDeleteRes = await request(app)
      .delete(`/api/notifications/${otherNotificationId}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(crossAccountDeleteRes.status).toBe(404);

    const missingDeleteRes = await request(app)
      .delete(`/api/notifications/${uuidv4()}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(missingDeleteRes.status).toBe(404);

    const deletePrivateRes = await request(app)
      .delete(`/api/notifications/${privateNotificationId}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(deletePrivateRes.status).toBe(200);
    expect(deletePrivateRes.body.status).toBe("success");

    const afterDeleteNotificationsRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(afterDeleteNotificationsRes.status).toBe(200);
    expect(afterDeleteNotificationsRes.body.data).toHaveLength(1);
    expect(afterDeleteNotificationsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: workspaceNotificationId,
          individual_account_id: workspace.individual_account_id,
        }),
      ]),
    );
    expect(afterDeleteNotificationsRes.body.data).toEqual(
      expect.not.arrayContaining([
        expect.objectContaining({
          id: privateNotificationId,
        }),
      ]),
    );

    const searchRes = await request(app)
      .get("/api/search")
      .query({ q: "guide" })
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(searchRes.status).toBe(200);
    expect(
      searchRes.body.data.some(
        (item: { path: string }) =>
          item.path === `/i/documents/library/${documentId}`,
      ),
    ).toBe(true);

    const sessionsRes = await request(app)
      .get("/api/settings/security/sessions")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data).toHaveLength(1);
    expect(sessionsRes.body.data[0].individual_account_id).toBe(
      workspace.individual_account_id,
    );

    const invalidSessionDeleteRes = await request(app)
      .delete("/api/settings/security/sessions/not-a-session")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(invalidSessionDeleteRes.status).toBe(400);
    expect(invalidSessionDeleteRes.body.message).toContain(
      "Invalid session ID",
    );

    const crossAccountSessionDeleteRes = await request(app)
      .delete(`/api/settings/security/sessions/${otherSessionId}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(crossAccountSessionDeleteRes.status).toBe(404);

    const deleteSessionRes = await request(app)
      .delete(`/api/settings/security/sessions/${workspaceSessionId}`)
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(deleteSessionRes.status).toBe(200);
    expect(deleteSessionRes.body.status).toBe("success");

    const revokedSession = db
      .prepare(
        `SELECT revoked_at
         FROM session_registry
         WHERE id = ? AND individual_account_id = ?`,
      )
      .get(workspaceSessionId, workspace.individual_account_id) as
      | { revoked_at: string | null }
      | undefined;
    expect(revokedSession?.revoked_at).toBeTruthy();

    const statsRes = await request(app)
      .get("/api/auth/me/stats")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.documents).toBe(1);
    expect(statsRes.body.data.completion_rate).toBeGreaterThan(30);
    expect(statsRes.body.data.completion_rate).toBeLessThan(100);
  });

  it("supports markdown knowledge ingestion and partial profile updates for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `profile-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const emptyProfileRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({});

    expect(emptyProfileRes.status).toBe(400);
    expect(emptyProfileRes.body.message).toContain(
      "At least one profile field is required",
    );

    const invalidAvatarRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ avatar_url: "javascript:alert(1)" });

    expect(invalidAvatarRes.status).toBe(400);
    expect(invalidAvatarRes.body.message).toContain(
      "Avatar URL must be a valid",
    );

    const profileRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        phone: "+1 555 1212",
        avatar_url: "/uploads/avatars/profile-test.png",
      });

    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.phone).toBe("+1 555 1212");
    expect(profileRes.body.data.avatar_url).toBe(
      "/uploads/avatars/profile-test.png",
    );
    expect(profileRes.body.data.email).toBe(workspace.email);

    const clearPhoneRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ phone: null });

    expect(clearPhoneRes.status).toBe(200);
    expect(clearPhoneRes.body.data.phone).toBeNull();

    const clearedPhone = db
      .prepare("SELECT phone FROM users WHERE id = ?")
      .get(workspace.id) as { phone: string | null } | undefined;

    expect(clearedPhone?.phone).toBeNull();

    const billingCustomerId = uuidv4();
    db.prepare(
      `INSERT INTO billing_customers (
         id,
         school_id,
         individual_account_id,
         provider,
         provider_customer_id,
         email,
         name,
         default_payment_method_id
       ) VALUES (?, NULL, ?, 'stripe', ?, ?, ?, NULL)`,
    ).run(
      billingCustomerId,
      workspace.individual_account_id,
      `cus_profile_${uuidv4()}`,
      "old-billing@example.com",
      "Old Billing Customer",
    );

    const updatedEmail = `profile-sync-${Date.now()}@example.com`;
    const updatedName = "Profile Identity Sync";
    const identityRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        name: updatedName,
        email: updatedEmail.toUpperCase(),
      });

    expect(identityRes.status).toBe(200);
    expect(identityRes.body.data.name).toBe(updatedName);
    expect(identityRes.body.data.email).toBe(updatedEmail);

    const syncedAccount = db
      .prepare(
        `SELECT display_name, billing_email
         FROM individual_accounts
         WHERE id = ? AND user_id = ?`,
      )
      .get(workspace.individual_account_id, workspace.id) as
      | {
          display_name: string;
          billing_email: string;
        }
      | undefined;

    expect(syncedAccount).toEqual({
      display_name: updatedName,
      billing_email: updatedEmail,
    });

    const syncedBillingCustomer = db
      .prepare(
        `SELECT name, email
         FROM billing_customers
         WHERE id = ? AND individual_account_id = ?`,
      )
      .get(billingCustomerId, workspace.individual_account_id) as
      | {
          name: string | null;
          email: string | null;
        }
      | undefined;

    expect(syncedBillingCustomer).toEqual({
      name: updatedName,
      email: updatedEmail,
    });

    const overviewRes = await request(app)
      .get("/api/individual/overview")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.account.display_name).toBe(updatedName);
    expect(overviewRes.body.data.account.billing_email).toBe(updatedEmail);

    const billingRes = await request(app)
      .get("/api/individual/billing")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(billingRes.status).toBe(200);
    expect(billingRes.body.data.account.display_name).toBe(updatedName);
    expect(billingRes.body.data.account.billing_email).toBe(updatedEmail);

    const subscriptionRes = await request(app)
      .get("/api/individual/billing/subscription")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(subscriptionRes.status).toBe(200);
    expect(subscriptionRes.body.data.customer).toEqual(
      expect.objectContaining({
        id: billingCustomerId,
        email: updatedEmail,
        name: updatedName,
      }),
    );

    const walletRes = await request(app)
      .get("/api/individual/apps/wallet")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(walletRes.status).toBe(200);
    expect(walletRes.body.data.featured.subtitle).toBe(updatedName);
    expect(walletRes.body.data.overview).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "wallet-overview-billing",
          subtitle: updatedEmail,
        }),
        expect.objectContaining({
          id: "wallet-overview-support",
          subtitle: updatedEmail,
        }),
      ]),
    );
    expect(walletRes.body.data.cards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "wallet-card-payment-method",
          subtitle: updatedName,
        }),
        expect.objectContaining({
          id: "wallet-card-customer",
          subtitle: updatedEmail,
        }),
      ]),
    );

    const clearAvatarRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ avatar_url: "" });

    expect(clearAvatarRes.status).toBe(200);
    expect(clearAvatarRes.body.data.avatar_url).toBeNull();

    const ingestRes = await request(app)
      .post("/api/concierge/ingest/file")
      .set("Authorization", `Bearer ${workspace.token}`)
      .field("title", "Workspace handbook")
      .field("type", "knowledge")
      .attach(
        "file",
        Buffer.from(
          "# Workspace handbook\n\nThis markdown file verifies ingestion works for individuals.",
        ),
        {
          filename: "workspace-handbook.md",
          contentType: "text/markdown",
        },
      );

    expect(ingestRes.status).toBe(201);
    expect(ingestRes.body.data.title).toBe("Workspace handbook");

    const ingestedDocument = db
      .prepare(
        "SELECT id, school_id, individual_account_id, type FROM documents WHERE id = ?",
      )
      .get(ingestRes.body.data.id) as
      | {
          id: string;
          school_id: string | null;
          individual_account_id: string | null;
          type: string | null;
        }
      | undefined;

    expect(ingestedDocument).toBeDefined();
    expect(ingestedDocument?.school_id).toBeNull();
    expect(ingestedDocument?.individual_account_id).toBe(
      workspace.individual_account_id,
    );
    expect(ingestedDocument?.type).toBe("knowledge");
  });

  it("blocks non-individual roles from accessing individual routes", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: `test-admin-school-${Date.now()}`,
      email: `admin-${Date.now()}@example.com`,
    });

    try {
      const res = await request(app)
        .get("/api/individual/overview")
        .set("Authorization", `Bearer ${admin.token}`);

      expect(res.status).toBe(403);
    } finally {
      if (admin.school_id) cleanUpSchoolUser(admin.school_id);
    }
  });
});

function cleanUpSchoolUser(schoolId: string) {
  db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
}
