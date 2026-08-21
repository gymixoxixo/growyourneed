import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("payment ledger query layer wires", () => {
  it("keeps provider payment ledger persistence on the shared async query layer", () => {
    const ledger = read("backend/services/payments/ledger.ts");

    expect(ledger).toContain('from "../../db-query"');
    expect(ledger).not.toContain('from "../../db"');
    expect(ledger).not.toContain("db.prepare");
    expect(ledger).not.toContain("datetime(created_at)");
    expect(ledger).toContain("PaymentProviderId");
    expect(ledger).toContain("provider = ?");
  });

  it("keeps admin payment route persistence on the shared async query layer", () => {
    const adminPayments = read("backend/routes/admin/payments.ts");

    expect(adminPayments).toContain('from "../../db-query"');
    expect(adminPayments).not.toContain('from "../../db"');
    expect(adminPayments).not.toContain("db.prepare");
    expect(adminPayments).toContain("await qAll<");
    expect(adminPayments).toContain("await qGet<");
    expect(adminPayments).toContain("await qRun(");
    expect(adminPayments).toContain("await refreshInvoicePaymentStatus");
  });

  it("awaits payment ledger mutations before returning from route and webhook surfaces", () => {
    const parentFees = read("backend/routes/parent/fees.ts");
    const adminPayments = read("backend/routes/admin/payments.ts");
    const providerBilling = read("backend/routes/provider/billing.ts");
    const stripeWebhookService = read("backend/services/billing/webhooks.ts");
    const providerWebhookRoute = read("backend/routes/billing/webhooks.ts");

    expect(parentFees).toContain("await findReusablePendingCheckout");
    expect(parentFees).toContain("await createPendingPaymentIntent");
    expect(parentFees).toContain("await attachCheckoutSession");
    expect(parentFees).toContain("await markPaymentIntentFailed");
    expect(parentFees).toContain("await getPaymentStatusSnapshot");
    expect(adminPayments).toContain("await listPaymentReconciliationRows");
    expect(adminPayments).toContain("await markPaymentRefunded");
    expect(providerBilling).toContain("await getPaymentStatusSnapshotById");
    expect(providerBilling).toContain("await listPaymentReconciliationRows");
    expect(providerBilling).toContain("await markPaymentRefunded");
    expect(stripeWebhookService).toContain("await applyProviderPaymentStatus");
    expect(providerWebhookRoute).toContain("await applyProviderPaymentStatus");
  });
});
