import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("shared footer app state query layer wires", () => {
  it("keeps tenant-sensitive footer app state on the shared async query layer", () => {
    const state = read("backend/services/footer-apps/state.ts");

    expect(state).toContain('from "../../db-query"');
    expect(state).not.toContain('from "../../db"');
    expect(state).not.toContain("db.prepare");
    expect(state).toContain("individual_account_id = ? AND app_id = ?");
    expect(state).toContain("user_id = ? AND workspace_role = ? AND app_id = ?");
    expect(state).toContain("workspace_role");
  });

  it("awaits shared footer app state reads and writes at route and loader boundaries", () => {
    const router = read("backend/routes/footer-apps/create-router.ts");
    const loaders = read("backend/services/footer-apps/index.ts");

    expect(router).toContain("await getFooterAppPreference");
    expect(router).toContain("await upsertFooterAppPreference");
    expect(router).toContain("await upsertFooterAppSavedItem");
    expect(router).toContain("await removeFooterAppSavedItem");
    expect(loaders).toContain("await listFooterAppSavedItems");
    expect(loaders).toContain("await getFooterAppPreference");
  });
});
