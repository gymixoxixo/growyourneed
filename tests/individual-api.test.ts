import request from "supertest";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import * as conciergeProvider from "../backend/services/concierge-provider";
import authRouter from "../backend/routes/auth";
import conciergeRouter from "../backend/routes/concierge";
import documentsRouter from "../backend/routes/documents";
import individualRouter from "../backend/routes/individual";
import notificationsRouter from "../backend/routes/notifications";
import searchRouter from "../backend/routes/search";
import securityRouter from "../backend/routes/security";
import supportRouter from "../backend/routes/support";
import trainingRouter from "../backend/routes/training";
import { AppError } from "../backend/utils/error-handler";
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
    app = buildApp(
      { path: "/api/auth", router: authRouter },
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
    createdAccountIds.add(workspace.individual_account_id);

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
       ) VALUES (?, ?, 'Read alert', 'This one is already read', 'info', 1, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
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

  it("registers and logs in direct individuals without writing any school ownership", async () => {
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
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.school_id).toBeNull();
    expect(createRes.body.data.individual_account_id).toBe(
      workspace.individual_account_id,
    );

    const documentId = createRes.body.data.id as string;

    const updateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        title: "Updated passport checklist",
        content: "Bring your ID, supporting note, and photo copy.",
        type: "plan",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.title).toBe("Updated passport checklist");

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

    const emptyListRes = await request(app)
      .get("/api/documents")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(emptyListRes.body.data).toHaveLength(0);
  });

  it("preserves individual support categories and priorities across ticket lifecycle updates", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `support-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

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
    expect(listRes.body.data[0].priority).toBe("urgent");

    const deleteRes = await request(app)
      .delete(`/api/support/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(deleteRes.status).toBe(200);

    const emptyListRes = await request(app)
      .get("/api/support/tickets")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(emptyListRes.body.data).toHaveLength(0);
  });

  it("returns assistant conversation metadata, feedback, and knowledge analytics for individual workspaces", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `assistant-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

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

  it("reports missing-model status after auto-start if Ollama comes up without the configured model", async () => {
    const spawnMock = vi
      .spyOn(conciergeProvider.conciergeProviderRuntime, "spawnOllama")
      .mockImplementation(
        () =>
          ({
            once: vi.fn(),
            unref: vi.fn(),
          }) as unknown as ReturnType<
            typeof conciergeProvider.conciergeProviderRuntime.spawnOllama
          >,
      );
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
    vi.spyOn(conciergeProvider.conciergeProviderRuntime, "spawnOllama").mockImplementation(
      () =>
        ({
          once: vi.fn((event: string, callback: (error: Error) => void) => {
            if (event === "error") {
              callback(new Error("spawn failed"));
            }
          }),
          unref: vi.fn(),
        }) as unknown as ReturnType<
          typeof conciergeProvider.conciergeProviderRuntime.spawnOllama
        >,
    );
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      throw new Error("offline");
    });

    const result = await conciergeProvider.startConciergeProvider();

    expect(result.providerStatus).toBe("offline");
    expect(result.ready).toBe(false);
    expect(result.manualCommand).toBe("ollama serve");
  });

  it("reports connected status after auto-start when Ollama and the configured model become available", async () => {
    vi.spyOn(conciergeProvider.conciergeProviderRuntime, "spawnOllama").mockImplementation(
      () =>
        ({
          once: vi.fn(),
          unref: vi.fn(),
        }) as unknown as ReturnType<
          typeof conciergeProvider.conciergeProviderRuntime.spawnOllama
        >,
    );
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
    createdAccountIds.add(workspace.individual_account_id);

    db.prepare(
      `UPDATE users
       SET phone = ?
       WHERE id = ?`,
    ).run("+1 555 0100", workspace.id);

    db.prepare(
      `INSERT INTO documents (id, title, content, type, school_id, individual_account_id)
       VALUES (?, 'Workspace guide', 'Helpful personal workspace guide', 'note', ?, ?)`,
    ).run(
      uuidv4(),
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
    db.prepare(
      `INSERT INTO notifications
        (id, user_id, title, message, type, read, school_id, individual_account_id)
       VALUES (?, ?, 'Private alert', 'Personal notification', 'info', 0, ?, ?)`,
    ).run(
      uuidv4(),
      workspace.id,
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO notifications
        (id, user_id, title, message, type, read, school_id, individual_account_id)
       VALUES (?, NULL, 'Workspace alert', 'Shared notification', 'warning', 0, ?, ?)`,
    ).run(
      uuidv4(),
      null,
      workspace.individual_account_id,
    );
    db.prepare(
      `INSERT INTO session_registry
        (id, user_id, school_id, individual_account_id, refresh_token_hash, ip_address, user_agent, created_at, last_seen_at, expires_at)
       VALUES (?, ?, NULL, ?, ?, '127.0.0.1', 'Vitest Browser', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, datetime('now', '+30 days'))`,
    ).run(
      uuidv4(),
      workspace.id,
      workspace.individual_account_id,
      `hash-${Date.now()}`,
    );

    const notificationsRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(notificationsRes.status).toBe(200);
    expect(notificationsRes.body.data).toHaveLength(2);

    const markReadRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(markReadRes.status).toBe(200);

    const searchRes = await request(app)
      .get("/api/search")
      .query({ q: "guide" })
      .set("Authorization", `Bearer ${workspace.token}`);
    expect(searchRes.status).toBe(200);
    expect(
      searchRes.body.data.some(
        (item: { path: string }) => item.path === "/i/documents/library",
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

    const profileRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ phone: "+1 555 1212" });

    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.phone).toBe("+1 555 1212");
    expect(profileRes.body.data.email).toBe(workspace.email);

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
