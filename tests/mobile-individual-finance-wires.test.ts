import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedFinanceContracts(app: string, individual: string): void {
  expect(individual).toContain('export const individualSubscriptionStatuses = [\n  "incomplete",');
  expect(individual).toContain(
    'export const individualFinanceInvoiceStatuses = ["draft", "sent", "paid", "cancelled"] as const',
  );
  expect(individual).toContain(
    'export const individualFinanceDeliveryStatuses = ["recorded", "sent", "failed"] as const',
  );
  expect(individual).toContain("export interface IndividualBillingData");
  expect(individual).toContain("export interface IndividualSubscriptionSnapshot");
  expect(individual).toContain("export interface IndividualFinanceReportData");
  expect(app).toContain("IndividualFinanceWorkflowSnapshot");
  expect(app).toContain("IndividualBillingData");
  expect(app).toContain("IndividualSubscriptionSnapshot");
  expect(app).toContain("IndividualFinanceReportData");
  expect(app).toContain("BillingPortalSessionResponse");
}

function expectStrictFinanceParsers(app: string): void {
  expect(app).toContain("function parseIndividualBillingData");
  expect(app).toContain("function parseIndividualSubscriptionSnapshot");
  expect(app).toContain("function parseIndividualFinanceReportData");
  expect(app).toContain("function parseBillingPortalSessionResponse");
  expect(app).toContain("isOneOf(planId, individualBillingPlans)");
  expect(app).toContain("isOneOf(billingInterval, individualBillingIntervals)");
  expect(app).toContain("isOneOf(status, individualSubscriptionStatuses)");
  expect(app).toContain("isOneOf(status, individualFinanceInvoiceStatuses)");
  expect(app).toContain("isOneOf(deliveryStatus, individualFinanceDeliveryStatuses)");
  expect(app).toContain("isOneOf(status, individualFinanceInvoiceListStatuses)");
}

function expectFinanceEndpoints(app: string): void {
  expect(app).toContain('request("/individual/billing")');
  expect(app).toContain('request("/individual/finance/reports?status=all")');
  expect(app).toContain('request("/individual/billing/subscription")');
  expect(app).toContain('request("/payments/providers")');
  expect(app).toContain('request("/individual/billing/portal-session"');
  expect(app).not.toContain('path: "/individual/subscription"');
  expect(app).not.toContain('path: "/individual/finance"');
  expect(app).toContain("mobileIndividualFinanceQueryKey(apiBase)");
}

function expectNativeFinanceRouteAndStates(app: string): void {
  expect(app).toContain('id: "individual-finance"');
  expect(app).toContain("function IndividualFinanceWorkflow");
  expect(app).toContain('workflow.id === "individual-finance"');
  expect(app).toContain("<IndividualFinanceWorkflow");
  expect(app).toContain(
    "Real individual billing, finance reports, subscription state, payment providers, and",
  );
  expect(app).toContain("Loading individual finance workspace.");
  expect(app).toContain("Retry individual finance");
  expect(app).toContain("Open billing portal");
  expect(app).toContain("Open hosted invoice");
  expect(app).toContain("Individual finance invoices will appear here.");
  expect(app).toContain("Hosted subscription invoices will appear here.");
  expect(app).toContain("Billing history events will appear here.");
}

describe("mobile individual finance workflow wiring", () => {
  it("uses shared individual billing, subscription, and finance contracts", () => {
    expectSharedFinanceContracts(read("mobile/App.tsx"), read("shared/individual.ts"));
  });

  it("parses individual finance responses strictly", () => {
    expectStrictFinanceParsers(read("mobile/App.tsx"));
  });

  it("loads finance through real individual API endpoints", () => {
    expectFinanceEndpoints(read("mobile/App.tsx"));
  });

  it("routes individual finance to a native API-backed screen with truthful states", () => {
    expectNativeFinanceRouteAndStates(read("mobile/App.tsx"));
  });
});
