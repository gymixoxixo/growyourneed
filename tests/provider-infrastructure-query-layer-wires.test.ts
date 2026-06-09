import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("provider infrastructure query-layer wiring", () => {
  it("keeps provider integration probes on async query helpers", () => {
    const service = read("backend/services/provider/infrastructure.ts");

    expect(service).toContain('import { qGet } from "../../db-query"');
    expect(service).not.toContain('import db from "../../db"');
    expect(service).toContain("const probeDatabase = async");
    expect(service).toContain('qGet<DatabaseProbeRow>("SELECT 1 as ok")');
    expect(service).toContain("const probeAnalytics = async");
    expect(service).toContain("qGet<AnalyticsProbeRow>");
    expect(service).toContain("const probeWebhooks = async");
    expect(service).toContain("qGet<WebhookProbeRow>");
    expect(service).toContain("export const getProviderIntegrationSummaries = async");
    expect(service).toContain("export const getProviderReadinessSnapshot = async");
    expect(service).not.toContain("db.prepare");
    expect(service).not.toContain("datetime('now'");
  });

  it("awaits provider infrastructure summaries at settings boundaries", () => {
    const providerConsole = read("backend/services/provider-console.ts");
    const settingsRoute = read("backend/routes/provider/settings.ts");

    expect(providerConsole).toContain("const settings = await getProviderSettingsOverview(userId)");
    expect(providerConsole).toContain("export const getProviderSettingsOverview = async");
    expect(providerConsole).toContain("getProviderIntegrationSummaries()");
    expect(providerConsole).toContain("getProviderReadinessSnapshot()");
    expect(providerConsole).toContain("export const updateProviderProfileSettings = async");
    expect(settingsRoute).toContain("data: await getProviderSettingsOverview(req.user.id)");
    expect(settingsRoute).toContain("data: await updateProviderProfileSettings");
  });
});
