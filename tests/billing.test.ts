import crypto from "crypto";
import request from "supertest";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { v4 as uuidv4 } from "uuid";
import billingRouter from "../backend/routes/billing";
import individualRouter from "../backend/routes/individual";
import config from "../backend/config";
import db from "../backend/db";
import {
  buildApp,
  cleanupSchoolWorkspace,
  createIndividualTestWorkspace,
} from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdAccountIds = new Set<string>();
const originalFetch = global.fetch;
const originalStripeSecretKey = config.stripeSecretKey;
const originalStripeWebhookSecret = config.stripeWebhookSecret;
const originalStripeBillingPortalEnabled = config.stripeBillingPortalEnabled;

const signStripePayload = (payload: string, secret: string) => {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`, "utf8")
    .digest("hex");

  return `t=${timestamp},v1=${signature}`;
};

describe("Individual billing", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/individual", router: individualRouter },
      { path: "/api/billing", router: billingRouter },
    );
  });

  afterEach(() => {
    for (const accountId of createdAccountIds) {
      cleanupSchoolWorkspace(accountId);
    }
    createdAccountIds.clear();

    config.stripeSecretKey = originalStripeSecretKey;
    config.stripeWebhookSecret = originalStripeWebhookSecret;
    config.stripeBillingPortalEnabled = originalStripeBillingPortalEnabled;

    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("creates a hosted Stripe checkout session for an individual plan", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `checkout-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    config.stripeSecretKey = "sk_test_checkout";
    db.prepare(
      "UPDATE billing_plan_prices SET stripe_price_id = ? WHERE id = 'starter-monthly'",
    ).run("price_test_starter_monthly");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "cs_test_individual",
        url: "https://checkout.stripe.test/session",
      }),
    } as Response);
    global.fetch = fetchMock as typeof global.fetch;

    const res = await request(app)
      .post("/api/individual/billing/checkout-session")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        price_id: "starter-monthly",
        success_path: "/i/billing/plan?checkout=success",
        cancel_path: "/i/billing/plan?checkout=cancelled",
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("success");
    expect(res.body.data.id).toBe("cs_test_individual");
    expect(res.body.data.url).toBe("https://checkout.stripe.test/session");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/v1/checkout/sessions",
    );
    const checkoutBody = new URLSearchParams(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    );
    expect(checkoutBody.get("success_url")).toBe(
      new URL("/i/billing/plan?checkout=success", config.frontendUrl).toString(),
    );
    expect(checkoutBody.get("cancel_url")).toBe(
      new URL(
        "/i/billing/plan?checkout=cancelled",
        config.frontendUrl,
      ).toString(),
    );
  });

  it("creates a Stripe billing portal session for an existing billing customer", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `portal-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    config.stripeSecretKey = "sk_test_portal";
    config.stripeBillingPortalEnabled = true;

    db.prepare(
      `INSERT INTO billing_customers
        (id, school_id, individual_account_id, provider, provider_customer_id, email, name, default_payment_method_id)
       VALUES (?, NULL, ?, 'stripe', 'cus_portal_customer', ?, ?, 'pm_portal_default')`,
    ).run(
      uuidv4(),
      workspace.individual_account_id,
      workspace.email,
      workspace.name,
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "bps_test_individual",
        url: "https://billing.stripe.test/session",
      }),
    } as Response);
    global.fetch = fetchMock as typeof global.fetch;

    const res = await request(app)
      .post("/api/individual/billing/portal-session")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ return_path: "/i/billing/plan" });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("success");
    expect(res.body.data.url).toBe("https://billing.stripe.test/session");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/v1/billing_portal/sessions",
    );
    const portalBody = new URLSearchParams(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    );
    expect(portalBody.get("return_url")).toBe(
      new URL("/i/billing/plan", config.frontendUrl).toString(),
    );
  });

  it("rejects external Individual billing return paths before calling Stripe", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `external-billing-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    config.stripeSecretKey = "sk_test_external_paths";
    config.stripeBillingPortalEnabled = true;
    db.prepare(
      "UPDATE billing_plan_prices SET stripe_price_id = ? WHERE id = 'starter-monthly'",
    ).run("price_test_starter_monthly");
    db.prepare(
      `INSERT INTO billing_customers
        (id, school_id, individual_account_id, provider, provider_customer_id, email, name, default_payment_method_id)
       VALUES (?, NULL, ?, 'stripe', 'cus_external_path_customer', ?, ?, 'pm_external_path_default')`,
    ).run(
      uuidv4(),
      workspace.individual_account_id,
      workspace.email,
      workspace.name,
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "unused",
        url: "https://stripe.test/unused",
      }),
    } as Response);
    global.fetch = fetchMock as typeof global.fetch;

    const checkoutRes = await request(app)
      .post("/api/individual/billing/checkout-session")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({
        price_id: "starter-monthly",
        success_path: "https://evil.example/checkout-complete",
        cancel_path: "/i/billing/plan?checkout=cancelled",
      });

    expect(checkoutRes.status).toBe(400);
    expect(checkoutRes.body.message).toContain(
      "Billing return path must stay on this application",
    );

    const portalRes = await request(app)
      .post("/api/individual/billing/portal-session")
      .set("Authorization", `Bearer ${workspace.token}`)
      .send({ return_path: "//evil.example/billing" });

    expect(portalRes.status).toBe(400);
    expect(portalRes.body.message).toContain(
      "Billing return path must stay on this application",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("processes signed Stripe webhook events and keeps them idempotent", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `webhook-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);

    config.stripeWebhookSecret = "whsec_test_secret";
    db.prepare(
      "UPDATE billing_plan_prices SET stripe_price_id = ? WHERE id = 'starter-monthly'",
    ).run("price_test_starter_monthly");

    const subscriptionEvent = {
      id: "evt_subscription_sync",
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_test_synced",
          customer: "cus_test_synced",
          status: "active",
          cancel_at_period_end: false,
          current_period_start: 1740787200,
          current_period_end: 1743465600,
          trial_end: null,
          canceled_at: null,
          metadata: {
            owner_type: "individual",
            owner_id: workspace.individual_account_id,
            individual_account_id: workspace.individual_account_id,
            price_id: "starter-monthly",
          },
          items: {
            data: [
              {
                price: {
                  id: "price_test_starter_monthly",
                  currency: "usd",
                  unit_amount: 2900,
                  recurring: {
                    interval: "month",
                  },
                },
              },
            ],
          },
        },
      },
    };

    const paymentMethodEvent = {
      id: "evt_payment_method_sync",
      type: "payment_method.updated",
      data: {
        object: {
          id: "pm_test_synced",
          customer: "cus_test_synced",
          type: "card",
          card: {
            brand: "visa",
            last4: "4242",
            exp_month: 12,
            exp_year: 2030,
            funding: "credit",
            country: "US",
          },
        },
      },
    };

    const invoiceEvent = {
      id: "evt_invoice_paid_sync",
      type: "invoice.paid",
      data: {
        object: {
          id: "in_test_synced",
          customer: "cus_test_synced",
          subscription: "sub_test_synced",
          status: "paid",
          currency: "usd",
          amount_due: 2900,
          amount_paid: 2900,
          amount_remaining: 0,
          hosted_invoice_url: "https://stripe.test/invoice",
          invoice_pdf: "https://stripe.test/invoice.pdf",
          billing_reason: "subscription_cycle",
          due_date: 1743552000,
          status_transitions: {
            paid_at: 1740873600,
          },
          lines: {
            data: [
              {
                period: {
                  start: 1740787200,
                  end: 1743465600,
                },
              },
            ],
          },
        },
      },
    };

    for (const event of [subscriptionEvent, paymentMethodEvent, invoiceEvent]) {
      const payload = JSON.stringify(event);
      const signature = signStripePayload(payload, config.stripeWebhookSecret);

      const res = await request(app)
        .post("/api/billing/stripe/webhook")
        .set("stripe-signature", signature)
        .set("Content-Type", "application/json")
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    }

    const syncedSchool = db
      .prepare("SELECT plan, status FROM individual_accounts WHERE id = ?")
      .get(workspace.individual_account_id) as
      | { plan: string; status: string }
      | undefined;
    expect(syncedSchool?.plan).toBe("starter");
    expect(syncedSchool?.status).toBe("active");

    const subscription = db
      .prepare(
        "SELECT provider_subscription_id, status, billing_interval, unit_amount FROM billing_subscriptions WHERE individual_account_id = ?",
      )
      .get(workspace.individual_account_id) as
      | {
          provider_subscription_id: string;
          status: string;
          billing_interval: string;
          unit_amount: number;
        }
      | undefined;
    expect(subscription?.provider_subscription_id).toBe("sub_test_synced");
    expect(subscription?.status).toBe("active");
    expect(subscription?.billing_interval).toBe("monthly");
    expect(subscription?.unit_amount).toBe(19);

    const paymentMethod = db
      .prepare(
        "SELECT provider_payment_method_id, last4, brand FROM billing_payment_methods WHERE individual_account_id = ?",
      )
      .get(workspace.individual_account_id) as
      | {
          provider_payment_method_id: string;
          last4: string;
          brand: string;
        }
      | undefined;
    expect(paymentMethod?.provider_payment_method_id).toBe("pm_test_synced");
    expect(paymentMethod?.last4).toBe("4242");
    expect(paymentMethod?.brand).toBe("visa");

    const invoice = db
      .prepare(
        "SELECT provider_invoice_id, amount_paid, hosted_invoice_url FROM billing_invoices WHERE individual_account_id = ?",
      )
      .get(workspace.individual_account_id) as
      | {
          provider_invoice_id: string;
          amount_paid: number;
          hosted_invoice_url: string;
        }
      | undefined;
    expect(invoice?.provider_invoice_id).toBe("in_test_synced");
    expect(invoice?.amount_paid).toBe(29);
    expect(invoice?.hosted_invoice_url).toBe("https://stripe.test/invoice");

    const billingEventCountBefore = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM billing_webhook_events WHERE provider_event_id = ?",
        )
        .get("evt_subscription_sync") as { count: number } | undefined
    )?.count;
    expect(billingEventCountBefore).toBe(1);

    const replayPayload = JSON.stringify(subscriptionEvent);
    const replaySignature = signStripePayload(
      replayPayload,
      config.stripeWebhookSecret,
    );

    const replayRes = await request(app)
      .post("/api/billing/stripe/webhook")
      .set("stripe-signature", replaySignature)
      .set("Content-Type", "application/json")
      .send(replayPayload);

    expect(replayRes.status).toBe(200);

    const billingEventCountAfter = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM billing_webhook_events WHERE provider_event_id = ?",
        )
        .get("evt_subscription_sync") as { count: number } | undefined
    )?.count;
    expect(billingEventCountAfter).toBe(1);
  });
});
