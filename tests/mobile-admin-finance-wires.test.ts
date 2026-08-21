import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function compact(source: string): string {
  return source.replace(/\s+/g, " ");
}

describe("mobile admin finance workflow wiring", () => {
  it("uses shared admin payment and provider contracts for native admin finance", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('from "../shared/admin-payments"');
    expect(app).toContain('from "../shared/payments"');
    expect(app).toContain("AdminPaymentSummary");
    expect(app).toContain("AdminPaymentTransaction");
    expect(app).toContain("PaymentProviderDescriptor");
    expect(app).toContain("PaymentReconciliationRow");
    expect(app).toContain("PaymentRefundRequest");
    expect(app).toContain("adminPaymentMethods");
    expect(app).toContain("adminPaymentStatuses");
  });

  it("parses admin payment summaries, transactions, reconciliation, and providers strictly", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseAdminPaymentSummary");
    expect(app).toContain("function parseAdminPaymentTransaction");
    expect(app).toContain("function parsePaymentReconciliationRow");
    expect(app).toContain("function parsePaymentProvider");
    expect(app).toContain("isOneOf(method, adminPaymentMethods)");
    expect(app).toContain("isOneOf(status, adminPaymentStatuses)");
    expect(app).toContain("isPaymentProviderId(provider)");
  });

  it("loads admin finance through real API endpoints and refunds through the admin route", () => {
    const app = read("mobile/App.tsx");
    const compactApp = compact(app);

    expect(app).toContain('request("/payments/providers")');
    expect(app).toContain('request("/admin/payments/summary")');
    expect(app).toContain('request("/admin/payments")');
    expect(app).toContain('request("/admin/payments/reconciliation")');
    expect(app).toContain("`/admin/payments/${payment.id}/refund`");
    expect(app).toContain('method: "PATCH"');
    expect(compactApp).toContain(
      'const body: Omit<PaymentRefundRequest, "payment_id"> = { amount: payment.amount, }',
    );
  });

  it("routes the admin finance workflow to a native screen with real refund actions", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "admin-finance"');
    expect(app).toContain("function AdminFinanceWorkflow");
    expect(app).toContain('workflow.id === "admin-finance"');
    expect(app).toContain("<AdminFinanceWorkflow");
    expect(app).toContain("Real school payment summary");
    expect(app).toContain("Refund full amount");
    expect(app).toContain("completed payment");
  });
});
