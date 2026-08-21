import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedContracts(app: string, individual: string): void {
  expect(individual).toContain(
    'export const individualBillingPlans = ["starter", "professional", "enterprise"] as const',
  );
  expect(individual).toContain(
    'export const individualLifecycleStatuses = ["trial", "active", "suspended", "cancelled"] as const',
  );
  expect(individual).toContain("export interface IndividualOverviewData");
  expect(app).toContain("AccountProfileStats");
  expect(app).toContain("IndividualDashboardSnapshot");
  expect(app).toContain("IndividualOverviewData");
  expect(app).toContain("IndividualDigitalTwinData");
  expect(app).toContain("IndividualKnowledgeVaultData");
  expect(app).toContain("individualTwinScoreStatuses");
  expect(app).toContain("individualTrainingSourceTypes");
  expect(app).toContain("individualTrainingJobStatuses");
}

function expectStrictParsers(app: string): void {
  expect(app).toContain("function parseAccountProfileStats");
  expect(app).toContain("function parseIndividualOverviewData");
  expect(app).toContain("function parseIndividualDigitalTwinData");
  expect(app).toContain("function parseIndividualKnowledgeVaultData");
  expect(app).toContain("function parseIndividualTwinScore");
  expect(app).toContain("function parseIndividualTwinPrediction");
  expect(app).toContain("function parseIndividualKnowledgeVaultTrainingSource");
  expect(app).toContain("isOneOf(plan, individualBillingPlans)");
  expect(app).toContain("isOneOf(status, individualLifecycleStatuses)");
  expect(app).toContain("isOneOf(id, individualTwinScoreIds)");
  expect(app).toContain("isOneOf(status, individualTwinScoreStatuses)");
  expect(app).toContain("isOneOf(sourceType, individualTrainingSourceTypes)");
  expect(app).toContain("isOneOf(status, individualTrainingJobStatuses)");
}

function expectRealEndpoints(app: string): void {
  expect(app).toContain('request("/individual/overview")');
  expect(app).toContain('request("/auth/me/stats")');
  expect(app).toContain('request("/individual/digital-twin")');
  expect(app).toContain('request("/individual/knowledge-vault")');
  expect(app).toContain("mobileIndividualDashboardQueryKey(apiBase)");
}

function expectNativeRouteAndStates(app: string): void {
  expect(app).toContain('id: "individual-dashboard"');
  expect(app).toContain("function IndividualDashboardWorkflow");
  expect(app).toContain('workflow.id === "individual-dashboard"');
  expect(app).toContain("<IndividualDashboardWorkflow");
  expect(app).toContain(
    "Real individual overview, personal progress signals, AI context, knowledge vault, and",
  );
  expect(app).toContain("Loading individual workspace dashboard.");
  expect(app).toContain("Retry individual dashboard");
  expect(app).toContain("No personal action items are active today.");
  expect(app).toContain("No personal progress scores are available.");
  expect(app).toContain("No individual predictions are available.");
  expect(app).toContain("No individual recommendations are active.");
  expect(app).toContain("Knowledge documents will appear here.");
  expect(app).toContain("Individual audit activity will appear here.");
}

describe("mobile individual dashboard workflow wiring", () => {
  it("uses shared individual dashboard contracts and runtime constants", () => {
    const app = read("mobile/App.tsx");
    const individual = read("shared/individual.ts");

    expectSharedContracts(app, individual);
  });

  it("parses individual dashboard responses strictly", () => {
    expectStrictParsers(read("mobile/App.tsx"));
  });

  it("loads individual dashboard through real individual API endpoints", () => {
    expectRealEndpoints(read("mobile/App.tsx"));
  });

  it("routes individual dashboard to a native API-backed screen with truthful states", () => {
    expectNativeRouteAndStates(read("mobile/App.tsx"));
  });
});
