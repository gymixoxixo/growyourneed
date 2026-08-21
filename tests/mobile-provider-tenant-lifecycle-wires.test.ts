import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile provider tenant lifecycle workflow wiring", () => {
  it("uses shared provider contracts and runtime status arrays", () => {
    const app = read("mobile/App.tsx");
    const provider = read("shared/provider.ts");

    expect(provider).toContain(
      'export const providerBillingPlans = ["starter", "professional", "enterprise"] as const',
    );
    expect(provider).toContain(
      'export const providerLifecycleStatuses = ["trial", "active", "suspended", "cancelled"] as const',
    );
    expect(provider).toContain(
      'export const providerTicketStatuses = ["open", "in-progress", "resolved", "closed"] as const',
    );
    expect(provider).toContain(
      'export const providerTicketPriorities = ["Low", "Medium", "High", "Urgent"] as const',
    );
    expect(app).toContain("providerBillingPlans");
    expect(app).toContain("providerLifecycleStatuses");
    expect(app).toContain("providerTicketStatuses");
    expect(app).toContain("providerTicketPriorities");
    expect(app).toContain("ProviderTenantLifecycleSnapshot");
    expect(app).toContain("ProviderSchoolRow");
    expect(app).toContain("ProviderIndividualSummary");
    expect(app).toContain("ProviderClientSummary");
    expect(app).toContain("ProviderGrowthOverview");
    expect(app).toContain("ProviderComplianceOverview");
    expect(app).toContain("ProviderSupportSummary");
  });

  it("parses every provider tenant lifecycle response strictly", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseProviderSchoolRow");
    expect(app).toContain("function parseProviderIndividualSummary");
    expect(app).toContain("function parseProviderClientSummary");
    expect(app).toContain("function parseProviderDirectoryUser");
    expect(app).toContain("function parseProviderGrowthOverview");
    expect(app).toContain("function parseProviderComplianceOverview");
    expect(app).toContain("function parseProviderComplianceReport");
    expect(app).toContain("function parseProviderSupportSummary");
    expect(app).toContain("function parseProviderSupportTicketRow");
    expect(app).toContain("isOneOf(plan, providerBillingPlans)");
    expect(app).toContain("isOneOf(status, providerLifecycleStatuses)");
    expect(app).toContain("isOneOf(status, providerTicketStatuses)");
    expect(app).toContain("isOneOf(priority, providerTicketPriorities)");
  });

  it("loads provider tenant lifecycle data from real provider API endpoints", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/provider/schools")');
    expect(app).toContain('request("/provider/individuals")');
    expect(app).toContain('request("/provider/clients/summary")');
    expect(app).toContain('request("/provider/clients")');
    expect(app).toContain('request("/provider/growth/overview")');
    expect(app).toContain('request("/provider/compliance/overview")');
    expect(app).toContain('request("/provider/compliance/reports")');
    expect(app).toContain('request("/provider/support/summary")');
    expect(app).toContain('request("/provider/support/tickets")');
    expect(app).toContain("mobileProviderTenantLifecycleQueryKey(apiBase)");
  });

  it("routes provider tenants to a native lifecycle screen with truthful states", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "provider-tenants"');
    expect(app).toContain("function ProviderTenantLifecycleWorkflow");
    expect(app).toContain('workflow.id === "provider-tenants"');
    expect(app).toContain("<ProviderTenantLifecycleWorkflow");
    expect(app).toContain(
      "Real tenant lifecycle, portfolio, growth, compliance, identity, and support health.",
    );
    expect(app).toContain("Loading provider tenant lifecycle records.");
    expect(app).toContain("Retry tenant lifecycle");
    expect(app).toContain(
      "Schools and individual accounts will appear here once they are provisioned.",
    );
  });
});
