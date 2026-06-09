import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin modules wires", () => {
  it("shares module response contracts from backend through hooks", () => {
    const shared = read("shared/modules.ts");
    const route = read("backend/routes/modules.ts");
    const hook = read("apps/web/src/hooks/admin-school/useModuleConfig.ts");

    expect(shared).toContain("ModuleConfigSuccessResponse");
    expect(shared).toContain("ModuleConfigListResponse");
    expect(shared).toContain("ModuleConfigResponse");
    expect(shared).toContain("UpdateModuleConfigRequest");

    expect(route).toContain("ModuleConfigListResponse");
    expect(route).toContain("ModuleConfigResponse");
    expect(route).toContain("validate(moduleConfigReadSchema)");
    expect(route).toContain("validate(moduleConfigUpdateSchema)");
    expect(route).toContain("payload.config_json ?? (existing ? parseConfigJson(existing) : {})");

    expect(hook).toContain("ModuleConfigListResponse");
    expect(hook).toContain("ModuleConfigResponse");
    expect(hook).toContain("UpdateModuleConfigRequest");
    expect(hook).not.toContain('status: "success";');
    expect(hook).not.toContain("data: ModuleConfig[];");
  });

  it("strictly validates module reads and updates", () => {
    const validations = read("backend/validations/index.ts");
    const start = validations.indexOf("const moduleConfigValueSchema");
    const end = validations.indexOf("const analyticsEventNames", start);
    const block = validations.slice(start, end);

    expect(block).toContain("export const moduleConfigReadSchema");
    expect(block).toContain("export const moduleConfigUpdateSchema");
    expect(block).toContain("moduleConfigEmptyQuerySchema");
    expect(block).toContain(".strict()");
    expect(block).toContain("Module key format is invalid");
    expect(block).toContain("config_json: moduleConfigJsonSchema.optional()");
    expect(block).not.toContain(".default({})");
  });

  it("keeps the Modules page typed and state-aware without dead categories", () => {
    const page = read("apps/web/src/pages/admin-school/SettingsPage/Modules/index.tsx");

    expect(page).toContain("type PlatformModuleKey");
    expect(page).toContain("createEmptyModuleGroups");
    expect(page).toContain("onRetry={() => void refetch()}");
    expect(page).toContain("settings.modules_hint");
    expect(page).toContain("common.enabled");
    expect(page).toContain("common.disabled");
    expect(page).not.toContain("as Record<ModuleCategory, ModuleConfig[]>");
    expect(page).not.toContain("new Set(moduleCategoryOrder");
    expect(page).not.toContain("Other");
  });
});
