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

describe("admin payment wires", () => {
  it("uses shared payment contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-payments.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAdminPayments.ts");
    const compactHook = compactSource(hook);

    expect(shared).toContain("AdminPaymentTransaction");
    expect(shared).toContain("AdminPaymentSummary");
    expect(shared).toContain("AdminPaymentFilters");
    expect(shared).toContain("AdminPaymentRecordPayload");
    expect(shared).toContain("adminPaymentMethods");
    expect(shared).toContain("adminPaymentStatuses");
    expect(shared).toContain('"cash"');
    expect(shared).toContain('"completed"');
    expect(shared).toContain('"refunded"');

    expect(hook).toContain("../../../shared/admin-payments");
    expect(hook).toContain("AdminPaymentListResponse");
    expect(hook).toContain("AdminPaymentSummaryResponse");
    expect(hook).toContain("AdminPaymentTransactionResponse");
    expect(hook).toContain("PaymentReconciliationResponse");
    expect(hook).toContain("RefundPaymentPayload");
    expect(hook).toContain("usePaymentReconciliation");
    expect(hook).toContain("/admin/payments/reconciliation");
    expect(hook).toContain("return data.data");
    expect(compactHook).toContain("{ params: paymentRequestParams(filters), }");
    expect(compactHook).toContain('typeof amount === "number" ? { amount } : {}');
    expect(hook).not.toContain("interface PaymentTransaction");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("data.data as");
  });

  it("wires the payment page to real selectors, filters, and truthful states", () => {
    const page = read("apps/web/src/pages/admin-school/Finance/Payments/index.tsx");

    expect(page).toContain("../../../../../shared/admin-payments");
    expect(page).toContain("useStudents()");
    expect(page).toContain('useInvoices({ type: "sent", limit: 100 })');
    expect(page).toContain("usePaymentTransactions(paymentFilters)");
    expect(page).toContain("usePaymentReconciliation()");
    expect(page).toContain("openRefund(transaction)");
    expect(page).toContain("target: transaction");
    expect(page).toContain("refundPaymentTransaction");
    expect(page).toContain("params.mutation.mutateAsync(result.payload)");
    expect(page).toContain("payments.reconciliation_title");
    expect(page).toContain("refund_provider_id");
    expect(page).toContain("adminPaymentStatuses.map");
    expect(page).toContain("adminPaymentMethods.map");
    expect(page).toContain('setPaymentField("selectedInvoiceId"');
    expect(page).toContain("formatInvoiceLabel");
    expect(page).toContain("ErrorState");
    expect(page).not.toContain("interface PaymentTransaction");
    expect(page).not.toContain("transactions as PaymentTransaction");
    expect(page).not.toContain("Ã¢â‚¬â€");
    expect(page).not.toContain("as typeof method");
  });

  it("hardens payment routes with admin-only protection and strict validation", () => {
    const route = read("backend/routes/admin/payments.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(paymentListSchema)");
    expect(route).toContain("validate(paymentSummarySchema)");
    expect(route).toContain("validate(paymentRecordSchema)");
    expect(route).toContain("validate(paymentRefundSchema)");
    expect(route).toContain("WHERE p.id = ? AND p.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).not.toContain('restrictTo("admin", "staff")');
    expect(route).not.toContain("SELECT p.*");
    expect(route).not.toContain("data: null");

    expect(validations).toContain("export const paymentListSchema");
    expect(validations).toContain("export const paymentSummarySchema");
    expect(validations).toContain("export const paymentRefundSchema");
    expect(validations).toContain("export const paymentRecordSchema");
    expect(validations).toContain("adminPaymentMethods");
    expect(validations).toContain("adminPaymentStatuses");
  });
});
