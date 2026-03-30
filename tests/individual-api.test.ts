import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import individualRouter from "../backend/routes/individual";
import {
  buildApp,
  cleanupSchoolWorkspace,
  createIndividualTestWorkspace,
  createTestUser,
} from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdAccountIds = new Set<string>();

describe("Individual API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/individual", router: individualRouter });
  });

  afterEach(() => {
    for (const accountId of createdAccountIds) {
      cleanupSchoolWorkspace(accountId);
    }
    createdAccountIds.clear();
  });

  it("returns overview metrics for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `overview-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Checklist",
      "First note",
      "note",
      workspace.individual_account_id,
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
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Need help', 'general', 'Medium', 'Please assist', 'open', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Unread alert', 'You have an unread alert', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Read alert', 'This one is already read', 'info', 1, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      "First chat",
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, embedded
       ) VALUES (?, ?, ?, 'text', 'Knowledge source', 'Source body', 1)`,
    ).run(
      uuidv4(),
      workspace.individual_account_id,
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
      workspace.individual_account_id,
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
    expect(res.body.data.counts.unread_notifications).toBe(1);
    expect(res.body.data.counts.ai_conversations).toBe(1);
    expect(res.body.data.counts.training_sources).toBe(1);
    expect(res.body.data.member_since.days).toBeGreaterThanOrEqual(0);
    expect(res.body.data.recent_activity.length).toBeGreaterThanOrEqual(1);
  });

  it("returns billing usage and event history for an individual workspace", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `billing-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Billing note",
      "Track usage",
      "note",
      workspace.individual_account_id,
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
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing help', 'billing', 'Medium', 'Need invoice help', 'open', ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, embedded
       ) VALUES (?, ?, ?, 'text', 'Billing source', 'Source body', 1)`,
    ).run(
      uuidv4(),
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing alert', 'Plan changed', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, school_id, individual_account_id
       ) VALUES (?, ?, 'Billing reminder', 'Card expiring', 'warning', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      workspace.individual_account_id,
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
    expect(res.body.data.usage.tickets).toBe(1);
    expect(res.body.data.usage.training_sources).toBe(1);
    expect(res.body.data.usage.notifications).toBe(2);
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
