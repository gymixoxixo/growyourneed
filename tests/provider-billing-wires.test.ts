import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function compactSource(source: string) {
  return source.replace(/\s+/g, " ");
}

describe("provider billing wires", () => {
  it("exposes provider reconciliation through the shared billing shell and real API contracts", () => {
    const providerApp = read("apps/web/src/pages/provider/ProviderApp.tsx");
    const billingPage = read("apps/web/src/pages/provider/Billing/index.tsx");
    const sharedPayments = read("shared/payments.ts");
    const providerRoute = read("backend/routes/provider/billing.ts");
    const compactBilling = compactSource(billingPage);

    expect(providerApp).toContain(
      '{ icon: Receipt, label: "Reconciliation", key: "reconciliation" }',
    );
    expect(billingPage).toContain(
      'const billingViews = ["revenue", "invoices", "reconciliation", "plans"] as const',
    );
    expect(billingPage).toContain("PaymentReconciliationRow");
    expect(billingPage).toContain("PaymentRefundRequest");
    expect(billingPage).toContain("/provider/billing/reconciliation");
    expect(billingPage).toContain("/provider/billing/payments/${payload.id}/refund");
    expect(billingPage).toContain("ReconciliationTable");
    expect(billingPage).toContain("refundReasons");
    expect(billingPage).toContain("onRefund={submitRefund}");
    expect(compactBilling).toContain("amount: payment.amount");

    expect(sharedPayments).toContain("PaymentReconciliationRow");
    expect(sharedPayments).toContain("PaymentRefundRequest");
    expect(providerRoute).toContain('"/reconciliation"');
    expect(providerRoute).toContain('"/payments/:paymentId/refund"');
    expect(providerRoute).toContain("providerPaymentRefundSchema");
  });
});
