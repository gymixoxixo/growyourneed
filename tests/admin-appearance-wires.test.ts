import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin appearance wires", () => {
  it("defines shared appearance keys and typed import/export contracts", () => {
    const shared = read("shared/appearance.ts");

    expect(shared).toContain("appearanceSettingKeys");
    expect(shared).toContain("appearanceThemeImportKeys");
    expect(shared).toContain("AppearanceSettingsUpdatePayload");
    expect(shared).toContain("AppearanceThemeImportPayload");
    expect(shared).toContain("AppearanceThemeImportResponse");
    expect(shared).toContain("AppearanceThemeExportDownloadResult");
    expect(shared).not.toContain('logo_url" | "favicon_url');
  });

  it("uses strict Zod schemas and school context for admin appearance mutations", () => {
    const route = read("backend/routes/appearance.ts");
    const validations = read("backend/validations/index.ts");
    const appearanceValidationStart = validations.indexOf("const appearanceEmptyParamsSchema");
    const appearanceValidationEnd = validations.indexOf(
      "export const preferencesSchema",
      appearanceValidationStart,
    );
    const appearanceValidationBlock = validations.slice(
      appearanceValidationStart,
      appearanceValidationEnd,
    );

    expect(route).toContain("requireSchoolId");
    expect(route).toContain('restrictTo("admin")');
    expect(route).toContain('import { knex, qAll, qRun } from "../db-query";');
    expect(route).toContain("uploadAppearanceAsset.single");
    expect(route).toContain('uploadMulterFile(input.file, "general")');
    expect(route).toContain('.onConflict(["key", "school_id"])');
    expect(route).toContain('category: "general"');
    expect(route).toContain('owner_type: "school"');
    expect(route).toContain('file_purpose: "general"');
    expect(route).toContain("validate(appearanceSchema)");
    expect(route).toContain("validate(appearanceAssetUploadSchema)");
    expect(route).toContain("validate(appearanceExportSchema)");
    expect(route).toContain("validate(appearanceImportSchema)");
    expect(route).toContain("validate(appearanceDeleteLogoSchema)");
    expect(route).toContain("validate(appearanceResetSchema)");
    expect(route).toContain("AppearanceThemeImportPayload");
    expect(route).not.toContain('import db from "../db"');
    expect(route).not.toContain("INSERT OR REPLACE INTO settings");
    expect(route).not.toContain(["db", "prepare"].join("."));
    expect(route).not.toContain("category, file_url, uploaded_by, school_id) VALUES");
    expect(route).not.toContain(`is${"StringRecord"}`);
    expect(route).not.toContain("req.user.school_id,");

    expect(appearanceValidationBlock).toContain("z.enum(appearanceSettingKeys)");
    expect(appearanceValidationBlock).toContain("z.enum(appearanceThemeImportKeys)");
    expect(appearanceValidationBlock).toContain("At least one appearance setting is required");
    expect(appearanceValidationBlock).toContain("At least one theme setting is required");
    expect(appearanceValidationBlock).not.toContain("z.record(z.string(), z.string().max(200))");
  });

  it("moves theme export download behavior into the typed hook", () => {
    const hook = read("apps/web/src/hooks/admin-school/useSettings.ts");
    const page = read("apps/web/src/pages/admin-school/SettingsPage/Appearance/index.tsx");

    expect(hook).toContain("downloadBlob(blob, filename)");
    expect(hook).toContain("getFilenameFromContentDisposition");
    expect(hook).toContain("AppearanceThemeExportDownloadResult");
    expect(hook).toContain("AppearanceThemeImportPayload");
    expect(hook).toContain("AppearanceThemeImportResponse");
    expect(hook).not.toContain(`Record<string, ${"string"}>`);

    expect(page).toContain("isAppearanceThemeImportPayload");
    expect(page).toContain("appearanceThemeImportKeys");
    expect(page).toContain("exportTheme.mutate();");
    expect(page).not.toContain(`URL.${"createObjectURL"}`);
    expect(page).not.toContain(`document.${"createElement"}("a")`);
    expect(page).not.toContain(`as ${"AppearanceSettings"}`);
    expect(page).not.toContain(`as ${"Record"}`);
  });
});
