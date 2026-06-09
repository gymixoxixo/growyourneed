import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("legacy individual app state query layer wires", () => {
  it("keeps individual app state persistence on the shared async query layer", () => {
    const state = read("backend/services/individual-apps/state.ts");

    expect(state).toContain('from "../../db-query"');
    expect(state).not.toContain('from "../../db"');
    expect(state).not.toContain("db.prepare");
    expect(state).toContain("individual_account_id = ? AND app_id = ?");
    expect(state).toContain("individual_account_id = ? AND app_id = ? AND external_id = ?");
  });

  it("awaits individual app state reads in legacy app data loaders", () => {
    const service = read("backend/services/individual-apps/index.ts");

    expect(service).toContain("await listFooterAppSavedItems");
    expect(service).toContain("await getFooterAppPreference");
  });

  it("keeps legacy wallet history reads on the shared async query layer", () => {
    const service = read("backend/services/individual-apps/index.ts");

    expect(service).toContain('from "../../db-query"');
    expect(service).not.toContain('import db from "../../db"');
    expect(service).not.toContain("db.prepare");
    expect(service).toContain("await qAll<BillingEventHistoryRow>");
    expect(service).toContain("await qAll<FinancePaymentHistoryRow>");
    expect(service).toContain("history: await buildWalletHistory");
    expect(service).toContain("formatOptionalMajorCurrency");
  });
});
