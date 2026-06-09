import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile parent payments workflow wiring", () => {
  it("uses shared fee and payment provider contracts for the native parent payments workflow", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('from "../shared/parent-fees"');
    expect(app).toContain('from "../shared/payments"');
    expect(app).toContain("type ParentFee");
    expect(app).toContain("type ParentFeePayment");
    expect(app).toContain("type PaymentProviderDescriptor");
    expect(app).toContain("parseParentFee");
    expect(app).toContain("parseParentFeePayment");
    expect(app).toContain("parsePaymentProvider");
    expect(app).toContain("parseCheckoutSession");
  });

  it("loads fees, payment history, providers, and checkout through real API endpoints", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/parent/fees")');
    expect(app).toContain('request("/parent/fees/payments")');
    expect(app).toContain('request("/payments/providers")');
    expect(app).toContain("`/parent/fees/${fee.id}/checkout`");
    expect(app).toContain("const body: PaymentCheckoutRequest");
    expect(app).toContain('method: "POST"');
    expect(app).toContain("Linking.openURL(session.checkout_url)");
  });

  it("routes the parent payments workflow to a native screen instead of endpoint-only cards", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "parent-payments"');
    expect(app).toContain("function ParentPaymentsWorkflow");
    expect(app).toContain('workflow.id === "parent-payments"');
    expect(app).toContain("<ParentPaymentsWorkflow");
    expect(app).toContain("Pay with {providerLabel(provider)}");
    expect(app).toContain("No outstanding family fees.");
  });
});
