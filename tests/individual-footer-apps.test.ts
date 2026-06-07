import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import individualRouter from "../backend/routes/individual";
import { buildApp, cleanupIndividualWorkspace, createIndividualTestWorkspace } from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdAccountIds = new Set<string>();

describe("Individual footer apps", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/individual", router: individualRouter });
  });

  afterEach(() => {
    for (const accountId of createdAccountIds) {
      cleanupIndividualWorkspace(accountId);
    }
    createdAccountIds.clear();
  });

  it("returns an honest unavailable state for external footer apps without provider configuration", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `footer-media-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const cases = [
      {
        appId: "media",
        contentKey: "movies",
      },
      {
        appId: "religion",
        contentKey: "prayer",
      },
      {
        appId: "sport",
        contentKey: "live",
      },
    ] as const;

    for (const testCase of cases) {
      const res = await request(app)
        .get(`/api/individual/apps/${testCase.appId}`)
        .set("Authorization", `Bearer ${workspace.token}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(res.body.data.provider_status.state).toBe("unavailable");
      expect(res.body.data.provider_status.configured).toBe(false);
      expect(Array.isArray(res.body.data[testCase.contentKey])).toBe(true);
      expect(res.body.data[testCase.contentKey]).toHaveLength(0);
    }
  });

  it("persists footer app preferences and saved items per individual account", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `footer-state-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const preferenceRes = await request(app)
      .put("/api/individual/apps/media/preferences")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ last_tab_id: "series" });

    expect(preferenceRes.status).toBe(200);
    expect(preferenceRes.body.data.last_tab_id).toBe("series");

    const readPreferenceRes = await request(app)
      .get("/api/individual/apps/media/preferences")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(readPreferenceRes.status).toBe(200);
    expect(readPreferenceRes.body.status).toBe("success");
    expect(readPreferenceRes.body.data.last_tab_id).toBe("series");

    const saveRes = await request(app)
      .post("/api/individual/apps/media/saved-items")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        tab_id: "movies",
        external_id: "movie_123",
        title: "Arrival",
        subtitle: "Denis Villeneuve",
      });

    expect(saveRes.status).toBe(201);
    expect(saveRes.body.data).toHaveLength(1);
    expect(saveRes.body.data[0].external_id).toBe("movie_123");

    const mediaRes = await request(app)
      .get("/api/individual/apps/media")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(mediaRes.status).toBe(200);
    expect(mediaRes.body.data.preference.last_tab_id).toBe("series");
    expect(mediaRes.body.data.saved_items).toHaveLength(1);
    expect(mediaRes.body.data.saved_items[0].title).toBe("Arrival");

    const removeRes = await request(app)
      .delete("/api/individual/apps/media/saved-items/movie_123")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(removeRes.status).toBe(200);
    expect(removeRes.body.data).toHaveLength(0);
  });

  it("rejects impossible footer app tabs before writing individual state", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `footer-invalid-tab-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const invalidPreferenceRes = await request(app)
      .put("/api/individual/apps/media/preferences")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ last_tab_id: "not-a-media-tab" });

    expect(invalidPreferenceRes.status).toBe(400);
    expect(invalidPreferenceRes.body.message).toContain("last_tab_id");

    const invalidSaveRes = await request(app)
      .post("/api/individual/apps/media/saved-items")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        tab_id: "not-a-media-tab",
        external_id: "movie_404",
        title: "Invalid saved item",
      });

    expect(invalidSaveRes.status).toBe(400);
    expect(invalidSaveRes.body.message).toContain("tab_id");

    const mediaRes = await request(app)
      .get("/api/individual/apps/media")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(mediaRes.status).toBe(200);
    expect(mediaRes.body.data.preference).toBeNull();
    expect(mediaRes.body.data.saved_items).toHaveLength(0);

    const preferenceRes = await request(app)
      .get("/api/individual/apps/media/preferences")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(preferenceRes.status).toBe(200);
    expect(preferenceRes.body.data).toBeNull();
  });

  it("returns wallet data from the real individual billing and finance records", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `footer-wallet-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    const customerId = uuidv4();
    const subscriptionId = uuidv4();
    const billingInvoiceId = uuidv4();
    const financeClientId = uuidv4();
    const financeInvoiceId = uuidv4();

    db.prepare(
      `INSERT INTO billing_customers
        (id, school_id, individual_account_id, provider, provider_customer_id, email, name, default_payment_method_id)
       VALUES (?, NULL, ?, 'stripe', ?, ?, ?, ?)`,
    ).run(
      customerId,
      workspace.individual_account_id,
      "cus_footer_wallet",
      workspace.email,
      workspace.name,
      "pm_footer_wallet",
    );

    db.prepare(
      `INSERT INTO billing_subscriptions
        (id, school_id, individual_account_id, customer_id, provider, provider_subscription_id, provider_customer_id, plan_id, price_id, status, billing_interval, currency, unit_amount, cancel_at_period_end, current_period_start, current_period_end)
       VALUES (?, NULL, ?, ?, 'stripe', ?, ?, 'starter', 'starter-monthly', 'active', 'monthly', 'USD', 2900, 0, ?, ?)`,
    ).run(
      subscriptionId,
      workspace.individual_account_id,
      customerId,
      "sub_footer_wallet",
      "cus_footer_wallet",
      new Date("2026-03-01T00:00:00.000Z").toISOString(),
      new Date("2026-04-01T00:00:00.000Z").toISOString(),
    );

    db.prepare(
      `INSERT INTO billing_payment_methods
        (id, school_id, individual_account_id, customer_id, provider_payment_method_id, provider_customer_id, type, brand, last4, exp_month, exp_year, funding, country, is_default)
       VALUES (?, NULL, ?, ?, 'pm_footer_wallet', 'cus_footer_wallet', 'card', 'visa', '4242', 12, 2030, 'credit', 'US', 1)`,
    ).run(uuidv4(), workspace.individual_account_id, customerId);

    db.prepare(
      `INSERT INTO billing_invoices
        (id, school_id, individual_account_id, customer_id, subscription_id, provider_invoice_id, provider_customer_id, provider_subscription_id, status, currency, amount_due, amount_paid, amount_remaining, hosted_invoice_url, invoice_pdf, billing_reason, period_start, period_end, due_date, paid_at)
       VALUES (?, NULL, ?, ?, ?, 'in_footer_wallet', 'cus_footer_wallet', 'sub_footer_wallet', 'paid', 'USD', 2900, 2900, 0, ?, ?, 'subscription_cycle', ?, ?, ?, ?)`,
    ).run(
      billingInvoiceId,
      workspace.individual_account_id,
      customerId,
      subscriptionId,
      "https://example.com/footer-invoice",
      "https://example.com/footer-invoice.pdf",
      new Date("2026-03-01T00:00:00.000Z").toISOString(),
      new Date("2026-04-01T00:00:00.000Z").toISOString(),
      new Date("2026-04-02T00:00:00.000Z").toISOString(),
      new Date("2026-03-01T12:00:00.000Z").toISOString(),
    );

    db.prepare(
      `INSERT INTO finance_clients
        (id, individual_account_id, name, email, billing_address_json, created_at, updated_at)
       VALUES (?, ?, 'Footer Wallet Client', ?, '{}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    ).run(financeClientId, workspace.individual_account_id, "wallet-client@example.com");

    db.prepare(
      `INSERT INTO finance_invoices
        (id, invoice_number, client_id, individual_account_id, status, total_amount, currency, due_date, metadata_json, created_at, updated_at)
       VALUES (?, 'INV-WALLET-1', ?, ?, 'sent', 450, 'USD', ?, '{}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    ).run(
      financeInvoiceId,
      financeClientId,
      workspace.individual_account_id,
      new Date("2026-04-10T00:00:00.000Z").toISOString(),
    );

    db.prepare(
      `INSERT INTO finance_invoice_payments
        (id, invoice_id, individual_account_id, entry_type, amount, currency, payment_date, reference, note, created_at)
       VALUES (?, ?, ?, 'payment', 200, 'USD', ?, 'wire-200', 'Initial settlement', CURRENT_TIMESTAMP)`,
    ).run(
      uuidv4(),
      financeInvoiceId,
      workspace.individual_account_id,
      new Date("2026-04-03T00:00:00.000Z").toISOString(),
    );

    db.prepare(
      `INSERT INTO account_billing_events
        (id, school_id, individual_account_id, event_type, old_value, new_value, amount, currency, notes, created_by)
       VALUES (?, NULL, ?, 'plan_change', 'starter', 'starter', 29, 'USD', 'Wallet test event', ?)`,
    ).run(uuidv4(), workspace.individual_account_id, workspace.id);

    const saveWalletCardRes = await request(app)
      .post("/api/individual/apps/wallet/saved-items")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        tab_id: "cards",
        external_id: "wallet-card-payment-method",
        title: "Saved payment method",
        subtitle: "Wallet card",
      });

    expect(saveWalletCardRes.status).toBe(201);
    expect(saveWalletCardRes.body.data).toHaveLength(1);

    const res = await request(app)
      .get("/api/individual/apps/wallet")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.provider_status.provider).toBe("internal");
    expect(res.body.data.provider_status.state).toBe("ready");
    expect(res.body.data.featured.title.toLowerCase()).toContain("starter");
    expect(res.body.data.cards[0].title.toLowerCase()).toContain("4242");
    expect(res.body.data.cards[0].saved).toBe(true);
    expect(res.body.data.saved_items).toHaveLength(1);
    expect(res.body.data.saved_items[0].external_id).toBe(
      "wallet-card-payment-method",
    );
    expect(res.body.data.bills).toHaveLength(1);
    expect(
      res.body.data.history.some((row: { title: string }) =>
        row.title.toLowerCase().includes("payment"),
      ),
    ).toBe(true);
  });
});
