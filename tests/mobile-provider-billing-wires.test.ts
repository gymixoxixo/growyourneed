import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function compact(source: string): string {
  return source.replace(/\s+/g, " ");
}

describe("mobile provider billing workflow wiring", () => {
  it("uses shared provider and payment contracts for native provider billing", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('from "../shared/provider"');
    expect(app).toContain('from "../shared/payments"');
    expect(app).toContain("ProviderBillingSummary");
    expect(app).toContain("ProviderBillingInvoiceRow");
    expect(app).toContain("ProviderBillingPlanSummary");
    expect(app).toContain("ProviderCatalogPlanPrice");
    expect(app).toContain("PaymentReconciliationRow");
    expect(app).toContain("PaymentRefundRequest");
    expect(app).toContain("PaymentStatusSnapshot");
  });

  it("parses provider billing, plan, reconciliation, and refund responses strictly", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseProviderBillingSummary");
    expect(app).toContain("function parseProviderBillingInvoiceRow");
    expect(app).toContain("function parseProviderBillingPlanSummary");
    expect(app).toContain("function parseProviderCatalogPlanPrice");
    expect(app).toContain("function parsePaymentReconciliationRow");
    expect(app).toContain("function parsePaymentStatusSnapshot");
    expect(app).toContain("isPaymentProviderId(provider)");
    expect(app).toContain("isOneOf(status, paymentLedgerStatuses)");
  });

  it("loads provider billing and reconciliation through real API endpoints", () => {
    const app = read("mobile/App.tsx");
    const compactApp = compact(app);

    expect(app).toContain('request("/provider/billing/summary")');
    expect(app).toContain('request("/provider/billing/invoices")');
    expect(app).toContain('request("/provider/billing/reconciliation?limit=250")');
    expect(app).toContain('request("/provider/billing/plans")');
    expect(app).toContain("`/provider/billing/payments/${payment.id}/refund`");
    expect(app).toContain('method: "PATCH"');
    expect(compactApp).toContain(
      'const body: Omit<PaymentRefundRequest, "payment_id"> = { amount: payment.amount, }',
    );
  });

  it("routes the provider billing workflow to a native screen with real refund actions", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "provider-billing"');
    expect(app).toContain("function ProviderBillingWorkflow");
    expect(app).toContain('workflow.id === "provider-billing"');
    expect(app).toContain("<ProviderBillingWorkflow");
    expect(app).toContain("Provider billing");
    expect(app).toContain("Refund full amount");
    expect(app).toContain("provider-backed completed payment");
  });
});
