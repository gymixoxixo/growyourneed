import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function sliceBetween(source: string, start: string, end: string) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);

  expect(startIndex).toBeGreaterThanOrEqual(0);
  expect(endIndex).toBeGreaterThan(startIndex);

  return source.slice(startIndex, endIndex);
}

describe("provider support query-layer wiring", () => {
  it("keeps provider support ticket reads and writes on async query helpers", () => {
    const service = read("backend/services/provider-console.ts");
    const assigneeHelperSlice = sliceBetween(
      service,
      "const normalizeAssignableProviderOwnerId = async",
      "const normalizeBroadcastType",
    );
    const supportSlice = sliceBetween(
      service,
      "export const getProviderSupportSummary = async",
      "export const getProviderSettingsOverview",
    );

    expect(service).toContain('import { qAll, qGet, qRun } from "../db-query"');
    expect(service).toContain("export const getProviderOwnerCommandCenter = async");
    expect(service).toContain("const support = await getProviderSupportSummary();");
    expect(assigneeHelperSlice).toContain("qGet<ProviderIdRow>");
    expect(supportSlice).toContain("export const getProviderSupportSummary = async");
    expect(supportSlice).toContain("qGet<ProviderSupportSummaryRow>");
    expect(supportSlice).toContain("export const listProviderSupportAssignees = async");
    expect(supportSlice).toContain("qAll<ProviderSupportAssigneeOption>");
    expect(supportSlice).toContain("export const listProviderSupportTickets = async");
    expect(supportSlice).toContain("qAll<ProviderSupportTicketDetailRow>");
    expect(supportSlice).toContain("export const updateProviderSupportTicket = async");
    expect(supportSlice).toContain("qGet<ProviderSupportTicketIdentityRow>");
    expect(supportSlice).toContain("await normalizeAssignableProviderOwnerId");
    expect(supportSlice).toContain("await qRun(");
    expect(supportSlice).toContain("qGet<ProviderSupportTicketDetailRow>");

    expect(assigneeHelperSlice).not.toContain("db.prepare");
    expect(assigneeHelperSlice).not.toContain("db.transaction");
    expect(supportSlice).not.toContain("db.prepare");
    expect(supportSlice).not.toContain("db.transaction");
    expect(supportSlice).not.toContain("SELECT *");
  });

  it("awaits provider support service methods at route boundaries", () => {
    const supportRoute = read("backend/routes/provider/support.ts");
    const providerRoute = read("backend/routes/provider/index.ts");

    expect(supportRoute).toContain("await listProviderSupportAssignees()");
    expect(supportRoute).toContain("await listProviderSupportTickets({");
    expect(supportRoute).toContain("await updateProviderSupportTicket");
    expect(supportRoute).toContain("await getProviderSupportSummary()");
    expect(providerRoute).toContain("await getProviderOwnerCommandCenter(req.user.id)");
  });
});
