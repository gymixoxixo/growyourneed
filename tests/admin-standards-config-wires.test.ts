import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin standards config wires", () => {
  it("defines shared standards config contracts and strict validation shapes", () => {
    const shared = read("shared/admin-standards-config.ts");
    const validations = read("backend/validations/index.ts");

    expect(shared).toContain("AdminStandardsConfigSuccessResponse");
    expect(shared).toContain("AdminGradingLevel");
    expect(shared).toContain("min_score: number");
    expect(shared).toContain("max_score: number");
    expect(shared).toContain("adminDefaultGradingLevels");
    expect(shared).toContain("AdminGradingStandardsConfigCreatePayload");
    expect(shared).toContain("AdminGradingStandardsConfigUpdatePayload");
    expect(shared).toContain("AdminGradingStandardsConfigDeleteResponse");
    expect(shared).not.toContain("minScore");
    expect(shared).not.toContain("maxScore");

    expect(validations).toContain("export const standardsConfigListSchema");
    expect(validations).toContain("export const standardsConfigCreateSchema");
    expect(validations).toContain("export const standardsConfigUpdateSchema");
    expect(validations).toContain("export const standardsConfigIdSchema");
    expect(validations).toContain("z.string().uuid(\"Invalid config ID\")");
    expect(validations).toContain("standardsConfigLevelSchema");
    expect(validations).toContain("min_score");
    expect(validations).toContain("max_score");
    expect(validations).toContain(".strict()");
    expect(validations).toContain(
      "At least one standards config field is required",
    );
    expect(validations).not.toContain("minScore");
    expect(validations).not.toContain("maxScore");
  });

  it("hardens the standards config route as admin-only, school-scoped, normalized, and envelope-based", () => {
    const route = read("backend/routes/admin/standards-config.ts");
    const server = read("backend/server.ts");

    expect(server).toContain(
      'app.use("/api/admin/standards-config", adminStandardsConfigRouter)',
    );
    expect(route).toContain("router.use(protect)");
    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped standards config access required");
    expect(route).toContain("validate(standardsConfigListSchema)");
    expect(route).toContain("validate(standardsConfigCreateSchema)");
    expect(route).toContain("validate(standardsConfigUpdateSchema)");
    expect(route).toContain("validate(standardsConfigIdSchema)");
    expect(route).toContain("SELECT ${CONFIG_COLUMNS}");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("DELETE FROM grading_standards_config");
    expect(route).toContain("db.transaction");
    expect(route).toContain("clearDefaultConfig");
    expect(route).toContain("normalizeLevels");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).toContain('data: { id: existing.id }');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");
    expect(route).not.toContain("data: null");
  });

  it("types the admin standards hooks from shared response envelopes", () => {
    const hook = read("src/hooks/admin-school/useAdminStandardsConfig.ts");

    expect(hook).toContain("../../../shared/admin-standards-config");
    expect(hook).toContain("AdminGradingStandardsConfigListResponse");
    expect(hook).toContain("AdminGradingStandardsConfigResponse");
    expect(hook).toContain("AdminGradingStandardsConfigDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("return data.data.id");
    expect(hook).toContain('"/admin/standards-config"');
    expect(hook).toContain("GRADING_STANDARDS_CONFIG_QUERY_KEY");
    expect(hook).not.toContain("as GradingStandardsConfig");
    expect(hook).not.toContain("as any");
  });

  it("wires the Standards Config page to shared contracts and real mutation states", () => {
    const page = read(
      "src/pages/admin-school/SettingsPage/StandardsConfig/index.tsx",
    );

    expect(page).toContain("adminDefaultGradingLevels");
    expect(page).toContain("AdminGradingLevel");
    expect(page).toContain("type GradingStandardsConfig");
    expect(page).toContain("useGradingStandardsConfigs");
    expect(page).toContain("useCreateGradingStandardsConfig");
    expect(page).toContain("useUpdateGradingStandardsConfig");
    expect(page).toContain("useDeleteGradingStandardsConfig");
    expect(page).toContain("readOwnValue");
    expect(page).toContain("parseGradingLevelValue");
    expect(page).toContain("parseLevelsInput");
    expect(page).toContain("parseStoredLevels");
    expect(page).toContain("description");
    expect(page).toContain("ErrorState");
    expect(page).toContain("onRetry");
    expect(page).toContain("loading={deleteConfig.isPending}");
    expect(page).toContain("aria-label");
    expect(page).toContain("min_score");
    expect(page).toContain("max_score");
    expect(page).not.toContain("interface GradingStandardsConfig");
    expect(page).not.toContain("validateJson");
    expect(page).not.toContain("minScore");
    expect(page).not.toContain("maxScore");
    expect(page).not.toContain("configs as");
    expect(page).not.toContain("as any");
    expect(page).not.toContain("catch {");
  });
});
