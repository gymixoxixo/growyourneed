import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile provider dashboard workflow wiring", () => {
  it("uses shared provider dashboard contracts and runtime constants", () => {
    const app = read("mobile/App.tsx");
    const provider = read("shared/provider.ts");

    expect(provider).toContain(
      'export const providerAlertSeverities = ["info", "warning", "danger"] as const',
    );
    expect(provider).toContain("export const providerOwnerActionKeys = [");
    expect(provider).toContain(
      'export const providerOwnerActionTones = ["info", "warning", "danger"] as const',
    );
    expect(provider).toContain(
      'export const providerReadinessStatuses = ["ready", "degraded"] as const',
    );
    expect(app).toContain("ProviderDashboardSnapshot");
    expect(app).toContain("ProviderOverviewStats");
    expect(app).toContain("ProviderOwnerCommandCenter");
    expect(app).toContain("ProviderActivityPage");
    expect(app).toContain("ProviderAlert");
    expect(app).toContain("PROVIDER_ACTIVITY_ENTITY_FILTERS");
    expect(app).toContain("providerAlertSeverities");
    expect(app).toContain("providerOwnerActionKeys");
    expect(app).toContain("providerOwnerActionTones");
    expect(app).toContain("providerReadinessStatuses");
  });

  it("parses provider dashboard responses strictly", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseProviderOverviewStats");
    expect(app).toContain("function parseProviderAlert");
    expect(app).toContain("function parseProviderActivityItem");
    expect(app).toContain("function parseProviderActivityPage");
    expect(app).toContain("function parseProviderOwnerActionItem");
    expect(app).toContain("function parseProviderTopSchool");
    expect(app).toContain("function parseProviderOwnerCommandCenter");
    expect(app).toContain("isOneOf(severity, providerAlertSeverities)");
    expect(app).toContain("isOneOf(key, providerOwnerActionKeys)");
    expect(app).toContain("isOneOf(tone, providerOwnerActionTones)");
    expect(app).toContain("isOneOf(readinessStatus, providerReadinessStatuses)");
    expect(app).toContain("isOneOf(filterEntityType, PROVIDER_ACTIVITY_ENTITY_FILTERS)");
  });

  it("loads provider dashboard through real provider API endpoints", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/provider/stats")');
    expect(app).toContain('request("/provider/command-center")');
    expect(app).toContain('request("/provider/alerts")');
    expect(app).toContain('request("/provider/activity?limit=12&page=1")');
    expect(app).toContain("mobileProviderDashboardQueryKey(apiBase)");
  });

  it("routes provider dashboard to a native command-center screen with truthful states", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "provider-dashboard"');
    expect(app).toContain("function ProviderDashboardWorkflow");
    expect(app).toContain('workflow.id === "provider-dashboard"');
    expect(app).toContain("<ProviderDashboardWorkflow");
    expect(app).toContain(
      "Real provider command center, alerts, readiness, portfolio health, and audit activity.",
    );
    expect(app).toContain("Loading provider command center.");
    expect(app).toContain("Retry provider dashboard");
    expect(app).toContain("No provider owner action items are currently open.");
    expect(app).toContain("No provider alerts are currently active.");
  });
});
