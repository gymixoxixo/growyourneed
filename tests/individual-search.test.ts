import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import individualRouter from "../backend/routes/individual";
import searchRouter from "../backend/routes/search";
import {
  individualSearchQueryMaxLength,
  type IndividualSearchResultItem,
} from "../shared/individual";
import {
  buildApp,
  cleanupIndividualWorkspace,
  createIndividualTestWorkspace,
  createTestUser,
} from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdAccountIds = new Set<string>();
const createdHelpArticleIds = new Set<string>();

describe("Individual workspace search", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/search", router: searchRouter },
      { path: "/api/individual", router: individualRouter },
    );
  });

  afterEach(() => {
    for (const articleId of createdHelpArticleIds) {
      db.prepare("DELETE FROM help_articles WHERE id = ?").run(articleId);
    }
    createdHelpArticleIds.clear();
    for (const accountId of createdAccountIds) {
      cleanupIndividualWorkspace(accountId);
    }
    createdAccountIds.clear();
  });

  it("returns route-backed conversations, support, finance, and footer saved-item results scoped to the individual account", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `search-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `search-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const supportTicketId = uuidv4();
    const conversationId = uuidv4();
    const documentId = uuidv4();
    const sourceId = uuidv4();
    const clientId = uuidv4();
    const invoiceId = uuidv4();
    const templateId = uuidv4();
    const savedItemId = uuidv4();
    const notificationId = uuidv4();
    const accountNotificationId = uuidv4();
    const hiddenSameAccountNotificationId = uuidv4();
    const otherNotificationId = uuidv4();
    const helpArticleId = uuidv4();
    const hiddenHelpArticleId = uuidv4();
    const helpArticleSlug = `atlas-help-${uuidv4()}`;
    const hiddenHelpArticleSlug = `atlas-hidden-help-${uuidv4()}`;
    const otherConversationId = uuidv4();
    const otherDocumentId = uuidv4();
    const otherSourceId = uuidv4();
    const otherClientId = uuidv4();
    const otherTemplateId = uuidv4();
    const otherSavedItemId = uuidv4();
    const otherUserInWorkspace = createTestUser({
      role: "individual",
      school_id: null,
      individual_account_id: workspace.individual_account_id,
      email: `search-hidden-user-${Date.now()}@example.com`,
      name: "Hidden Same Account User",
    });

    db.prepare(
      `INSERT INTO support_tickets (
         id, user_id, subject, category, priority, message, status, school_id, individual_account_id
       ) VALUES (?, ?, ?, 'general', 'Medium', ?, 'open', NULL, ?)`,
    ).run(
      supportTicketId,
      workspace.id,
      "Atlas onboarding support",
      "Need help with the Atlas onboarding flow.",
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, ?, NULL, ?)`,
    ).run(
      conversationId,
      workspace.id,
      "Atlas assistant plan",
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO conversations (
         id, user_id, title, school_id, individual_account_id
       ) VALUES (?, ?, ?, NULL, ?)`,
    ).run(
      otherConversationId,
      otherWorkspace.id,
      "Atlas hidden assistant plan",
      otherWorkspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id
       ) VALUES (?, ?, ?, 'note', 'active', NULL, ?)`,
    ).run(
      documentId,
      "Atlas workspace guide",
      "A scoped Atlas document for search deep linking.",
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id
       ) VALUES (?, ?, ?, 'note', 'active', NULL, ?)`,
    ).run(
      otherDocumentId,
      "Atlas hidden workspace guide",
      "A hidden Atlas document from another account.",
      otherWorkspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, embedded
       ) VALUES (?, NULL, ?, 'text', ?, ?, 1)`,
    ).run(
      sourceId,
      workspace.individual_account_id,
      "Atlas knowledge source",
      "Atlas knowledge source body",
    );

    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, embedded
       ) VALUES (?, NULL, ?, 'text', ?, ?, 1)`,
    ).run(
      otherSourceId,
      otherWorkspace.individual_account_id,
      "Atlas hidden knowledge source",
      "Hidden Atlas knowledge source body",
    );

    db.prepare(
      `INSERT INTO finance_clients (
         id, individual_account_id, name, email, phone
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      clientId,
      workspace.individual_account_id,
      "Atlas Client",
      "atlas-client@example.com",
      "+1 555 0300",
    );

    db.prepare(
      `INSERT INTO finance_invoices (
         id, invoice_number, client_id, individual_account_id, status, total_amount, currency
       ) VALUES (?, ?, ?, ?, 'draft', 420, 'USD')`,
    ).run(
      invoiceId,
      "ATLAS-001",
      clientId,
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO finance_templates (
         id, individual_account_id, name, subject, body_html
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      templateId,
      workspace.individual_account_id,
      "Atlas proposal template",
      "Atlas proposal",
      "Hello Atlas Client",
    );

    db.prepare(
      `INSERT INTO finance_clients (
         id, individual_account_id, name, email, phone
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      otherClientId,
      otherWorkspace.individual_account_id,
      "Atlas Hidden Client",
      "hidden-atlas@example.com",
      "+1 555 0400",
    );

    db.prepare(
      `INSERT INTO finance_templates (
         id, individual_account_id, name, subject, body_html
       ) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      otherTemplateId,
      otherWorkspace.individual_account_id,
      "Atlas hidden proposal template",
      "Atlas hidden proposal",
      "Hidden Atlas template body",
    );

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, 'warning', 0, NULL, NULL, ?)`,
    ).run(
      notificationId,
      workspace.id,
      "Atlas account alert",
      "Atlas billing reminder needs review.",
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id, individual_account_id
       ) VALUES (?, NULL, ?, ?, 'info', 1, NULL, NULL, ?)`,
    ).run(
      accountNotificationId,
      "Atlas workspace notice",
      "Atlas workspace-wide update is available.",
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, 'info', 0, NULL, NULL, ?)`,
    ).run(
      hiddenSameAccountNotificationId,
      otherUserInWorkspace.id,
      "Atlas hidden same-account alert",
      "Another user owns this Atlas notification.",
      workspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id, individual_account_id
       ) VALUES (?, ?, ?, ?, 'info', 0, NULL, NULL, ?)`,
    ).run(
      otherNotificationId,
      otherWorkspace.id,
      "Atlas hidden account alert",
      "Other account Atlas notification.",
      otherWorkspace.individual_account_id,
    );

    db.prepare(
      `INSERT INTO individual_footer_saved_items (
         id, individual_account_id, app_id, tab_id, external_id, title, subtitle, metadata_json
       ) VALUES (?, ?, 'media', 'movies', 'movie_atlas', ?, ?, ?)`,
    ).run(
      savedItemId,
      workspace.individual_account_id,
      "Atlas saved movie",
      "Media shortlist",
      JSON.stringify({ badge: "saved", meta_primary: "Atlas shelf" }),
    );

    db.prepare(
      `INSERT INTO individual_footer_saved_items (
         id, individual_account_id, app_id, tab_id, external_id, title, subtitle, metadata_json
       ) VALUES (?, ?, 'media', 'movies', 'movie_hidden_atlas', ?, ?, ?)`,
    ).run(
      otherSavedItemId,
      otherWorkspace.individual_account_id,
      "Atlas hidden saved movie",
      "Hidden media shortlist",
      JSON.stringify({ badge: "hidden" }),
    );

    db.prepare(
      `INSERT INTO help_articles (
         id, school_id, audience, slug, title, summary, body_markdown, category, icon, sort_order, is_published
       ) VALUES (?, NULL, 'individual', ?, ?, ?, ?, 'support', 'life-buoy', 20, 1)`,
    ).run(
      helpArticleId,
      helpArticleSlug,
      "Atlas support guide",
      "Searchable Atlas help article",
      "Use the Atlas support guide to understand workspace help.",
    );
    createdHelpArticleIds.add(helpArticleId);

    db.prepare(
      `INSERT INTO help_articles (
         id, school_id, audience, slug, title, summary, body_markdown, category, icon, sort_order, is_published
       ) VALUES (?, NULL, 'individual', ?, ?, ?, ?, 'support', 'life-buoy', 21, 0)`,
    ).run(
      hiddenHelpArticleId,
      hiddenHelpArticleSlug,
      "Atlas hidden support guide",
      "This hidden Atlas article should not be searchable",
      "Unpublished Atlas help content.",
    );
    createdHelpArticleIds.add(hiddenHelpArticleId);

    const res = await request(app)
      .get("/api/search")
      .query({ q: "atlas" })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");

    const results = res.body.data as IndividualSearchResultItem[];
    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: documentId,
          type: "document",
          path: `/i/documents/library/${documentId}`,
          description: "note",
        }),
        expect.objectContaining({
          id: conversationId,
          type: "conversation",
          path: `/i/assistant/chat/${conversationId}`,
          description: "Assistant conversation",
        }),
        expect.objectContaining({
          id: sourceId,
          type: "knowledge",
          path: `/i/assistant/knowledge/${sourceId}`,
          description: "text",
        }),
        expect.objectContaining({
          id: supportTicketId,
          type: "support-ticket",
          path: `/i/support/tickets/${supportTicketId}`,
          description: "general / open",
        }),
        expect.objectContaining({
          id: clientId,
          type: "finance-client",
          email: "atlas-client@example.com",
          path: `/i/finance/clients/${clientId}`,
          description: "+1 555 0300",
        }),
        expect.objectContaining({
          id: invoiceId,
          type: "finance-invoice",
          email: "atlas-client@example.com",
          path: `/i/finance/invoices/${invoiceId}`,
          description: "Atlas Client / draft",
        }),
        expect.objectContaining({
          id: templateId,
          type: "finance-template",
          path: `/i/finance/templates/${templateId}`,
          description: "Atlas proposal",
        }),
        expect.objectContaining({
          id: savedItemId,
          type: "footer-saved-item",
          path: `/i/apps/media/movies?savedItem=${savedItemId}`,
          description: "media / movies / Media shortlist",
        }),
        expect.objectContaining({
          id: notificationId,
          type: "notification",
          path: `/i/home/notifications?notification=${notificationId}`,
          description:
            "Unread notification / Atlas billing reminder needs review.",
        }),
        expect.objectContaining({
          id: accountNotificationId,
          type: "notification",
          path: `/i/home/notifications?notification=${accountNotificationId}`,
          description:
            "Read notification / Atlas workspace-wide update is available.",
        }),
        expect.objectContaining({
          id: helpArticleId,
          type: "help-article",
          path: `/i/support/help/${helpArticleSlug}`,
          description: "support / Searchable Atlas help article",
        }),
      ]),
    );
    expect(results.map((result) => result.id)).not.toContain(otherDocumentId);
    expect(results.map((result) => result.id)).not.toContain(otherConversationId);
    expect(results.map((result) => result.id)).not.toContain(otherSourceId);
    expect(results.map((result) => result.id)).not.toContain(otherClientId);
    expect(results.map((result) => result.id)).not.toContain(otherTemplateId);
    expect(results.map((result) => result.id)).not.toContain(otherSavedItemId);
    expect(results.map((result) => result.id)).not.toContain(
      hiddenSameAccountNotificationId,
    );
    expect(results.map((result) => result.id)).not.toContain(otherNotificationId);
    expect(results.map((result) => result.id)).not.toContain(hiddenHelpArticleId);

    const articleRes = await request(app)
      .get(`/api/individual/help/articles/${helpArticleSlug}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(articleRes.status).toBe(200);
    expect(articleRes.body.status).toBe("success");
    expect(articleRes.body.data).toEqual(
      expect.objectContaining({
        id: helpArticleId,
        slug: helpArticleSlug,
        title: "Atlas support guide",
      }),
    );

    const hiddenArticleRes = await request(app)
      .get(`/api/individual/help/articles/${hiddenHelpArticleSlug}`)
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(hiddenArticleRes.status).toBe(404);

    const invalidArticleRes = await request(app)
      .get("/api/individual/help/articles/Atlas_Invalid")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(invalidArticleRes.status).toBe(400);

    const analyticsRows = db
      .prepare(
        `SELECT
           school_id,
           individual_account_id,
           query,
           results_count,
           top_score,
           search_method,
           response_time_ms
         FROM search_analytics
         WHERE individual_account_id = ?`,
      )
      .all(workspace.individual_account_id) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
      query: string;
      results_count: number;
      top_score: number | null;
      search_method: string | null;
      response_time_ms: number | null;
    }>;

    expect(analyticsRows).toEqual([
      expect.objectContaining({
        school_id: null,
        individual_account_id: workspace.individual_account_id,
        query: "atlas",
        results_count: results.length,
        search_method: "workspace_global",
      }),
    ]);
    expect(analyticsRows[0]?.top_score).toBeGreaterThan(0);
    expect(analyticsRows[0]?.top_score).toBeLessThanOrEqual(1);
    expect(analyticsRows[0]?.response_time_ms).toBeGreaterThanOrEqual(0);
    expect(
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM search_analytics
           WHERE individual_account_id = ?`,
        )
        .get(otherWorkspace.individual_account_id),
    ).toEqual({ count: 0 });
  });

  it("returns an empty result set for missing and too-short search terms", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `search-empty-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const missingQueryResponse = await request(app)
      .get("/api/search")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(missingQueryResponse.status).toBe(200);
    expect(missingQueryResponse.body).toEqual({
      status: "success",
      data: [],
    });

    const shortQueryResponse = await request(app)
      .get("/api/search")
      .query({ q: "a" })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(shortQueryResponse.status).toBe(200);
    expect(shortQueryResponse.body).toEqual({
      status: "success",
      data: [],
    });

    expect(
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM search_analytics
           WHERE individual_account_id = ?`,
        )
        .get(workspace.individual_account_id),
    ).toEqual({ count: 0 });
  });

  it("rejects search terms over the shared maximum length", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `search-long-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const res = await request(app)
      .get("/api/search")
      .query({ q: "a".repeat(individualSearchQueryMaxLength + 1) })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(400);
    expect(res.body.status).toBe("fail");
    expect(res.body.message).toContain(
      `Search query must be ${individualSearchQueryMaxLength} characters or fewer`,
    );
  });

  it("accepts search terms at the shared maximum length", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `search-max-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const res = await request(app)
      .get("/api/search")
      .query({ q: "a".repeat(individualSearchQueryMaxLength) })
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toEqual([]);

    const analyticsRow = db
      .prepare(
        `SELECT query, results_count, top_score, search_method
         FROM search_analytics
         WHERE individual_account_id = ?`,
      )
      .get(workspace.individual_account_id) as
      | {
          query: string;
          results_count: number;
          top_score: number | null;
          search_method: string | null;
        }
      | undefined;

    expect(analyticsRow).toEqual({
      query: "a".repeat(individualSearchQueryMaxLength),
      results_count: 0,
      top_score: 0,
      search_method: "workspace_global",
    });
  });
});
